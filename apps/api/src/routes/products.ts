import {
  pageOf,
  problemaSchema,
  productFiltersSchema,
  productInputSchema,
  productSchema,
  productStatusChangeSchema,
} from '@axis/contracts'
import { and, asc, desc, eq, ilike, ne, or } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import type { ZodTypeProvider } from 'fastify-type-provider-zod'
import { v7 as uuidv7 } from 'uuid'
import { z } from 'zod'
import { requireRole } from '../access/scope'
import { isUniqueViolation } from '../db/errors'
import { products } from '../db/schema'
import { ApiError } from '../errors'
import { toProduct } from '../orders/to-order'

const SORT_COLUMNS = {
  name: products.name,
  sku: products.sku,
  category: products.category,
  unitPriceCents: products.unitPriceCents,
  referenceStock: products.referenceStock,
  createdAt: products.createdAt,
} as const

const notFound = () => new ApiError(404, 'NAO_ENCONTRADO', 'Produto não encontrado')
const skuTaken = () =>
  new ApiError(409, 'SKU_JA_CADASTRADO', 'Já existe um produto com este SKU no catálogo.')

/**
 * Catálogo de Produtos (RF20, #44). O Vendedor, o Coordenador e o Diretor enxergam só os ativos;
 * o Administrador, dono do catálogo, vê todos, filtra por `active`, cadastra, edita e inativa.
 * Mudar o preço não altera Pedidos já emitidos: o item guarda o preço congelado.
 */
export async function productRoutes(app: FastifyInstance) {
  const typed = app.withTypeProvider<ZodTypeProvider>()
  const security = [{ bearerAuth: [] }]
  const idParams = z.object({ id: z.uuid() })

  /** SKU sem espaços nas pontas e em maiúsculas: "abc-1" e "ABC-1" são o mesmo item. */
  const normalizeSku = (sku: string) => sku.trim().toUpperCase()

  async function ensureSkuFree(sku: string, exceptId?: string) {
    const [taken] = await app.db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.sku, sku), exceptId ? ne(products.id, exceptId) : undefined))
    if (taken) throw skuTaken()
  }

  const rethrowUnique = (error: unknown): never => {
    if (isUniqueViolation(error, 'product_sku_unique')) throw skuTaken()
    throw error
  }

  typed.get(
    '/v1/products',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['products'],
        summary: 'Lista os Produtos do catálogo',
        security,
        querystring: productFiltersSchema,
        response: {
          200: pageOf(productSchema),
          401: problemaSchema,
          403: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      const { page, perPage, search, category, active, sortBy, order } = request.query
      const owner = request.user.role === 'administrator'
      const term = search ? `%${search.replace(/[%_\\]/g, '\\$&')}%` : undefined
      const where = and(
        owner
          ? active === undefined
            ? undefined
            : eq(products.active, active)
          : eq(products.active, true),
        category ? eq(products.category, category) : undefined,
        term ? or(ilike(products.name, term), ilike(products.sku, term)) : undefined,
      )
      const direction = order === 'desc' ? desc : asc
      const [total, rows] = await Promise.all([
        app.db.$count(products, where),
        app.db
          .select()
          .from(products)
          .where(where)
          .orderBy(direction(SORT_COLUMNS[sortBy]), asc(products.id))
          .limit(perPage)
          .offset((page - 1) * perPage),
      ])
      return { items: rows.map(toProduct), total, page, perPage }
    },
  )

  typed.get(
    '/v1/products/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['products'],
        summary: 'Detalhe de um Produto',
        description: 'Administrador: qualquer Produto. Os demais: só os ativos (404 nos inativos).',
        security,
        params: idParams,
        response: {
          200: productSchema,
          401: problemaSchema,
          404: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request) => {
      const owner = request.user.role === 'administrator'
      const [row] = await app.db
        .select()
        .from(products)
        .where(
          and(eq(products.id, request.params.id), owner ? undefined : eq(products.active, true)),
        )
      if (!row) throw notFound()
      return toProduct(row)
    },
  )

  typed.post(
    '/v1/products',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['products'],
        summary: 'Cadastra um Produto no catálogo',
        description: 'Só o Administrador. O SKU é guardado em maiúsculas e é único (409).',
        security,
        body: productInputSchema,
        response: {
          201: productSchema,
          401: problemaSchema,
          403: problemaSchema,
          409: problemaSchema,
          422: problemaSchema,
        },
      },
    },
    async (request, reply) => {
      requireRole(request.user, 'administrator')
      const sku = normalizeSku(request.body.sku)
      await ensureSkuFree(sku)
      const [created] = await app.db
        .insert(products)
        .values({
          id: uuidv7(),
          sku,
          name: request.body.name.trim(),
          category: request.body.category.trim(),
          unitPriceCents: request.body.unitPriceCents,
          referenceStock: request.body.referenceStock,
          imageUrl: request.body.imageUrl || null,
          active: true,
        })
        .returning()
        .catch(rethrowUnique)
      if (!created) throw new Error('Falha ao cadastrar o produto')
      return reply.code(201).send(toProduct(created))
    },
  )

  typed.put(
    '/v1/products/:id',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['products'],
        summary: 'Edita um Produto do catálogo',
        description:
          'Só o Administrador. O novo preço vale para os próximos Pedidos; os emitidos mantêm o preço congelado.',
        security,
        params: idParams,
        body: productInputSchema,
        response: {
          200: productSchema,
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
      const sku = normalizeSku(request.body.sku)
      await ensureSkuFree(sku, id)
      const [updated] = await app.db
        .update(products)
        .set({
          sku,
          name: request.body.name.trim(),
          category: request.body.category.trim(),
          unitPriceCents: request.body.unitPriceCents,
          referenceStock: request.body.referenceStock,
          imageUrl: request.body.imageUrl || null,
        })
        .where(eq(products.id, id))
        .returning()
        .catch(rethrowUnique)
      if (!updated) throw notFound()
      return toProduct(updated)
    },
  )

  typed.patch(
    '/v1/products/:id/status',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['products'],
        summary: 'Inativa ou reativa um Produto',
        description: 'Só o Administrador. Produto inativo some do catálogo do app e do painel.',
        security,
        params: idParams,
        body: productStatusChangeSchema,
        response: {
          200: productSchema,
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
        .update(products)
        .set({ active: request.body.active })
        .where(eq(products.id, request.params.id))
        .returning()
      if (!updated) throw notFound()
      return toProduct(updated)
    },
  )
}
