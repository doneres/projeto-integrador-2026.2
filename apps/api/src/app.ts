import fastifyRateLimit from '@fastify/rate-limit'
import fastifySwagger from '@fastify/swagger'
import scalarReference from '@scalar/fastify-api-reference'
import Fastify, { type FastifyServerOptions } from 'fastify'
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod'
import { registerAuthentication } from './auth/authenticate'
import type { AuthOptions } from './auth/options'
import type { Database } from './db/client'
import { registerErrorHandling } from './errors'
import { authRoutes } from './routes/auth'
import { customerRoutes } from './routes/customers'
import { dashboardRoutes } from './routes/dashboard'
import { goalRoutes } from './routes/goals'
import { healthRoutes } from './routes/health'
import { meRoutes } from './routes/me'
import { orderRoutes } from './routes/orders'
import { posRoutes } from './routes/pos'
import { posAdminRoutes } from './routes/pos-admin'
import { productRoutes } from './routes/products'
import { routeRoutes } from './routes/routes'
import { syncRoutes } from './routes/sync'
import { userRoutes } from './routes/users'
import { visitRoutes } from './routes/visits'
import { createMemoryStorage, type PhotoStorage } from './storage/photo-storage'

declare module 'fastify' {
  interface FastifyInstance {
    db: Database
    /** O relógio da API: os testes o fixam para provar o corte do dia em America/Sao_Paulo. */
    now: () => Date
    /** Onde as Fotos das Auditorias são gravadas (disco, Cloudinary ou memória nos testes). */
    storage: PhotoStorage
  }
}

export type AppOptions = {
  db: Database
  auth: AuthOptions
  /** Quantos proxies confiar (Render: 1; 0 = nenhum). O endereço do cliente vem do X-Forwarded-For. */
  trustProxy?: number
  logger?: FastifyServerOptions['logger']
  /** Relógio injetável (padrão: a hora do servidor). */
  now?: () => Date
  /** Armazenamento das Fotos (padrão: memória, para os testes). */
  storage?: PhotoStorage
}

/** Monta a API sem abrir porta: o servidor (`server.ts`) escuta, os testes usam `app.inject()`. */
export async function buildApp({
  db,
  auth,
  logger = false,
  trustProxy = 0,
  now = () => new Date(),
  storage = createMemoryStorage(),
}: AppOptions) {
  // Confia nos `trustProxy` saltos mais próximos; o cliente é o endereço logo depois deles.
  const app = Fastify({
    logger,
    trustProxy: trustProxy > 0 ? (_address, hop) => hop < trustProxy : false,
  })

  app.setValidatorCompiler(validatorCompiler)
  app.setSerializerCompiler(serializerCompiler)
  registerErrorHandling(app)
  app.decorate('db', db)
  app.decorate('now', now)
  app.decorate('storage', storage)
  registerAuthentication(app, auth)

  // A documentação sai dos mesmos schemas Zod de @axis/contracts que validam as rotas.
  await app.register(fastifySwagger, {
    openapi: {
      info: { title: 'AXIS API', version: '0.0.0' },
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
    },
    transform: jsonSchemaTransform,
  })
  await app.register(scalarReference, { routePrefix: '/docs' })

  // Sem limite global: só as rotas que declaram `config.rateLimit` (o login) são limitadas.
  await app.register(fastifyRateLimit, { global: false })

  await app.register(healthRoutes)
  await app.register(authRoutes, auth)
  await app.register(meRoutes)
  await app.register(customerRoutes)
  await app.register(productRoutes)
  await app.register(orderRoutes)
  await app.register(goalRoutes)
  await app.register(posRoutes)
  await app.register(posAdminRoutes)
  await app.register(dashboardRoutes)
  await app.register(routeRoutes)
  await app.register(syncRoutes)
  await app.register(userRoutes)
  await app.register(visitRoutes)

  return app
}
