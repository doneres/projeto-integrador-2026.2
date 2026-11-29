import type {
  AuditItemInput,
  CheckInBody,
  CheckOutBody,
  RouteVisit,
  VisitStatus,
} from '@axis/contracts'
import type { KeyValueStore } from '@/services/key-value-store'

// Trabalho do Vendedor numa Visita, guardado no aparelho (ADR 0002, em versão simples): cada passo
// (check-in, auditoria, Fotos, Pedido, check-out) é gravado aqui e enviado ao servidor em ordem
// pelo `outbox`. O servidor é idempotente por id, então reenviar um passo nunca duplica.

export type StepStatus = 'pending' | 'sent' | 'error'

export type Step<T> = {
  data: T
  status: StepStatus
  /** Motivo da recusa do servidor, quando `status` é `error`. */
  error?: string
}

export type PhotoData = { id: string; auditItemId: string | null; takenAt: string }
export type AuditData = { items: AuditItemInput[] }
export type OrderData = { id: string; items: { productId: string; quantity: number }[] }

/** A ordem em que o servidor aceita os passos de uma Visita. */
export const STEP_ORDER = ['checkIn', 'audit', 'photos', 'order', 'checkOut'] as const
export type StepKey = (typeof STEP_ORDER)[number]

export type VisitWork = {
  visitId: string
  startedAt: string
  checkIn?: Step<CheckInBody>
  audit?: Step<AuditData>
  photos: Step<PhotoData>[]
  order?: Step<OrderData>
  checkOut?: Step<CheckOutBody>
}

export const emptyWork = (visitId: string, startedAt: string): VisitWork => ({
  visitId,
  startedAt,
  photos: [],
})

/** Todos os passos de uma Visita, na ordem de envio. */
export function stepsOf(work: VisitWork): { key: StepKey; step: Step<unknown>; index?: number }[] {
  const steps: { key: StepKey; step: Step<unknown>; index?: number }[] = []
  if (work.checkIn) steps.push({ key: 'checkIn', step: work.checkIn })
  if (work.audit) steps.push({ key: 'audit', step: work.audit })
  work.photos.forEach((step, index) => {
    steps.push({ key: 'photos', step, index })
  })
  if (work.order) steps.push({ key: 'order', step: work.order })
  if (work.checkOut) steps.push({ key: 'checkOut', step: work.checkOut })
  return steps
}

export type SyncState = 'none' | 'synced' | 'pending' | 'error'

/** Onde a Visita está em relação ao servidor: nada feito, tudo enviado, aguardando ou recusado. */
export function syncStateOf(work: VisitWork | undefined): SyncState {
  if (!work) return 'none'
  const steps = stepsOf(work)
  if (steps.length === 0) return 'none'
  if (steps.some(({ step }) => step.status === 'error')) return 'error'
  if (steps.some(({ step }) => step.status === 'pending')) return 'pending'
  return 'synced'
}

/** A Visita como o Vendedor a vê: o que ele já fez no aparelho vale mais que o snapshot velho. */
export function visitWithWork(visit: RouteVisit, work: VisitWork | undefined): RouteVisit {
  if (!work?.checkIn) return visit
  // O servidor já encerrou: vale o servidor.
  if (visit.status === 'completed' || visit.status === 'not_performed') return visit
  let status: VisitStatus = 'in_progress'
  let outcome = visit.outcome
  let checkedOutAt = visit.checkedOutAt
  if (work.checkOut) {
    outcome = work.checkOut.data.outcome
    checkedOutAt = work.checkOut.data.occurredAt
    status = outcome === 'sale_made' || outcome === 'audit_only' ? 'completed' : 'not_performed'
  }
  return {
    ...visit,
    status,
    outcome,
    checkedOutAt,
    checkedInAt: visit.checkedInAt ?? work.checkIn.data.occurredAt,
  }
}

export type VisitWorkListener = () => void

export type VisitWorkRepository = {
  /** Tudo o que o Vendedor logado fez no aparelho, da Visita mais antiga para a mais nova. */
  all(): Promise<VisitWork[]>
  get(visitId: string): Promise<VisitWork | undefined>
  /** Grava (ou troca) o trabalho de uma Visita e avisa quem acompanha. */
  save(work: VisitWork): Promise<void>
  remove(visitId: string): Promise<void>
  /** A Foto em base64 fica à parte: o JSON do trabalho não carrega imagens. */
  savePhotoData(id: string, base64: string): Promise<void>
  photoData(id: string): Promise<string | null>
  subscribe(listener: VisitWorkListener): () => void
}

type Table = Record<string, VisitWork>

/**
 * Trabalho por Vendedor: cada conta tem o seu arquivo, então trocar de usuário no mesmo aparelho
 * não mistura (nem apaga) o que ficou pendente.
 */
export function createVisitWorkRepository(
  store: KeyValueStore,
  currentUserId: () => Promise<string | null>,
): VisitWorkRepository {
  const cache = new Map<string, Table>()
  const listeners = new Set<VisitWorkListener>()
  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  const keyOf = (userId: string) => `visit-work-${userId}`

  async function load(): Promise<{ userId: string; table: Table } | null> {
    const userId = await currentUserId()
    if (!userId) return null
    let table = cache.get(userId)
    if (!table) {
      const raw = await store.get(keyOf(userId))
      table = raw ? (JSON.parse(raw) as Table) : {}
      cache.set(userId, table)
    }
    return { userId, table }
  }

  async function persist(userId: string, table: Table) {
    await store.set(keyOf(userId), JSON.stringify(table))
    notify()
  }

  return {
    async all() {
      const loaded = await load()
      if (!loaded) return []
      return Object.values(loaded.table).sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    },
    async get(visitId) {
      return (await load())?.table[visitId]
    },
    async save(work) {
      const loaded = await load()
      if (!loaded) return
      loaded.table[work.visitId] = work
      await persist(loaded.userId, loaded.table)
    },
    async remove(visitId) {
      const loaded = await load()
      if (!loaded) return
      delete loaded.table[visitId]
      await persist(loaded.userId, loaded.table)
    },
    savePhotoData: (id, base64) => store.set(`photo-${id}`, base64),
    photoData: (id) => store.get(`photo-${id}`),
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/**
 * Descarta um passo que o servidor recusou. Uma Foto sai sozinha; qualquer outro passo leva junto
 * tudo o que vem depois dele na mesma Visita, porque os seguintes dependem dele. Descartar o
 * check-in devolve a Visita a Pendente (`null`: não sobra trabalho).
 */
export function discardFrom(work: VisitWork, key: StepKey, photoIndex?: number): VisitWork | null {
  if (key === 'photos' && photoIndex !== undefined) {
    return { ...work, photos: work.photos.filter((_, index) => index !== photoIndex) }
  }
  const from = STEP_ORDER.indexOf(key)
  if (from === 0) return null
  const next: VisitWork = { ...work }
  if (from <= STEP_ORDER.indexOf('audit')) next.audit = undefined
  if (from <= STEP_ORDER.indexOf('photos')) next.photos = []
  if (from <= STEP_ORDER.indexOf('order')) next.order = undefined
  next.checkOut = undefined
  return next
}
