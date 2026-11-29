import {
  checkInBodySchema,
  checkOutBodySchema,
  MAX_PHOTO_BYTES,
  photoSchema,
  problemaSchema,
  rn03Violations,
  routeVisitSchema,
  saveAuditBodySchema,
  uploadPhotoBodySchema,
  visitAuditSchema,
} from '@axis/contracts'
import { and, eq, inArray, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { requireRole } from '../access/scope'
import {
  auditItems,
  customers,
  loans,
  photos,
  routes,
  salesOrders,
  systemSettings,
  visits,
} from '../db/schema'
import { ApiError } from '../errors'
import { distanceInMeters } from '../geo/distance'
import { buildVisitAudit } from '../visits/audit'
import { toRouteVisit } from './to-route'

const security = [{ bearerAuth: [] }]
const paramsSchema = z.object({ id: z.uuid() })

function toPhoto(row: typeof photos.$inferSelect) {
  return {
    id: row.id,
    visitId: row.visitId,
    auditItemId: row.auditItemId,
    storageKey: row.storageKey,
    takenAt: row.takenAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  }
}

/**
 * Execução da Visita pelo Vendedor: check-in (RN01), auditoria de PDV, Fotos e check-out (RN03).
 * As escritas são idempotentes (o app as reenvia pela fila de envio) e só valem na Visita do
 * próprio Vendedor; Visita de outro é 404.
 */
export async function visitRoutes(app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>()

  async function loadOwn(sellerId: string, visitId: string) {
    const [target] = await app.db
      .select({ visit: visits, customer: customers })
      .from(visits)
      .innerJoin(routes, eq(visits.routeId, routes.id))
      .innerJoin(customers, eq(visits.customerId, customers.id))
      .where(and(eq(visits.id, visitId), eq(routes.sellerId, sellerId)))
    if (!target) throw new ApiError(404, 'NAO_ENCONTRADO', 'Visita não encontrada')
    return target
  }

  function requireInProgress(visit: typeof visits.$inferSelect) {
    if (!visit.checkedInAt || visit.checkedOutAt) {
      throw new ApiError(409, 'VISITA_FORA_DE_ANDAMENTO', 'A Visita não está em andamento')
    }
  }

  typed.post(
    '/v1/visits/:id/check-in',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['visits'],
        summary: 'Check-in na Visita (RN01)',
        description:
          'Só o Vendedor, na Visita dele. A distância ao Cliente e a situação (No Local ou Fora do Raio) são calculadas aqui, com o raio dos Parâmetros. Fora do raio exige justificativa; nunca bloqueia por distância. Posição simulada (`mocked`) é recusada. Reenviar o mesmo check-in (mesmo `occurredAt`) devolve a Visita, sem alterá-la.',
        security,
        params: paramsSchema,
        body: checkInBodySchema,
        response: {
          200: routeVisitSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'seller')
      const body = request.body
      const { visit, customer } = await loadOwn(request.user.id, request.params.id)

      if (visit.checkedInAt) {
        if (visit.checkedInAt.getTime() === new Date(body.occurredAt).getTime()) {
          return toRouteVisit(visit, customer)
        }
        throw new ApiError(409, 'VISITA_JA_INICIADA', 'A Visita já tem check-in')
      }
      if (body.mocked) {
        throw new ApiError(
          422,
          'POSICAO_SIMULADA',
          'A posição vem de um app de localização falsa; o check-in não é aceito',
        )
      }

      const [settings] = await app.db.select().from(systemSettings)
      if (!settings) throw new ApiError(500, 'ERRO_INTERNO', 'Parâmetros do sistema ausentes')
      const distance = distanceInMeters(
        { latitude: body.latitude, longitude: body.longitude },
        { latitude: customer.latitude, longitude: customer.longitude },
      )
      const status = distance <= settings.checkinRadiusMeters ? 'on_site' : 'out_of_radius'
      const justification = body.justification?.trim() || null
      if (status === 'out_of_radius' && !justification) {
        throw new ApiError(
          422,
          'JUSTIFICATIVA_OBRIGATORIA',
          `Check-in a ${Math.round(distance)} m do Cliente, fora do raio de ${settings.checkinRadiusMeters} m: informe a justificativa`,
        )
      }

      const [updated] = await app.db
        .update(visits)
        .set({
          checkedInAt: new Date(body.occurredAt),
          checkInLatitude: body.latitude,
          checkInLongitude: body.longitude,
          checkInAccuracyMeters: body.accuracyMeters,
          checkInDistanceMeters: distance,
          checkInStatus: status,
          checkInJustification: status === 'out_of_radius' ? justification : null,
          updatedAt: app.now(),
        })
        .where(and(eq(visits.id, visit.id), isNull(visits.checkedInAt)))
        .returning()
      if (!updated) throw new ApiError(409, 'VISITA_JA_INICIADA', 'A Visita já tem check-in')
      return toRouteVisit(updated, customer)
    },
  )

  typed.put(
    '/v1/visits/:id/audit',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['visits'],
        summary: 'Grava a Auditoria de PDV da Visita em andamento',
        description:
          'Só o Vendedor, na Visita em andamento. Cada item é um Comodato ativo do Cliente da Visita; auditar de novo o mesmo Comodato atualiza o item. Reenviar o mesmo corpo não duplica.',
        security,
        params: paramsSchema,
        body: saveAuditBodySchema,
        response: {
          200: visitAuditSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'seller')
      const { visit } = await loadOwn(request.user.id, request.params.id)
      requireInProgress(visit)
      const { items } = request.body

      const active = await app.db
        .select({ id: loans.id })
        .from(loans)
        .where(
          and(
            eq(loans.customerId, visit.customerId),
            isNull(loans.endedAt),
            inArray(
              loans.id,
              items.map((item) => item.loanId),
            ),
          ),
        )
      if (active.length !== items.length) {
        throw new ApiError(422, 'COMODATO_INVALIDO', 'Há Comodato que não é ativo neste Cliente')
      }

      await app.db
        .insert(auditItems)
        .values(
          items.map((item) => ({
            id: item.id,
            visitId: visit.id,
            loanId: item.loanId,
            condition: item.condition,
            justification: item.justification?.trim() || null,
            occurredAt: new Date(item.occurredAt),
          })),
        )
        .onConflictDoUpdate({
          target: [auditItems.visitId, auditItems.loanId],
          set: {
            condition: sql`excluded.condition`,
            justification: sql`excluded.justification`,
            occurredAt: sql`excluded.occurred_at`,
            updatedAt: app.now(),
          },
        })
      return buildVisitAudit(app.db, visit.id)
    },
  )

  typed.post(
    '/v1/visits/:id/photos',
    {
      onRequest: app.authenticate,
      bodyLimit: Math.ceil((MAX_PHOTO_BYTES * 4) / 3) + 64 * 1024,
      schema: {
        tags: ['visits'],
        summary: 'Envia uma Foto da Visita em andamento (RN03)',
        description:
          'Só o Vendedor, na Visita em andamento. A Foto vai em base64 (JPEG já reduzido pelo app, até 2 MB). `auditItemId` liga a Foto ao item que ela comprova. Reenviar o mesmo `id` devolve a Foto já gravada.',
        security,
        params: paramsSchema,
        body: uploadPhotoBodySchema,
        response: {
          201: photoSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request, reply) => {
      requireRole(request.user, 'seller')
      const { visit } = await loadOwn(request.user.id, request.params.id)
      const body = request.body

      const [existing] = await app.db.select().from(photos).where(eq(photos.id, body.id))
      if (existing) {
        if (existing.visitId !== visit.id) {
          throw new ApiError(409, 'CONFLITO', 'Este identificador de Foto já está em uso')
        }
        return reply.code(201).send(toPhoto(existing))
      }

      requireInProgress(visit)
      if (body.auditItemId) {
        const [item] = await app.db
          .select({ id: auditItems.id })
          .from(auditItems)
          .where(and(eq(auditItems.id, body.auditItemId), eq(auditItems.visitId, visit.id)))
        if (!item) {
          throw new ApiError(422, 'ITEM_INVALIDO', 'O item auditado não existe nesta Visita')
        }
      }
      const bytes = Buffer.from(body.dataBase64, 'base64')
      if (bytes.length === 0 || bytes.length > MAX_PHOTO_BYTES) {
        throw new ApiError(422, 'FOTO_INVALIDA', 'A Foto está vazia ou passa de 2 MB')
      }
      const extension = body.contentType === 'image/png' ? 'png' : 'jpg'
      const storageKey = await app.storage.put(
        `photos/visits/${visit.id}/${body.id}.${extension}`,
        bytes,
        body.contentType,
      )
      const [created] = await app.db
        .insert(photos)
        .values({
          id: body.id,
          visitId: visit.id,
          auditItemId: body.auditItemId ?? null,
          storageKey,
          takenAt: new Date(body.takenAt),
        })
        .returning()
      return reply.code(201).send(toPhoto(created as typeof photos.$inferSelect))
    },
  )

  typed.post(
    '/v1/visits/:id/check-out',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['visits'],
        summary: 'Check-out da Visita, com o Desfecho (RN03)',
        description:
          'Só o Vendedor, na Visita em andamento. Antes de fechar confere a RN03: Visita auditada com ao menos uma Foto, item Avariado ou que Necessita Manutenção com a sua e item Ausente justificado (422 RN03). "Venda realizada" exige um Pedido na Visita e "Apenas auditoria" exige itens auditados. Reenviar o mesmo check-out devolve a Visita.',
        security,
        params: paramsSchema,
        body: checkOutBodySchema,
        response: {
          200: routeVisitSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'seller')
      const body = request.body
      const { visit, customer } = await loadOwn(request.user.id, request.params.id)

      if (visit.checkedOutAt) {
        if (
          visit.checkedOutAt.getTime() === new Date(body.occurredAt).getTime() &&
          visit.outcome === body.outcome
        ) {
          return toRouteVisit(visit, customer)
        }
        throw new ApiError(409, 'VISITA_JA_ENCERRADA', 'A Visita já tem check-out')
      }
      requireInProgress(visit)
      if (new Date(body.occurredAt) < (visit.checkedInAt as Date)) {
        throw new ApiError(422, 'HORARIO_INVALIDO', 'O check-out não pode ser anterior ao check-in')
      }

      const audit = await buildVisitAudit(app.db, visit.id)
      const violations = rn03Violations(audit)
      if (violations.length > 0) {
        throw new ApiError(422, 'RN03', `Auditoria incompleta: ${violations.join('; ')}`)
      }
      if (body.outcome === 'audit_only' && audit.items.length === 0) {
        throw new ApiError(
          422,
          'DESFECHO_SEM_AUDITORIA',
          '"Apenas auditoria" exige itens auditados na Visita',
        )
      }
      if (body.outcome === 'sale_made') {
        const [order] = await app.db
          .select({ id: salesOrders.id })
          .from(salesOrders)
          .where(eq(salesOrders.visitId, visit.id))
          .limit(1)
        if (!order) {
          throw new ApiError(
            422,
            'DESFECHO_SEM_PEDIDO',
            '"Venda realizada" exige um Pedido na Visita',
          )
        }
      }

      const [updated] = await app.db
        .update(visits)
        .set({
          checkedOutAt: new Date(body.occurredAt),
          outcome: body.outcome,
          outcomeJustification: body.outcomeJustification?.trim() || null,
          summary: body.summary?.trim() || null,
          updatedAt: app.now(),
        })
        .where(and(eq(visits.id, visit.id), isNull(visits.checkedOutAt)))
        .returning()
      if (!updated) throw new ApiError(409, 'VISITA_JA_ENCERRADA', 'A Visita já tem check-out')
      return toRouteVisit(updated, customer)
    },
  )
}
