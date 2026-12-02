import { loanDetailSchema, type Problema, posMaterialSchema, productSchema } from '@axis/contracts'
import { v7 as uuidv7 } from 'uuid'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TEST_JWT_SECRET } from '../../test/support/config'
import { createTestDatabase, type TestDatabase } from '../../test/support/database'
import { insertCustomer } from '../../test/support/factories'
import { bearer, createWorld } from '../../test/support/world'
import { buildApp } from '../app'
import { loans, posMaterials } from '../db/schema'

let testDb: TestDatabase
let app: Awaited<ReturnType<typeof buildApp>>
let world: Awaited<ReturnType<typeof createWorld>>
let ativo: Awaited<ReturnType<typeof insertCustomer>>
let inativo: Awaited<ReturnType<typeof insertCustomer>>

beforeAll(async () => {
  testDb = await createTestDatabase()
  app = await buildApp({ db: testDb.db, auth: { jwtSecret: TEST_JWT_SECRET } })
  world = await createWorld(testDb.db)
  ativo = await insertCustomer(testDb.db, { coordinatorId: world.coordinatorA.id })
  inativo = await insertCustomer(testDb.db, {
    coordinatorId: world.coordinatorA.id,
    status: 'inactive',
  })
})

afterAll(async () => {
  await app.close()
  await testDb.drop()
})

const call = async (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  user: { id: string },
  payload?: unknown,
) =>
  app.inject({
    method,
    url,
    headers: await bearer(user),
    ...(payload === undefined ? {} : { payload: payload as object }),
  })

const produto = (over: Record<string, unknown> = {}) => ({
  sku: 'ref-350',
  name: 'Refrigerante 350 ml',
  category: 'Bebidas',
  unitPriceCents: 450,
  referenceStock: 120,
  imageUrl: null,
  ...over,
})

describe('Produtos: cadastro pelo Administrador', () => {
  let id: string

  it('cadastra com o SKU em maiúsculas', async () => {
    const response = await call('POST', '/v1/products', world.admin, produto())
    expect(response.statusCode).toBe(201)
    const created = productSchema.parse(response.json())
    expect(created).toMatchObject({ sku: 'REF-350', active: true })
    id = created.id
  })

  it('409 para SKU repetido, mesmo em minúsculas', async () => {
    const response = await call('POST', '/v1/products', world.admin, produto({ sku: 'Ref-350' }))
    expect(response.statusCode).toBe(409)
    expect((response.json() as Problema).codigo).toBe('SKU_JA_CADASTRADO')
  })

  it('edita o preço e lê o detalhe', async () => {
    const response = await call(
      'PUT',
      `/v1/products/${id}`,
      world.admin,
      produto({ unitPriceCents: 499 }),
    )
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ unitPriceCents: 499 })
    expect((await call('GET', `/v1/products/${id}`, world.sellerA1)).statusCode).toBe(200)
  })

  it('inativo some do detalhe para quem não é Administrador', async () => {
    const off = await call('PATCH', `/v1/products/${id}/status`, world.admin, { active: false })
    expect(off.json()).toMatchObject({ active: false })
    expect((await call('GET', `/v1/products/${id}`, world.sellerA1)).statusCode).toBe(404)
    expect((await call('GET', `/v1/products/${id}`, world.admin)).statusCode).toBe(200)
  })

  it('só o Administrador escreve; 422 para preço zero', async () => {
    for (const user of [world.coordinatorA, world.director, world.sellerA1]) {
      const response = await call('POST', '/v1/products', user, produto({ sku: 'X-1' }))
      expect(response.statusCode).toBe(403)
    }
    const zero = await call(
      'POST',
      '/v1/products',
      world.admin,
      produto({ sku: 'X-2', unitPriceCents: 0 }),
    )
    expect(zero.statusCode).toBe(422)
  })
})

describe('Materiais de PDV e Comodatos', () => {
  let materialId: string
  let loanId: string

  it('o Administrador cadastra, edita e lê um Material', async () => {
    const created = await call('POST', '/v1/pos-materials', world.admin, {
      name: 'Geladeira 2 portas',
      category: 'Refrigeração',
    })
    expect(created.statusCode).toBe(201)
    materialId = posMaterialSchema.parse(created.json()).id

    const edited = await call('PUT', `/v1/pos-materials/${materialId}`, world.admin, {
      name: 'Geladeira vertical 2 portas',
      category: 'Refrigeração',
    })
    expect(edited.json()).toMatchObject({ name: 'Geladeira vertical 2 portas' })
    expect(
      (await call('GET', `/v1/pos-materials/${materialId}`, world.coordinatorA)).statusCode,
    ).toBe(200)
    expect((await call('GET', `/v1/pos-materials/${materialId}`, world.sellerA1)).statusCode).toBe(
      403,
    )
  })

  it('registra o Comodato num Cliente ativo e devolve o Material e o Cliente', async () => {
    const response = await call('POST', '/v1/loans', world.admin, {
      materialId,
      customerId: ativo.id,
      serialNumber: 'PAT-0001',
      installedAt: '2026-11-01',
    })
    expect(response.statusCode).toBe(201)
    const loan = loanDetailSchema.parse(response.json())
    expect(loan).toMatchObject({ endedAt: null, serialNumber: 'PAT-0001' })
    expect(loan.material?.id).toBe(materialId)
    expect(loan.customer?.id).toBe(ativo.id)
    loanId = loan.id
  })

  it('409 para patrimônio em outro Comodato ativo; 422 para Cliente inativo', async () => {
    const repetido = await call('POST', '/v1/loans', world.admin, {
      materialId,
      customerId: ativo.id,
      serialNumber: 'pat-0001',
      installedAt: '2026-11-02',
    })
    expect(repetido.statusCode).toBe(409)
    expect((repetido.json() as Problema).codigo).toBe('NUMERO_SERIE_EM_USO')

    const clienteInativo = await call('POST', '/v1/loans', world.admin, {
      materialId,
      customerId: inativo.id,
      serialNumber: 'PAT-0002',
      installedAt: '2026-11-02',
    })
    expect(clienteInativo.statusCode).toBe(422)
    expect((clienteInativo.json() as Problema).erros?.[0]?.campo).toBe('customerId')
  })

  it('não exclui Material com Comodato ativo', async () => {
    const response = await call('DELETE', `/v1/pos-materials/${materialId}`, world.admin)
    expect(response.statusCode).toBe(409)
    expect((response.json() as Problema).codigo).toBe('MATERIAL_EM_USO')
  })

  it('encerra o Comodato, que não pode ser encerrado de novo nem antes da instalação', async () => {
    const antes = await call('PATCH', `/v1/loans/${loanId}/end`, world.admin, {
      endedAt: '2026-10-01',
    })
    expect(antes.statusCode).toBe(422)

    const ok = await call('PATCH', `/v1/loans/${loanId}/end`, world.admin, {
      endedAt: '2026-11-20',
    })
    expect(ok.statusCode).toBe(200)
    expect(ok.json()).toMatchObject({ endedAt: '2026-11-20' })

    const denovo = await call('PATCH', `/v1/loans/${loanId}/end`, world.admin, {
      endedAt: '2026-11-21',
    })
    expect(denovo.statusCode).toBe(409)
  })

  it('Material com histórico é inativado, não excluído; sem histórico, é excluído', async () => {
    const comHistorico = await call('DELETE', `/v1/pos-materials/${materialId}`, world.admin)
    expect(comHistorico.statusCode).toBe(409)
    expect((comHistorico.json() as Problema).codigo).toBe('MATERIAL_COM_HISTORICO')

    const [novo] = await testDb.db
      .insert(posMaterials)
      .values({ id: uuidv7(), name: 'Banner', category: 'Comunicação' })
      .returning()
    const response = await call('DELETE', `/v1/pos-materials/${novo?.id}`, world.admin)
    expect(response.statusCode).toBe(204)
  })

  it('Material inativo não recebe Comodato; só o Administrador escreve', async () => {
    await call('PATCH', `/v1/pos-materials/${materialId}/status`, world.admin, { active: false })
    const response = await call('POST', '/v1/loans', world.admin, {
      materialId,
      customerId: ativo.id,
      serialNumber: 'PAT-0003',
      installedAt: '2026-11-25',
    })
    expect(response.statusCode).toBe(422)

    for (const user of [world.coordinatorA, world.director]) {
      expect(
        (
          await call('POST', '/v1/pos-materials', user, {
            name: 'X',
            category: 'Y',
          })
        ).statusCode,
      ).toBe(403)
    }
    const all = await testDb.db.select().from(loans)
    expect(all).toHaveLength(1)
  })
})
