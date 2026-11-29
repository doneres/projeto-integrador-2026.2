import { z } from 'zod'
import { instanteSchema } from './comum'
import { customerSchema } from './customer'
import { loanSchema, posMaterialSchema } from './pos-material'
import { productSchema } from './product'
import { routeDetailSchema } from './route'

// Snapshot de sync do app do Vendedor (#27): o que ele precisa para trabalhar offline.

/**
 * Prospecção do próprio Vendedor: um Cliente de origem `prospect`. O `status` diz onde ela está
 * (Pendente de aprovação, aprovada = `active`, Rejeitada) e `rejectionReason` o motivo da recusa.
 * Prospecção não entra em rota nem recebe Pedido (RN04).
 */
export const prospectSchema = customerSchema.refine((customer) => customer.origin === 'prospect', {
  message: 'Só uma Prospecção entra nesta lista',
})
export type Prospect = z.infer<typeof prospectSchema>

/** Comodato ativo de um Cliente da rota, com o Material, para auditar offline. */
export const snapshotLoanSchema = loanSchema.extend({ material: posMaterialSchema })
export type SnapshotLoan = z.infer<typeof snapshotLoanSchema>

/**
 * Resposta do GET /v1/sync/snapshot, sempre completa. Rotas de hoje e de amanhã (cada Visita já
 * traz o Cliente), raio do Check-in, Prospecções do próprio Vendedor, Comodatos ativos dos
 * Clientes dessas rotas e o catálogo de Produtos ativos.
 */
export const syncSnapshotSchema = z.object({
  /** Quando o servidor montou o snapshot. */
  generatedAt: instanteSchema,
  checkinRadiusMeters: z.number().int().positive(),
  routes: z.array(routeDetailSchema),
  prospects: z.array(prospectSchema),
  loans: z.array(snapshotLoanSchema),
  products: z.array(productSchema),
})
export type SyncSnapshot = z.infer<typeof syncSnapshotSchema>
