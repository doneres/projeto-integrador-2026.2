import { dashboardSummarySchema, type Problema } from '@axis/contracts'
import { v7 as uuidv7 } from 'uuid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TEST_JWT_SECRET } from '../../test/support/config'
import { createTestDatabase, type TestDatabase } from '../../test/support/database'
import { insertCustomer, insertRoute } from '../../test/support/factories'
import { bearer, createWorld } from '../../test/support/world'
import { buildApp } from '../app'
import { orderItems, products, salesOrders } from '../db/schema'

// 10/11/2026 às 01:30 em UTC ainda é 09/11 em São Paulo: o "hoje" do painel é 2026-11-09.
const NOW = new Date('2026-11-10T01:30:00Z')

let testDb: TestDatabase
let app: Awaited<ReturnType<typeof buildApp>>
let world: Awaited<ReturnType<typeof createWorld>>

beforeAll(async () => {
  testDb = await createTestDatabase()
  app = await buildApp({ db: testDb.db, auth: { jwtSecret: TEST_JWT_SECRET }, now: () => NOW })
  world = await createWorld(testDb.db)
  const a = world.coordinatorA.id
  const b = world.coordinatorB.id
  const [ca1, ca2, ca3, ca4, cb1] = await Promise.all([
    insertCustomer(testDb.db, { coordinatorId: a }),
    insertCustomer(testDb.db, { coordinatorId: a }),
    insertCustomer(testDb.db, { coordinatorId: a }),
    insertCustomer(testDb.db, { coordinatorId: a }),
    insertCustomer(testDb.db, { coordinatorId: b }),
  ])
  const id = (row: { id: string } | undefined) => row?.id as string
  const checkedInAt = new Date('2026-11-09T13:00:00Z')
  const checkedOutAt = new Date('2026-11-09T14:00:00Z')

  // Equipe A hoje: A1 tem 1 Concluída, 1 Em andamento e 1 Não realizada; A2 tem 1 Pendente.
  const { visits: a1 } = await insertRoute(testDb.db, {
    sellerId: world.sellerA1.id,
    createdById: a,
    date: '2026-11-09',
    visits: [
      { customerId: id(ca1), checkedInAt, checkedOutAt },
      { customerId: id(ca2), checkedInAt },
      {
        customerId: id(ca3),
        checkedInAt,
        checkedOutAt,
        outcome: 'not_performed',
        outcomeJustification: 'Fechado',
      },
    ],
  })
  await insertRoute(testDb.db, {
    sellerId: world.sellerA2.id,
    createdById: a,
    date: '2026-11-09',
    visits: [{ customerId: id(ca4) }],
  })
  // Equipe B hoje: B1 tem 1 Concluída.
  const { visits: b1 } = await insertRoute(testDb.db, {
    sellerId: world.sellerB1.id,
    createdById: b,
    date: '2026-11-09',
    visits: [{ customerId: id(cb1), checkedInAt, checkedOutAt }],
  })
  // Rota de outro dia não entra nas visitas de hoje.
  await insertRoute(testDb.db, {
    sellerId: world.sellerA1.id,
    createdById: a,
    date: '2026-11-08',
    visits: [{ customerId: id(ca4) }],
  })

  const [product] = await testDb.db
    .insert(products)
    .values({ id: uuidv7(), sku: 'X', name: 'X', category: 'X', unitPriceCents: 1_000 })
    .returning()
  const order = async (visitId: string, occurredAt: Date, quantity: number) => {
    const orderId = uuidv7()
    await testDb.db.insert(salesOrders).values({ id: orderId, visitId, occurredAt })
    await testDb.db.insert(orderItems).values({
      id: uuidv7(),
      orderId,
      productId: id(product),
      quantity,
      unitPriceCents: 1_000,
    })
  }
  await order(id(a1[0]), checkedInAt, 3) // A: R$ 30,00 em novembro
  await order(id(b1[0]), checkedInAt, 5) // B: R$ 50,00 em novembro
  await order(id(a1[0]), new Date('2026-10-31T12:00:00Z'), 100) // outubro: fora do mês
})

afterAll(async () => {
  await app.close()
  await testDb.drop()
})

const get = async (user: { id: string } | undefined, query = '') =>
  app.inject({
    method: 'GET',
    url: `/v1/dashboard${query}`,
    headers: user ? await bearer(user) : {},
  })

describe('GET /v1/dashboard', () => {
  it('Coordenador: só a sua Equipe, no dia de hoje em São Paulo', async () => {
    const response = await get(world.coordinatorA)
    expect(response.statusCode).toBe(200)
    const summary = dashboardSummarySchema.parse(response.json())
    expect(summary).toMatchObject({
      date: '2026-11-09',
      month: '2026-11',
      visits: { planned: 4, completed: 1, inProgress: 1, notPerformed: 1, pending: 1 },
      revenueCents: 3_000,
      ordersCount: 1,
    })
    expect(summary.visitsBySeller).toEqual([
      expect.objectContaining({ sellerName: 'seller-a1', planned: 3, completed: 1 }),
      expect.objectContaining({ sellerName: 'seller-a2', planned: 1, completed: 0 }),
    ])
  })

  it('Diretor: todas as Equipes', async () => {
    const summary = dashboardSummarySchema.parse((await get(world.director)).json())
    expect(summary.visits.planned).toBe(5)
    expect(summary.visits.completed).toBe(2)
    expect(summary.revenueCents).toBe(8_000)
    expect(summary.ordersCount).toBe(2)
    expect(summary.visitsBySeller.map((s) => s.sellerName)).toEqual([
      'seller-a1',
      'seller-a2',
      'seller-b1',
    ])
  })

  it('aceita outro dia e calcula o mês dele', async () => {
    const summary = dashboardSummarySchema.parse(
      (await get(world.coordinatorA, '?date=2026-10-15')).json(),
    )
    expect(summary).toMatchObject({
      date: '2026-10-15',
      month: '2026-10',
      visits: { planned: 0 },
      revenueCents: 100_000,
      ordersCount: 1,
    })
  })

  it('403 para Vendedor e Administrador; 401 sem token; 422 para data inválida', async () => {
    for (const user of [world.sellerA1, world.admin]) {
      const response = await get(user)
      expect(response.statusCode).toBe(403)
      expect((response.json() as Problema).codigo).toBe('SEM_PERMISSAO')
    }
    expect((await get(undefined)).statusCode).toBe(401)
    expect((await get(world.director, '?date=09/11/2026')).statusCode).toBe(422)
  })
})
