import {
  type DashboardSellerVisits,
  type DashboardSummary,
  dashboardFiltersSchema,
  dashboardSummarySchema,
  problemaSchema,
  visitStatusOf,
} from '@axis/contracts'
import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { requireRole } from '../access/scope'
import { orderItems, routes, salesOrders, users, visits } from '../db/schema'
import { monthOf, monthRange } from '../goals/realized'
import { calendarDateInSaoPaulo } from '../time/calendar-date'

/**
 * Visão consolidada do painel (RF24, #40): visitas planejadas × realizadas do dia, faturamento
 * do mês e visitas por Vendedor. Coordenador: a sua Equipe. Diretor: todas. Tudo é calculado na
 * leitura, então cada consulta do polling de 30 s (#52) já traz o valor atual.
 */
export async function dashboardRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().get(
    '/v1/dashboard',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['dashboard'],
        summary: 'Indicadores do dia e do mês no escopo do perfil',
        description:
          'Coordenador: a sua Equipe. Diretor: todas as Equipes. 403 para Vendedor e Administrador. Sem `date`, usa o dia de hoje em America/Sao_Paulo.',
        security: [{ bearerAuth: [] }],
        querystring: dashboardFiltersSchema,
        response: {
          200: dashboardSummarySchema,
          401: problemaSchema,
          403: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request): Promise<DashboardSummary> => {
      const user = request.user
      requireRole(user, 'coordinator', 'director')
      const date = request.query.date ?? calendarDateInSaoPaulo(app.now())
      const month = monthOf(date)

      // Vendedores do escopo: os da Equipe (Coordenador) ou todos (Diretor).
      const teamOnly = user.role === 'coordinator' ? eq(users.coordinatorId, user.id) : undefined
      const allSellers = await app.db
        .select({ id: users.id, name: users.name, active: users.active })
        .from(users)
        .where(and(eq(users.role, 'seller'), teamOnly))
        .orderBy(asc(users.name), asc(users.id))
      const sellerIds = allSellers.map((s) => s.id)

      const totals = { planned: 0, completed: 0, inProgress: 0, notPerformed: 0, pending: 0 }
      const bySeller = new Map<string, DashboardSellerVisits>(
        allSellers
          .filter((s) => s.active)
          .map((s) => [
            s.id,
            {
              sellerId: s.id,
              sellerName: s.name,
              planned: 0,
              completed: 0,
              inProgress: 0,
              notPerformed: 0,
            },
          ]),
      )

      if (sellerIds.length === 0) {
        return {
          date,
          month,
          visits: totals,
          revenueCents: 0,
          ordersCount: 0,
          visitsBySeller: [],
        }
      }

      const dayVisits = await app.db
        .select({
          sellerId: routes.sellerId,
          checkedInAt: visits.checkedInAt,
          checkedOutAt: visits.checkedOutAt,
          outcome: visits.outcome,
        })
        .from(visits)
        .innerJoin(routes, eq(visits.routeId, routes.id))
        .where(and(eq(routes.date, date), inArray(routes.sellerId, sellerIds)))

      for (const visit of dayVisits) {
        const status = visitStatusOf({
          checkedInAt: visit.checkedInAt?.toISOString() ?? null,
          checkedOutAt: visit.checkedOutAt?.toISOString() ?? null,
          outcome: visit.outcome,
        })
        const row = bySeller.get(visit.sellerId)
        totals.planned += 1
        if (row) row.planned += 1
        if (status === 'completed') {
          totals.completed += 1
          if (row) row.completed += 1
        } else if (status === 'in_progress') {
          totals.inProgress += 1
          if (row) row.inProgress += 1
        } else if (status === 'not_performed') {
          totals.notPerformed += 1
          if (row) row.notPerformed += 1
        } else {
          totals.pending += 1
        }
      }

      // Faturamento e Pedidos do mês civil: itens com o preço congelado no Pedido (RN02).
      const { start, end } = monthRange(month)
      const [revenue] = await app.db
        .select({
          revenueCents: sql<string>`coalesce(sum(${orderItems.quantity} * ${orderItems.unitPriceCents}), 0)`,
          ordersCount: sql<number>`count(distinct ${salesOrders.id})::int`,
        })
        .from(salesOrders)
        .innerJoin(visits, eq(salesOrders.visitId, visits.id))
        .innerJoin(routes, eq(visits.routeId, routes.id))
        .leftJoin(orderItems, eq(orderItems.orderId, salesOrders.id))
        .where(
          and(
            gte(salesOrders.occurredAt, start),
            lt(salesOrders.occurredAt, end),
            inArray(routes.sellerId, sellerIds),
          ),
        )

      return {
        date,
        month,
        visits: totals,
        revenueCents: Number(revenue?.revenueCents ?? 0),
        ordersCount: revenue?.ordersCount ?? 0,
        visitsBySeller: [...bySeller.values()],
      }
    },
  )
}
