import {
  type LoanDetail,
  loanDetailSchema,
  loanEndSchema,
  loanInputSchema,
  posMaterialInputSchema,
  posMaterialSchema,
  posMaterialStatusChangeSchema,
  problemaSchema,
} from '@axis/contracts'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { v7 as uuidv7 } from 'uuid'
import { z } from 'zod'
import { requireRole } from '../access/scope'
import { toCustomer } from '../customers/to-customer'
import type { Database } from '../db/client'
import { customers, loans, posMaterials } from '../db/schema'
import { ApiError } from '../errors'
import { toLoan, toPosMaterial } from './pos'

const materialNotFound = () => new ApiError(404, 'NAO_ENCONTRADO', 'Material não encontrado')
const loanNotFound = () => new ApiError(404, 'NAO_ENCONTRADO', 'Comodato não encontrado')
const validation = (campo: string, mensagem: string) =>
  new ApiError(422, 'VALIDACAO', 'Dados inválidos', [{ campo, mensagem }])

async function loanDetail(db: Database, id: string): Promise<LoanDetail> {
  const [row] = await db
    .select({ loan: loans, material: posMaterials, customer: customers })
    .from(loans)
    .innerJoin(posMaterials, eq(loans.materialId, posMaterials.id))
    .innerJoin(customers, eq(loans.customerId, customers.id))
    .where(eq(loans.id, id))
  if (!row) throw loanNotFound()
  return {
    ...toLoan(row.loan),
    material: toPosMaterial(row.material),
    customer: toCustomer(row.customer),
  }
}

/**
 * Cadastro de Materiais de PDV e de Comodatos (RF16, RF17), pelo Administrador. O Comodato nunca
 * é apagado: encerrar preenche `endedAt` e preserva o histórico das Auditorias. O Material só é
 * excluído de fato se nunca foi emprestado; com histórico, ele é inativado.
 */
export async function posAdminRoutes(app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>()
  const security = [{ bearerAuth: [] }]
  const idParams = z.object({ id: z.uuid() })

  typed.get(
    '/v1/pos-materials/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Detalhe de um Material de PDV',
        description: 'Administrador, Coordenador e Diretor. 403 para o Vendedor.',
        security,
        params: idParams,
        response: {
          200: posMaterialSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'administrator', 'coordinator', 'director')
      const [row] = await app.db
        .select()
        .from(posMaterials)
        .where(eq(posMaterials.id, request.params.id))
      if (!row) throw materialNotFound()
      return toPosMaterial(row)
    },
  )

  typed.post(
    '/v1/pos-materials',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Cadastra um Material de PDV no catálogo',
        description: 'Só o Administrador.',
        security,
        body: posMaterialInputSchema,
        response: {
          201: posMaterialSchema,
          401: problemaSchema,
          403: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request, reply) => {
      requireRole(request.user, 'administrator')
      const [created] = await app.db
        .insert(posMaterials)
        .values({
          id: uuidv7(),
          name: request.body.name.trim(),
          category: request.body.category.trim(),
          active: true,
        })
        .returning()
      if (!created) throw new Error('Falha ao cadastrar o material')
      return reply.code(201).send(toPosMaterial(created))
    },
  )

  typed.put(
    '/v1/pos-materials/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Edita um Material de PDV',
        description: 'Só o Administrador.',
        security,
        params: idParams,
        body: posMaterialInputSchema,
        response: {
          200: posMaterialSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'administrator')
      const [updated] = await app.db
        .update(posMaterials)
        .set({ name: request.body.name.trim(), category: request.body.category.trim() })
        .where(eq(posMaterials.id, request.params.id))
        .returning()
      if (!updated) throw materialNotFound()
      return toPosMaterial(updated)
    },
  )

  typed.patch(
    '/v1/pos-materials/:id/status',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Inativa ou reativa um Material de PDV',
        description:
          'Só o Administrador. Material inativo não recebe novos Comodatos; os ativos continuam.',
        security,
        params: idParams,
        body: posMaterialStatusChangeSchema,
        response: {
          200: posMaterialSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'administrator')
      const [updated] = await app.db
        .update(posMaterials)
        .set({ active: request.body.active })
        .where(eq(posMaterials.id, request.params.id))
        .returning()
      if (!updated) throw materialNotFound()
      return toPosMaterial(updated)
    },
  )

  typed.delete(
    '/v1/pos-materials/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Exclui um Material de PDV que nunca foi emprestado',
        description:
          'Só o Administrador. 409 `MATERIAL_EM_USO` com Comodato ativo; 409 `MATERIAL_COM_HISTORICO` se já teve Comodatos (inative-o).',
        security,
        params: idParams,
        response: {
          204: z.null(),
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request, reply) => {
      requireRole(request.user, 'administrator')
      const { id } = request.params
      const [material] = await app.db
        .select({ id: posMaterials.id })
        .from(posMaterials)
        .where(eq(posMaterials.id, id))
      if (!material) throw materialNotFound()
      const [usage] = await app.db
        .select({
          total: sql<number>`count(*)::int`,
          active: sql<number>`count(*) filter (where ${loans.endedAt} is null)::int`,
        })
        .from(loans)
        .where(eq(loans.materialId, id))
      if ((usage?.active ?? 0) > 0) {
        throw new ApiError(
          409,
          'MATERIAL_EM_USO',
          'Não é possível excluir material com comodatos ativos vinculados. Encerre os comodatos antes de excluir.',
        )
      }
      if ((usage?.total ?? 0) > 0) {
        throw new ApiError(
          409,
          'MATERIAL_COM_HISTORICO',
          'Este material já teve comodatos e o histórico das auditorias precisa ser preservado. Inative-o em vez de excluir.',
        )
      }
      await app.db.delete(posMaterials).where(eq(posMaterials.id, id))
      return reply.code(204).send(null)
    },
  )

  typed.post(
    '/v1/loans',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Registra um Comodato: um Material instalado num Cliente',
        description:
          'Só o Administrador. Material ativo e Cliente ativo (422). O patrimônio não pode estar em outro Comodato ativo (409).',
        security,
        body: loanInputSchema,
        response: {
          201: loanDetailSchema,
          401: problemaSchema,
          403: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request, reply) => {
      requireRole(request.user, 'administrator')
      const { materialId, customerId, installedAt } = request.body
      const serialNumber = request.body.serialNumber.trim()

      const [material] = await app.db
        .select({ active: posMaterials.active })
        .from(posMaterials)
        .where(eq(posMaterials.id, materialId))
      if (!material) throw validation('materialId', 'Material não encontrado no catálogo')
      if (!material.active) {
        throw validation('materialId', 'Não é possível vincular material inativo')
      }
      const [customer] = await app.db
        .select({ status: customers.status })
        .from(customers)
        .where(eq(customers.id, customerId))
      if (!customer) throw validation('customerId', 'Cliente não encontrado')
      if (customer.status !== 'active') {
        throw validation('customerId', 'O cliente precisa estar ativo para receber comodato')
      }
      const [inUse] = await app.db
        .select({ id: loans.id })
        .from(loans)
        .where(
          and(
            sql`lower(${loans.serialNumber}) = ${serialNumber.toLowerCase()}`,
            isNull(loans.endedAt),
          ),
        )
      if (inUse) {
        throw new ApiError(
          409,
          'NUMERO_SERIE_EM_USO',
          'Já existe um comodato ativo com este patrimônio ou número de série.',
        )
      }

      const id = uuidv7()
      await app.db
        .insert(loans)
        .values({ id, materialId, customerId, serialNumber, installedAt, endedAt: null })
      return reply.code(201).send(await loanDetail(app.db, id))
    },
  )

  typed.patch(
    '/v1/loans/:id/end',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['pos'],
        summary: 'Encerra um Comodato',
        description:
          'Só o Administrador. Preenche `endedAt` (não antes da instalação, 422) e preserva o histórico. 409 se já estava encerrado.',
        security,
        params: idParams,
        body: loanEndSchema,
        response: {
          200: loanDetailSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      requireRole(request.user, 'administrator')
      const { id } = request.params
      const [current] = await app.db.select().from(loans).where(eq(loans.id, id))
      if (!current) throw loanNotFound()
      if (current.endedAt !== null) {
        throw new ApiError(
          409,
          'TRANSICAO_INVALIDA',
          'Este comodato já foi encerrado anteriormente.',
        )
      }
      if (request.body.endedAt < current.installedAt) {
        throw validation(
          'endedAt',
          'A data de encerramento não pode ser anterior à data de instalação.',
        )
      }
      await app.db
        .update(loans)
        .set({ endedAt: request.body.endedAt })
        .where(and(eq(loans.id, id), isNull(loans.endedAt)))
      return loanDetail(app.db, id)
    },
  )
}
