import {
  type CheckOutBody,
  type Condition,
  type Outcome,
  type RouteVisit,
  rn03Violations,
} from '@axis/contracts'
import type { Device } from '@/services/device'
import { distanceInMeters } from '@/services/geo'
import { uuidv7 } from '@/services/ids'
import type { Outbox } from './outbox'
import {
  discardFrom,
  emptyWork,
  type StepKey,
  type VisitWork,
  type VisitWorkRepository,
} from './visit-work'

export type AuditEntry = { loanId: string; condition: Condition; justification?: string }

export type CheckInResult =
  /** Gravado no aparelho e na fila de envio. */
  | { kind: 'done'; status: 'on_site' | 'out_of_radius'; distanceMeters: number }
  /** Fora do raio: o Vendedor precisa justificar antes de seguir. */
  | { kind: 'needs_justification'; distanceMeters: number; radiusMeters: number }
  /** RN01: posição de app de localização falsa não vale. */
  | { kind: 'mocked' }

export type CheckOutInput = {
  outcome: Outcome
  justification?: string
  summary?: string
}

export type VisitActions = {
  checkIn(justification?: string): Promise<CheckInResult>
  /** Grava a Auditoria inteira (todos os itens de uma vez). Reaproveita o id de item já criado. */
  saveAudit(entries: AuditEntry[]): Promise<void>
  /** Tira uma Foto e a põe na fila. `false` se o Vendedor cancelou a câmera. */
  addPhoto(auditItemId: string | null): Promise<boolean>
  saveOrder(items: { productId: string; quantity: number }[]): Promise<void>
  /** Regras locais da RN03 e do Desfecho; devolve o que impede o check-out, em texto. */
  checkOutProblems(work: VisitWork | undefined, input: CheckOutInput): string[]
  checkOut(input: CheckOutInput): Promise<void>
  discard(key: StepKey, photoIndex?: number): Promise<void>
}

type Deps = {
  visit: RouteVisit
  radiusMeters: number
  work: VisitWorkRepository
  outbox: Outbox
  device: Device
  now: () => Date
}

/**
 * O que o Vendedor faz numa Visita. Cada ação grava o passo no aparelho (vale na hora, com ou sem
 * rede) e dispara a fila de envio, que leva ao servidor assim que houver rede.
 */
export function createVisitActions({
  visit,
  radiusMeters,
  work,
  outbox,
  device,
  now,
}: Deps): VisitActions {
  const iso = () => now().toISOString()

  async function current(): Promise<VisitWork> {
    return (await work.get(visit.id)) ?? emptyWork(visit.id, iso())
  }

  async function commit(next: VisitWork) {
    await work.save(next)
    void outbox.run()
  }

  function rn03Problems(current: VisitWork | undefined): string[] {
    if (!current?.audit) return []
    return rn03Violations({
      items: current.audit.data.items.map((item) => ({ ...item })) as never,
      photos: current.photos.map((photo) => ({ ...photo.data })) as never,
    })
  }

  return {
    async checkIn(justification) {
      const position = await device.currentPosition()
      if (position.mocked) return { kind: 'mocked' }
      const distanceMeters = distanceInMeters(position, visit.customer)
      const status = distanceMeters <= radiusMeters ? 'on_site' : 'out_of_radius'
      const reason = justification?.trim()
      if (status === 'out_of_radius' && !reason) {
        return { kind: 'needs_justification', distanceMeters, radiusMeters }
      }
      const base = await current()
      await commit({
        ...base,
        checkIn: {
          status: 'pending',
          data: {
            latitude: position.latitude,
            longitude: position.longitude,
            accuracyMeters: position.accuracyMeters,
            ...(status === 'out_of_radius' && reason ? { justification: reason } : {}),
            occurredAt: iso(),
          },
        },
      })
      return { kind: 'done', status, distanceMeters }
    },

    async saveAudit(entries) {
      const base = await current()
      const known = new Map(base.audit?.data.items.map((item) => [item.loanId, item.id]))
      await commit({
        ...base,
        audit: {
          status: 'pending',
          data: {
            items: entries.map((entry) => ({
              id: known.get(entry.loanId) ?? uuidv7(),
              loanId: entry.loanId,
              condition: entry.condition,
              ...(entry.justification?.trim() ? { justification: entry.justification.trim() } : {}),
              occurredAt: iso(),
            })),
          },
        },
      })
    },

    async addPhoto(auditItemId) {
      const photo = await device.takePhoto()
      if (!photo) return false
      const id = uuidv7()
      await work.savePhotoData(id, photo.base64)
      const base = await current()
      await commit({
        ...base,
        photos: [
          ...base.photos,
          { status: 'pending', data: { id, auditItemId, takenAt: photo.takenAt } },
        ],
      })
      return true
    },

    async saveOrder(items) {
      const base = await current()
      await commit({
        ...base,
        order: { status: 'pending', data: { id: base.order?.data.id ?? uuidv7(), items } },
      })
    },

    checkOutProblems(snapshot, input) {
      const problems = rn03Problems(snapshot)
      const needsReason = input.outcome === 'customer_closed' || input.outcome === 'not_performed'
      if (needsReason && !input.justification?.trim())
        problems.push('Informe a justificativa do desfecho')
      if (input.outcome === 'audit_only' && !snapshot?.audit) {
        problems.push('"Apenas auditoria" exige itens auditados')
      }
      if (input.outcome === 'sale_made' && !snapshot?.order) {
        problems.push('"Venda realizada" exige um Pedido')
      }
      return problems
    },

    async checkOut(input) {
      const base = await current()
      const body: CheckOutBody = {
        outcome: input.outcome,
        ...(input.justification?.trim()
          ? { outcomeJustification: input.justification.trim() }
          : {}),
        ...(input.summary?.trim() ? { summary: input.summary.trim() } : {}),
        occurredAt: iso(),
      }
      await commit({ ...base, checkOut: { status: 'pending', data: body } })
    },

    async discard(key, photoIndex) {
      const base = await current()
      const next = discardFrom(base, key, photoIndex)
      if (!next) await work.remove(visit.id)
      else await work.save(next)
      void outbox.syncStatus()
    },
  }
}
