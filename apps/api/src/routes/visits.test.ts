import {
  type Problema,
  type RouteVisit,
  routeVisitSchema,
  type VisitAudit,
  visitAuditSchema,
} from '@axis/contracts'
import { eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TEST_JWT_SECRET } from '../../test/support/config'
import { createTestDatabase, type TestDatabase } from '../../test/support/database'
import { insertCustomer, insertRoute } from '../../test/support/factories'
import { bearer, createWorld } from '../../test/support/world'
import { buildApp } from '../app'
import { auditItems, loans, photos, posMaterials, products, systemSettings } from '../db/schema'
import { createMemoryStorage } from '../storage/photo-storage'

const NOW = new Date('2026-11-10T15:00:00Z')
// Cliente em (-16.6869, -49.2648); 0,0005° de latitude são ~55 m, 0,01° são ~1,1 km.
const AT_CUSTOMER = { latitude: -16.6869, longitude: -49.2648, accuracyMeters: 8 }
const FAR = { latitude: -16.6769, longitude: -49.2648, accuracyMeters: 8 }
const JPEG = Buffer.from('imagem-de-teste').toString('base64')

let testDb: TestDatabase
let app: Awaited<ReturnType<typeof buildApp>>
let world: Awaited<ReturnType<typeof createWorld>>
let storage: ReturnType<typeof createMemoryStorage>
let dayCounter = 0

beforeAll(async () => {
  testDb = await createTestDatabase()
  storage = createMemoryStorage()
  app = await buildApp({
    db: testDb.db,
    auth: { jwtSecret: TEST_JWT_SECRET },
    now: () => NOW,
    storage,
  })
  world = await createWorld(testDb.db)
  await testDb.db.insert(systemSettings).values({
    checkinRadiusMeters: 100,
    scoreWeightRevenue: 50,
    scoreWeightVisits: 30,
    scoreWeightNewCustomers: 20,
  })
})
afterAll(async () => {
  await app.close()
  await testDb.drop()
})

/** Uma Visita nova do Vendedor A1, com `loanCount` Comodatos ativos no Cliente. */
async function newVisit(loanCount = 0) {
  dayCounter += 1
  const date = new Date(Date.UTC(2026, 0, dayCounter)).toISOString().slice(0, 10)
  const customer = await insertCustomer(testDb.db, { coordinatorId: world.coordinatorA.id })
  const { visits: rows } = await insertRoute(testDb.db, {
    sellerId: world.sellerA1.id,
    createdById: world.coordinatorA.id,
    date,
    visits: [{ customerId: customer.id }],
  })
  const visit = rows[0] as { id: string }
  const [material] = await testDb.db
    .insert(posMaterials)
    .values({ id: uuidv7(), name: `Geladeira ${dayCounter}`, category: 'Refrigeração' })
    .returning()
  const loanIds: string[] = []
  for (let i = 0; i < loanCount; i += 1) {
    const [loan] = await testDb.db
      .insert(loans)
      .values({
        id: uuidv7(),
        materialId: (material as { id: string }).id,
        customerId: customer.id,
        serialNumber: `SN-${dayCounter}-${i}`,
        installedAt: '2026-01-01',
      })
      .returning()
    loanIds.push((loan as { id: string }).id)
  }
  return { visitId: visit.id, customerId: customer.id, loanIds }
}

const call = async (
  method: 'GET' | 'POST' | 'PUT',
  url: string,
  user: { id: string } | undefined,
  payload?: object,
) =>
  app.inject({
    method,
    url,
    ...(user ? { headers: await bearer(user) } : {}),
    ...(payload ? { payload } : {}),
  })

const checkIn = (visitId: string, body: object, user: { id: string } = world.sellerA1) =>
  call('POST', `/v1/visits/${visitId}/check-in`, user, {
    ...AT_CUSTOMER,
    occurredAt: '2026-11-10T13:00:00Z',
    ...body,
  })

const auditBody = (items: object[]) => ({ items })
const item = (loanId: string, condition: string, extra: object = {}) => ({
  id: uuidv7(),
  loanId,
  condition,
  occurredAt: '2026-11-10T13:05:00Z',
  ...extra,
})
const checkOut = (visitId: string, body: object) =>
  call('POST', `/v1/visits/${visitId}/check-out`, world.sellerA1, {
    occurredAt: '2026-11-10T13:30:00Z',
    ...body,
  })
const problem = (response: { json: () => unknown }) => response.json() as Problema

describe('POST /v1/visits/:id/check-in', () => {
  it('No Local: grava a leitura, a distância e deixa a Visita Em andamento', async () => {
    const { visitId } = await newVisit()
    const response = await checkIn(visitId, { latitude: -16.6864 })
    expect(response.statusCode).toBe(200)
    const visit: RouteVisit = routeVisitSchema.parse(response.json())
    expect(visit.status).toBe('in_progress')
    expect(visit.checkInStatus).toBe('on_site')
    expect(visit.checkInDistanceMeters).toBeGreaterThan(40)
    expect(visit.checkInDistanceMeters).toBeLessThan(70)
    expect(visit.checkedInAt).toBe('2026-11-10T13:00:00.000Z')
  })

  it('Fora do Raio sem justificativa: 422, e a Visita continua Pendente', async () => {
    const { visitId } = await newVisit()
    const response = await checkIn(visitId, FAR)
    expect(response.statusCode).toBe(422)
    expect(problem(response).codigo).toBe('JUSTIFICATIVA_OBRIGATORIA')
    const again = await checkIn(visitId, { ...FAR, justification: 'Cliente mudou de endereço' })
    expect(again.statusCode).toBe(200)
    const visit = routeVisitSchema.parse(again.json())
    expect(visit.checkInStatus).toBe('out_of_radius')
    expect(visit.checkInJustification).toBe('Cliente mudou de endereço')
  })

  it('recusa posição simulada (RN01)', async () => {
    const { visitId } = await newVisit()
    const response = await checkIn(visitId, { mocked: true })
    expect(response.statusCode).toBe(422)
    expect(problem(response).codigo).toBe('POSICAO_SIMULADA')
  })

  it('reenviar o mesmo check-in é idempotente; outro horário é 409', async () => {
    const { visitId } = await newVisit()
    expect((await checkIn(visitId, {})).statusCode).toBe(200)
    expect((await checkIn(visitId, {})).statusCode).toBe(200)
    const other = await checkIn(visitId, { occurredAt: '2026-11-10T14:00:00Z' })
    expect(other.statusCode).toBe(409)
    expect(problem(other).codigo).toBe('VISITA_JA_INICIADA')
  })

  it('só o Vendedor dono da Visita: outro Vendedor 404, gestão 403, sem token 401', async () => {
    const { visitId } = await newVisit()
    expect((await checkIn(visitId, {}, world.sellerA2)).statusCode).toBe(404)
    expect((await checkIn(visitId, {}, world.coordinatorA)).statusCode).toBe(403)
    expect(
      (
        await call('POST', `/v1/visits/${visitId}/check-in`, undefined, {
          ...AT_CUSTOMER,
          occurredAt: '2026-11-10T13:00:00Z',
        })
      ).statusCode,
    ).toBe(401)
  })
})

describe('PUT /v1/visits/:id/audit e POST /v1/visits/:id/photos', () => {
  it('exige a Visita em andamento', async () => {
    const { visitId, loanIds } = await newVisit(1)
    const response = await call(
      'PUT',
      `/v1/visits/${visitId}/audit`,
      world.sellerA1,
      auditBody([item(loanIds[0] as string, 'intact')]),
    )
    expect(response.statusCode).toBe(409)
    expect(problem(response).codigo).toBe('VISITA_FORA_DE_ANDAMENTO')
  })

  it('grava os itens, reenviar não duplica e auditar de novo atualiza', async () => {
    const { visitId, loanIds } = await newVisit(2)
    await checkIn(visitId, {})
    const first = auditBody([
      item(loanIds[0] as string, 'intact'),
      item(loanIds[1] as string, 'missing', { justification: 'Levado pelo cliente' }),
    ])
    const url = `/v1/visits/${visitId}/audit`
    const saved = await call('PUT', url, world.sellerA1, first)
    expect(saved.statusCode).toBe(200)
    expect(visitAuditSchema.parse(saved.json()).items).toHaveLength(2)

    await call('PUT', url, world.sellerA1, first)
    const changed = await call(
      'PUT',
      url,
      world.sellerA1,
      auditBody([item(loanIds[0] as string, 'needs_maintenance')]),
    )
    const audit: VisitAudit = visitAuditSchema.parse(changed.json())
    expect(audit.items).toHaveLength(2)
    expect(audit.items.find((i) => i.loanId === loanIds[0])?.condition).toBe('needs_maintenance')
    expect(
      await testDb.db.select().from(auditItems).where(eq(auditItems.visitId, visitId)),
    ).toHaveLength(2)
  })

  it('recusa Comodato de outro Cliente e item ausente sem justificativa', async () => {
    const { visitId } = await newVisit(1)
    const other = await newVisit(1)
    await checkIn(visitId, {})
    const url = `/v1/visits/${visitId}/audit`
    const foreign = await call(
      'PUT',
      url,
      world.sellerA1,
      auditBody([item(other.loanIds[0] as string, 'intact')]),
    )
    expect(foreign.statusCode).toBe(422)
    expect(problem(foreign).codigo).toBe('COMODATO_INVALIDO')
    const unjustified = await call(
      'PUT',
      url,
      world.sellerA1,
      auditBody([item(other.loanIds[0] as string, 'missing')]),
    )
    expect(unjustified.statusCode).toBe(422)
  })

  it('envia a Foto ligada ao item; reenviar o mesmo id devolve a mesma Foto', async () => {
    const { visitId, loanIds } = await newVisit(1)
    await checkIn(visitId, {})
    const entry = item(loanIds[0] as string, 'damaged')
    await call('PUT', `/v1/visits/${visitId}/audit`, world.sellerA1, auditBody([entry]))
    const body = {
      id: uuidv7(),
      auditItemId: entry.id,
      takenAt: '2026-11-10T13:06:00Z',
      dataBase64: JPEG,
    }
    const url = `/v1/visits/${visitId}/photos`
    const sent = await call('POST', url, world.sellerA1, body)
    expect(sent.statusCode).toBe(201)
    const stored = (sent.json() as { storageKey: string }).storageKey
    expect(storage.files.has(stored)).toBe(true)
    expect((await call('POST', url, world.sellerA1, body)).statusCode).toBe(201)
    expect(await testDb.db.select().from(photos).where(eq(photos.visitId, visitId))).toHaveLength(1)
  })

  it('recusa Foto de item que não é da Visita', async () => {
    const { visitId } = await newVisit()
    await checkIn(visitId, {})
    const response = await call('POST', `/v1/visits/${visitId}/photos`, world.sellerA1, {
      id: uuidv7(),
      auditItemId: uuidv7(),
      takenAt: '2026-11-10T13:06:00Z',
      dataBase64: JPEG,
    })
    expect(response.statusCode).toBe(422)
    expect(problem(response).codigo).toBe('ITEM_INVALIDO')
  })
})

describe('POST /v1/visits/:id/check-out', () => {
  it('bloqueia pela RN03: item Avariado sem Foto não fecha a Visita', async () => {
    const { visitId, loanIds } = await newVisit(1)
    await checkIn(visitId, {})
    const entry = item(loanIds[0] as string, 'damaged')
    await call('PUT', `/v1/visits/${visitId}/audit`, world.sellerA1, auditBody([entry]))

    const blocked = await checkOut(visitId, { outcome: 'audit_only' })
    expect(blocked.statusCode).toBe(422)
    expect(problem(blocked).codigo).toBe('RN03')

    await call('POST', `/v1/visits/${visitId}/photos`, world.sellerA1, {
      id: uuidv7(),
      auditItemId: entry.id,
      takenAt: '2026-11-10T13:06:00Z',
      dataBase64: JPEG,
    })
    const done = await checkOut(visitId, { outcome: 'audit_only' })
    expect(done.statusCode).toBe(200)
    expect(routeVisitSchema.parse(done.json()).status).toBe('completed')
  })

  it('Venda realizada exige Pedido; Apenas auditoria exige itens', async () => {
    const { visitId } = await newVisit()
    await checkIn(visitId, {})
    const noOrder = await checkOut(visitId, { outcome: 'sale_made' })
    expect(problem(noOrder).codigo).toBe('DESFECHO_SEM_PEDIDO')
    const noAudit = await checkOut(visitId, { outcome: 'audit_only' })
    expect(problem(noAudit).codigo).toBe('DESFECHO_SEM_AUDITORIA')
  })

  it('Venda realizada com Pedido fecha a Visita; reenviar é idempotente', async () => {
    const { visitId } = await newVisit()
    await checkIn(visitId, {})
    const [product] = await testDb.db
      .insert(products)
      .values({
        id: uuidv7(),
        sku: `P-${visitId}`,
        name: 'Produto',
        category: 'Bebidas',
        unitPriceCents: 500,
      })
      .returning()
    const order = {
      id: uuidv7(),
      visitId,
      items: [{ productId: (product as { id: string }).id, quantity: 2 }],
    }
    const sent = await call('POST', '/v1/orders', world.sellerA1, order)
    expect(sent.statusCode).toBe(201)
    // Reenvio do mesmo Pedido (fila): devolve o mesmo, sem duplicar.
    const again = await call('POST', '/v1/orders', world.sellerA1, order)
    expect(again.statusCode).toBe(201)
    expect((again.json() as { id: string }).id).toBe(order.id)

    const done = await checkOut(visitId, { outcome: 'sale_made' })
    expect(done.statusCode).toBe(200)
    expect(routeVisitSchema.parse(done.json()).status).toBe('completed')
    expect((await checkOut(visitId, { outcome: 'sale_made' })).statusCode).toBe(200)
    const other = await checkOut(visitId, {
      outcome: 'not_performed',
      outcomeJustification: 'Mudou de ideia',
    })
    expect(problem(other).codigo).toBe('VISITA_JA_ENCERRADA')
  })

  it('Cliente fechado exige justificativa e deixa a Visita Não realizada', async () => {
    const { visitId } = await newVisit()
    await checkIn(visitId, {})
    expect((await checkOut(visitId, { outcome: 'customer_closed' })).statusCode).toBe(422)
    const done = await checkOut(visitId, {
      outcome: 'customer_closed',
      outcomeJustification: 'Loja fechada',
    })
    expect(done.statusCode).toBe(200)
    expect(routeVisitSchema.parse(done.json()).status).toBe('not_performed')
  })

  it('sem check-in: 409', async () => {
    const { visitId } = await newVisit()
    const response = await checkOut(visitId, {
      outcome: 'not_performed',
      outcomeJustification: 'x',
    })
    expect(response.statusCode).toBe(409)
  })
})
