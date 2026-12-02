import {
  type ErroDeCampo,
  pageOf,
  passwordResetSchema,
  problemaSchema,
  type UserWithCoordinator,
  userFiltersSchema,
  userInputSchema,
  userSchema,
  userStatusChangeSchema,
  userUpdateInputSchema,
  userWithCoordinatorSchema,
} from '@axis/contracts'
import { and, asc, desc, eq, ilike, ne, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { requireRole, userScope } from '../access/scope'
import { hashPassword } from '../auth/password'
import type { Database } from '../db/client'
import { isUniqueViolation } from '../db/errors'
import { users } from '../db/schema'
import { ApiError } from '../errors'
import { createUser } from '../users/create-user'
import { toUser } from '../users/to-user'

const coordinators = alias(users, 'coordinator')

const SORT_COLUMNS = {
  name: users.name,
  email: users.email,
  registration: users.registration,
  role: users.role,
} as const

const notFound = () => new ApiError(404, 'NAO_ENCONTRADO', 'Usuário não encontrado')
const validation = (erros: ErroDeCampo[]) =>
  new ApiError(422, 'VALIDACAO', 'Dados inválidos', erros)

const emailTaken = () =>
  new ApiError(409, 'EMAIL_JA_CADASTRADO', 'Já existe um usuário com este e-mail.')
const registrationTaken = () =>
  new ApiError(409, 'MATRICULA_JA_CADASTRADA', 'Já existe um usuário com esta matrícula.')

/** Escopo da listagem: o Administrador, dono das contas, vê todas; os demais seguem `userScope`. */
function listScope(user: Parameters<typeof userScope>[0]) {
  return user.role === 'administrator' ? undefined : userScope(user)
}

async function findWithCoordinator(
  db: Database,
  id: string,
): Promise<UserWithCoordinator | undefined> {
  const [row] = await db
    .select({ user: users, coordinatorName: coordinators.name })
    .from(users)
    .leftJoin(coordinators, eq(users.coordinatorId, coordinators.id))
    .where(eq(users.id, id))
  return row ? { ...toUser(row.user), coordinatorName: row.coordinatorName } : undefined
}

/** Recusa e-mail ou matrícula já usados por outra conta (409), com mensagem própria para cada um. */
async function ensureUnique(
  db: Database,
  { email, registration }: { email: string; registration: string },
  exceptId?: string,
) {
  const others = exceptId ? ne(users.id, exceptId) : undefined
  const [byEmail] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email.trim().toLowerCase()), others))
  if (byEmail) throw emailTaken()
  const [byRegistration] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(sql`lower(${users.registration}) = ${registration.trim().toLowerCase()}`, others))
  if (byRegistration) throw registrationTaken()
}

/** O coordenador do Vendedor precisa existir, ser Coordenador e estar ativo (422). */
async function ensureCoordinator(db: Database, coordinatorId: string | null) {
  if (!coordinatorId) return
  const [coordinator] = await db
    .select({ role: users.role, active: users.active })
    .from(users)
    .where(eq(users.id, coordinatorId))
  if (coordinator?.role !== 'coordinator' || !coordinator.active) {
    throw validation([{ campo: 'coordinatorId', mensagem: 'Coordenador inválido ou inativo.' }])
  }
}

function ensureRegistration(registration: string) {
  // O login trata identificador com "@" como e-mail; a matrícula não pode ser confundida com um.
  if (registration.includes('@')) {
    throw validation([{ campo: 'registration', mensagem: 'A matrícula não pode conter "@".' }])
  }
}

/** Traduz a corrida perdida para o unique do banco no mesmo 409 da checagem prévia. */
function rethrowUnique(error: unknown): never {
  if (isUniqueViolation(error, 'user_email_unique')) throw emailTaken()
  if (isUniqueViolation(error, 'user_registration_unique')) throw registrationTaken()
  throw error
}

/**
 * Contas do sistema. A listagem serve ao Coordenador (a sua Equipe, para montar rotas), ao
 * Diretor (todos) e ao Administrador (todos, inclusive inativos). Cadastro, edição, status e
 * redefinição de senha são do Administrador (R2, RF03, #45).
 */
export async function userRoutes(app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>()
  const security = [{ bearerAuth: [] }]
  const idParams = z.object({ id: z.uuid() })

  typed.get(
    '/v1/users',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['users'],
        summary: 'Lista os usuários do escopo do perfil',
        description:
          'Coordenador: a sua Equipe (ele e os Vendedores dele), só contas ativas. Diretor: todas as contas ativas. Administrador: todas, e filtra por `active`. 403 para o Vendedor.',
        security,
        querystring: userFiltersSchema,
        response: {
          200: pageOf(userWithCoordinatorSchema),
          401: problemaSchema,
          403: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      const { page, perPage, role, search, active, coordinatorId, sortBy, order } = request.query
      const owner = request.user.role === 'administrator'
      const term = search ? `%${search.replace(/[%_\\]/g, '\\$&')}%` : undefined
      const where = and(
        listScope(request.user),
        owner
          ? active === undefined
            ? undefined
            : eq(users.active, active)
          : eq(users.active, true),
        role ? eq(users.role, role) : undefined,
        coordinatorId ? eq(users.coordinatorId, coordinatorId) : undefined,
        term
          ? or(ilike(users.name, term), ilike(users.email, term), ilike(users.registration, term))
          : undefined,
      )
      const direction = order === 'desc' ? desc : asc
      const [total, rows] = await Promise.all([
        app.db.$count(users, where),
        app.db
          .select({ user: users, coordinatorName: coordinators.name })
          .from(users)
          .leftJoin(coordinators, eq(users.coordinatorId, coordinators.id))
          .where(where)
          .orderBy(direction(SORT_COLUMNS[sortBy]), asc(users.id))
          .limit(perPage)
          .offset((page - 1) * perPage),
      ])
      return {
        items: rows.map((row) => ({ ...toUser(row.user), coordinatorName: row.coordinatorName })),
        total,
        page,
        perPage,
      }
    },
  )

  typed.get(
    '/v1/users/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['users'],
        summary: 'Detalhe de uma conta',
        description: 'Administrador: qualquer conta. Os demais: só a própria (403 nas outras).',
        security,
        params: idParams,
        response: {
          200: userWithCoordinatorSchema,
          401: problemaSchema,
          403: problemaSchema,
          404: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      if (request.user.role !== 'administrator' && request.user.id !== request.params.id) {
        requireRole(request.user, 'administrator')
      }
      const found = await findWithCoordinator(app.db, request.params.id)
      if (!found) throw notFound()
      return found
    },
  )

  typed.post(
    '/v1/users',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['users'],
        summary: 'Cadastra uma conta',
        description:
          'Só o Administrador. Vendedor exige um Coordenador ativo. A senha inicial é obrigatória aqui. 409 para e-mail ou matrícula repetidos.',
        security,
        body: userInputSchema,
        response: {
          201: userSchema,
          401: problemaSchema,
          403: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request, reply) => {
      requireRole(request.user, 'administrator')
      const { name, email, registration, role, coordinatorId, password } = request.body
      if (!password) {
        throw validation([{ campo: 'password', mensagem: 'Informe a senha inicial' }])
      }
      ensureRegistration(registration)
      await ensureUnique(app.db, { email, registration })
      await ensureCoordinator(app.db, coordinatorId)
      const created = await createUser(app.db, {
        name,
        email,
        registration,
        password,
        role,
        ...(coordinatorId ? { coordinatorId } : {}),
      }).catch(rethrowUnique)
      return reply.code(201).send(toUser(created))
    },
  )

  typed.put(
    '/v1/users/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['users'],
        summary: 'Edita os dados de uma conta',
        description:
          'Só o Administrador. 409 para e-mail ou matrícula repetidos e para tirar o perfil de Coordenador de quem ainda tem Vendedores.',
        security,
        params: idParams,
        body: userUpdateInputSchema,
        response: {
          200: userSchema,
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
      const [current] = await app.db.select().from(users).where(eq(users.id, id))
      if (!current) throw notFound()
      const { name, email, registration, role, coordinatorId } = request.body
      ensureRegistration(registration)
      await ensureUnique(app.db, { email, registration }, id)
      if (coordinatorId === id) {
        throw validation([{ campo: 'coordinatorId', mensagem: 'Coordenador inválido ou inativo.' }])
      }
      await ensureCoordinator(app.db, coordinatorId)
      if (current.role === 'coordinator' && role !== 'coordinator') {
        const sellers = await app.db.$count(users, eq(users.coordinatorId, id))
        if (sellers > 0) {
          throw new ApiError(
            409,
            'COORDENADOR_COM_VENDEDORES',
            'Não é possível alterar o perfil de um coordenador que possui vendedores vinculados.',
          )
        }
      }
      const [updated] = await app.db
        .update(users)
        .set({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          registration: registration.trim(),
          role,
          coordinatorId,
        })
        .where(eq(users.id, id))
        .returning()
        .catch(rethrowUnique)
      if (!updated) throw notFound()
      return toUser(updated)
    },
  )

  typed.patch(
    '/v1/users/:id/status',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['users'],
        summary: 'Ativa ou desativa uma conta',
        description:
          'Só o Administrador. Desativar vale na hora: a conta perde o acesso mesmo com token válido. 409 para desativar a própria conta.',
        security,
        params: idParams,
        body: userStatusChangeSchema,
        response: {
          200: userSchema,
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
      if (id === request.user.id && !request.body.active) {
        throw new ApiError(
          409,
          'NAO_PODE_DESATIVAR_A_SI_MESMO',
          'Você não pode desativar a sua própria conta conectada.',
        )
      }
      const [updated] = await app.db
        .update(users)
        .set({ active: request.body.active })
        .where(eq(users.id, id))
        .returning()
      if (!updated) throw notFound()
      return toUser(updated)
    },
  )

  typed.post(
    '/v1/users/:id/password-reset',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['users'],
        summary: 'Redefine a senha de uma conta',
        description: 'Só o Administrador (RF03).',
        security,
        params: idParams,
        body: passwordResetSchema,
        response: {
          200: z.object({ message: z.string() }),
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
        .update(users)
        .set({ passwordHash: await hashPassword(request.body.newPassword) })
        .where(eq(users.id, request.params.id))
        .returning({ id: users.id })
      if (!updated) throw notFound()
      return { message: 'Senha redefinida com sucesso.' }
    },
  )
}
