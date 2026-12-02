import { type Problema, pageOf, userWithCoordinatorSchema } from '@axis/contracts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { TEST_JWT_SECRET } from '../../test/support/config'
import { createTestDatabase, type TestDatabase } from '../../test/support/database'
import { bearer, createWorld } from '../../test/support/world'
import { buildApp } from '../app'

let testDb: TestDatabase
let app: Awaited<ReturnType<typeof buildApp>>
let world: Awaited<ReturnType<typeof createWorld>>

const userPage = pageOf(userWithCoordinatorSchema)

beforeAll(async () => {
  testDb = await createTestDatabase()
  app = await buildApp({ db: testDb.db, auth: { jwtSecret: TEST_JWT_SECRET } })
  world = await createWorld(testDb.db)
})

afterAll(async () => {
  await app.close()
  await testDb.drop()
})

const call = async (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH',
  url: string,
  user?: { id: string },
  payload?: unknown,
) =>
  app.inject({
    method,
    url,
    headers: user ? await bearer(user) : {},
    ...(payload === undefined ? {} : { payload: payload as object }),
  })

const login = (identifier: string, password: string) =>
  app.inject({ method: 'POST', url: '/v1/auth/login', payload: { identifier, password } })

const novoVendedor = (over: Record<string, unknown> = {}) => ({
  name: 'Paula Nova',
  email: 'Paula.Nova@axis.test',
  registration: '7001',
  role: 'seller',
  coordinatorId: world.coordinatorA.id,
  password: 'senha-inicial-1',
  ...over,
})

describe('GET /v1/users pelo Administrador', () => {
  it('vê todas as contas, com o nome do Coordenador, e filtra por busca e status', async () => {
    const all = await call('GET', '/v1/users?perPage=100', world.admin)
    expect(all.statusCode).toBe(200)
    const page = userPage.parse(all.json())
    expect(page.total).toBe(7)
    expect(page.items.find((u) => u.name === 'seller-a1')?.coordinatorName).toBe('coord-a')

    const search = userPage.parse((await call('GET', '/v1/users?search=coord', world.admin)).json())
    expect(search.items.map((u) => u.name)).toEqual(['coord-a', 'coord-b'])
  })

  it('ordena por perfil em ordem decrescente', async () => {
    const page = userPage.parse(
      (await call('GET', '/v1/users?sortBy=role&order=desc&perPage=100', world.admin)).json(),
    )
    expect(page.items[0]?.role).toBe('seller')
  })
})

describe('GET /v1/users/:id', () => {
  it('Administrador vê qualquer conta; os demais só a própria', async () => {
    expect((await call('GET', `/v1/users/${world.sellerA1.id}`, world.admin)).statusCode).toBe(200)
    expect(
      (await call('GET', `/v1/users/${world.coordinatorA.id}`, world.coordinatorA)).statusCode,
    ).toBe(200)
    expect(
      (await call('GET', `/v1/users/${world.sellerA1.id}`, world.coordinatorA)).statusCode,
    ).toBe(403)
  })

  it('404 para conta inexistente', async () => {
    const response = await call(
      'GET',
      '/v1/users/00000000-0000-4000-8000-000000000000',
      world.admin,
    )
    expect(response.statusCode).toBe(404)
  })
})

describe('POST /v1/users', () => {
  it('cadastra um Vendedor que já consegue entrar com a senha inicial', async () => {
    const response = await call('POST', '/v1/users', world.admin, novoVendedor())
    expect(response.statusCode).toBe(201)
    expect(response.json()).toMatchObject({
      email: 'paula.nova@axis.test',
      role: 'seller',
      coordinatorId: world.coordinatorA.id,
      active: true,
    })
    expect(JSON.stringify(response.json())).not.toContain('passwordHash')
    expect((await login('7001', 'senha-inicial-1')).statusCode).toBe(200)
  })

  it('409 para e-mail ou matrícula repetidos', async () => {
    const email = await call(
      'POST',
      '/v1/users',
      world.admin,
      novoVendedor({ email: 'seller-a1@axis.test', registration: '7999' }),
    )
    expect(email.statusCode).toBe(409)
    expect((email.json() as Problema).codigo).toBe('EMAIL_JA_CADASTRADO')

    const registration = await call(
      'POST',
      '/v1/users',
      world.admin,
      novoVendedor({ email: 'outro@axis.test', registration: '7001' }),
    )
    expect(registration.statusCode).toBe(409)
    expect((registration.json() as Problema).codigo).toBe('MATRICULA_JA_CADASTRADA')
  })

  it('422 sem senha, sem Coordenador ou com Coordenador que não é Coordenador', async () => {
    const semSenha = await call(
      'POST',
      '/v1/users',
      world.admin,
      novoVendedor({ email: 'a@axis.test', registration: '7100', password: undefined }),
    )
    expect(semSenha.statusCode).toBe(422)
    expect((semSenha.json() as Problema).erros?.[0]?.campo).toBe('password')

    const semCoordenador = await call(
      'POST',
      '/v1/users',
      world.admin,
      novoVendedor({ email: 'b@axis.test', registration: '7101', coordinatorId: null }),
    )
    expect(semCoordenador.statusCode).toBe(422)

    const coordenadorErrado = await call(
      'POST',
      '/v1/users',
      world.admin,
      novoVendedor({
        email: 'c@axis.test',
        registration: '7102',
        coordinatorId: world.director.id,
      }),
    )
    expect(coordenadorErrado.statusCode).toBe(422)
    expect((coordenadorErrado.json() as Problema).erros?.[0]?.campo).toBe('coordinatorId')
  })

  it('só o Administrador cadastra', async () => {
    for (const user of [world.coordinatorA, world.director, world.sellerA1]) {
      const response = await call(
        'POST',
        '/v1/users',
        user,
        novoVendedor({ email: 'x@axis.test', registration: '7200' }),
      )
      expect(response.statusCode).toBe(403)
    }
  })
})

describe('PUT /v1/users/:id', () => {
  it('edita os dados e move o Vendedor de Equipe', async () => {
    const response = await call('PUT', `/v1/users/${world.sellerA2.id}`, world.admin, {
      name: 'seller-a2 renomeado',
      email: 'seller-a2@axis.test',
      registration: 'a2-novo',
      role: 'seller',
      coordinatorId: world.coordinatorB.id,
    })
    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({
      name: 'seller-a2 renomeado',
      registration: 'a2-novo',
      coordinatorId: world.coordinatorB.id,
    })
  })

  it('409 ao tirar o perfil de um Coordenador que ainda tem Vendedores', async () => {
    const response = await call('PUT', `/v1/users/${world.coordinatorA.id}`, world.admin, {
      name: 'coord-a',
      email: 'coord-a@axis.test',
      registration: 'coord-a-1',
      role: 'director',
    })
    expect(response.statusCode).toBe(409)
    expect((response.json() as Problema).codigo).toBe('COORDENADOR_COM_VENDEDORES')
  })
})

describe('PATCH /v1/users/:id/status e POST /v1/users/:id/password-reset', () => {
  it('desativar corta o acesso na hora; reativar devolve', async () => {
    const off = await call('PATCH', `/v1/users/${world.sellerB1.id}/status`, world.admin, {
      active: false,
    })
    expect(off.statusCode).toBe(200)
    expect(off.json()).toMatchObject({ active: false })
    expect((await call('GET', '/v1/me', world.sellerB1)).statusCode).toBe(401)

    await call('PATCH', `/v1/users/${world.sellerB1.id}/status`, world.admin, { active: true })
    expect((await call('GET', '/v1/me', world.sellerB1)).statusCode).toBe(200)
  })

  it('409 para o Administrador desativar a própria conta', async () => {
    const response = await call('PATCH', `/v1/users/${world.admin.id}/status`, world.admin, {
      active: false,
    })
    expect(response.statusCode).toBe(409)
    expect((response.json() as Problema).codigo).toBe('NAO_PODE_DESATIVAR_A_SI_MESMO')
  })

  it('a senha redefinida passa a valer no login', async () => {
    const response = await call(
      'POST',
      `/v1/users/${world.sellerA1.id}/password-reset`,
      world.admin,
      { newPassword: 'senha-redefinida-9' },
    )
    expect(response.statusCode).toBe(200)
    expect(response.json()).toEqual({ message: 'Senha redefinida com sucesso.' })
    expect((await login('seller-a1@axis.test', 'senha-redefinida-9')).statusCode).toBe(200)
    expect((await login('seller-a1@axis.test', 'senha-do-teste')).statusCode).toBe(401)
  })

  it('só o Administrador muda status e senha', async () => {
    expect(
      (
        await call('PATCH', `/v1/users/${world.sellerA1.id}/status`, world.coordinatorA, {
          active: false,
        })
      ).statusCode,
    ).toBe(403)
    expect(
      (
        await call('POST', `/v1/users/${world.sellerA1.id}/password-reset`, world.director, {
          newPassword: 'qualquer-coisa',
        })
      ).statusCode,
    ).toBe(403)
  })
})
