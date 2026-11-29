import { type ApiClient, ApiRequestError } from '@/services/api-client'
import type { Connectivity } from '@/services/connectivity'
import type { SendQueueControl, SendQueueStatus } from '@/services/send-queue'
import {
  type Step,
  type StepKey,
  stepsOf,
  type VisitWork,
  type VisitWorkRepository,
} from './visit-work'

/** Prazo de cada envio; a Foto é a maior carga e a API pode estar acordando. */
const SEND_TIMEOUT_MS = 60_000

export type Outbox = {
  /**
   * Envia o que está pendente, na ordem: Visitas da mais antiga para a mais nova e, em cada uma,
   * check-in, auditoria, Fotos, Pedido e check-out. Rodadas simultâneas se juntam numa só. Sem
   * rede, ou com a API fora do ar, os passos continuam pendentes e a próxima rodada tenta de novo.
   */
  run(): Promise<void>
  /** Passa a `pending` os passos que o servidor recusou, para a próxima rodada tentar de novo. */
  retryErrors(): Promise<void>
  /** Recalcula o estado da fila (`idle`, `pending` ou `error`) a partir do que está guardado. */
  syncStatus(): Promise<void>
}

type Deps = {
  work: VisitWorkRepository
  api: Pick<ApiClient, 'request'>
  sendQueue: SendQueueControl
  connectivity: Connectivity
}

/** Recusa definitiva do servidor (regra de negócio): não adianta reenviar o mesmo passo. */
function isRejection(error: unknown): error is ApiRequestError {
  if (!(error instanceof ApiRequestError)) return false
  if (error.status === 401 || error.status === 408 || error.status === 429) return false
  return error.status >= 400 && error.status < 500
}

/**
 * Estado da fila. Os passos que esperam atrás de um passo recusado não contam como pendentes: não
 * vão ser enviados enquanto o Vendedor não resolver o erro.
 */
function statusOf(works: VisitWork[]): SendQueueStatus {
  let hasError = false
  for (const work of works) {
    for (const { step } of stepsOf(work)) {
      if (step.status === 'error') {
        hasError = true
        break
      }
      if (step.status === 'pending') return 'pending'
    }
  }
  return hasError ? 'error' : 'idle'
}

export function createOutbox({ work, api, sendQueue, connectivity }: Deps): Outbox {
  let running: Promise<void> | null = null

  async function syncStatus() {
    sendQueue.setStatus(statusOf(await work.all()))
  }

  async function send(visit: VisitWork, key: StepKey, step: Step<unknown>) {
    const id = visit.visitId
    const options = { timeoutMs: SEND_TIMEOUT_MS }
    switch (key) {
      case 'checkIn':
        return api.request(`/v1/visits/${id}/check-in`, {
          ...options,
          method: 'POST',
          body: step.data,
        })
      case 'audit':
        return api.request(`/v1/visits/${id}/audit`, { ...options, method: 'PUT', body: step.data })
      case 'photos': {
        const photo = step.data as VisitWork['photos'][number]['data']
        const dataBase64 = await work.photoData(photo.id)
        if (!dataBase64)
          throw new ApiRequestError(422, 'FOTO_INVALIDA', 'A Foto não está mais no aparelho')
        return api.request(`/v1/visits/${id}/photos`, {
          ...options,
          method: 'POST',
          body: { ...photo, contentType: 'image/jpeg', dataBase64 },
        })
      }
      case 'order':
        return api.request('/v1/orders', {
          ...options,
          method: 'POST',
          body: { ...(step.data as object), visitId: id },
        })
      case 'checkOut':
        return api.request(`/v1/visits/${id}/check-out`, {
          ...options,
          method: 'POST',
          body: step.data,
        })
    }
  }

  /**
   * Marca o resultado de um passo no trabalho MAIS RECENTE (o Vendedor pode ter mexido nele durante
   * o envio). Se o dado do passo mudou enquanto era enviado, ele continua pendente com o dado novo.
   */
  async function mark(
    visitId: string,
    key: StepKey,
    sent: Step<unknown>,
    outcome: { status: 'sent' } | { status: 'error'; error: string },
  ) {
    const latest = await work.get(visitId)
    if (!latest) return
    const found = stepsOf(latest).find(
      ({ key: candidate, step }) =>
        candidate === key && JSON.stringify(step.data) === JSON.stringify(sent.data),
    )
    if (!found) return
    const next = { ...found.step, ...outcome } as Step<unknown>
    if (outcome.status === 'sent') delete next.error
    Object.assign(found.step, next)
    await work.save({ ...latest })
  }

  /** Devolve `false` quando a rodada deve parar (sem rede, API fora do ar, sessão vencida). */
  async function drain(visitId: string): Promise<boolean> {
    for (let guard = 0; guard < 200; guard += 1) {
      const visit = await work.get(visitId)
      if (!visit) return true
      const next = stepsOf(visit).find(({ step }) => step.status !== 'sent')
      if (!next) return true
      // Um passo recusado trava os seguintes da mesma Visita; as outras Visitas seguem.
      if (next.step.status === 'error') return true
      const sentStep = { ...next.step }
      try {
        await send(visit, next.key, next.step)
      } catch (error) {
        if (!isRejection(error)) return false
        await mark(visitId, next.key, sentStep, { status: 'error', error: error.message })
        continue
      }
      await mark(visitId, next.key, sentStep, { status: 'sent' })
    }
    return true
  }

  async function runOnce() {
    if (!(await connectivity.isOnline())) return
    for (const summary of await work.all()) {
      if (!(await drain(summary.visitId))) return
    }
  }

  return {
    run() {
      running ??= runOnce()
        .catch(() => undefined)
        .finally(async () => {
          running = null
          await syncStatus()
        })
      return running
    },
    async retryErrors() {
      for (const visit of await work.all()) {
        let changed = false
        for (const { step } of stepsOf(visit)) {
          if (step.status === 'error') {
            step.status = 'pending'
            delete step.error
            changed = true
          }
        }
        if (changed) await work.save(visit)
      }
      await syncStatus()
    },
    syncStatus,
  }
}
