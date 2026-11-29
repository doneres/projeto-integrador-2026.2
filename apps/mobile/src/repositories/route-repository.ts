import type { RouteDetail } from '@axis/contracts'
import { NetworkError, RequestTimeoutError } from '@/services/api-client'
import type { SnapshotRepository } from './snapshot-repository'

export type RouteRepository = {
  /** A rota de hoje do Vendedor com Visitas e Clientes, ou `null` se o Coordenador não montou uma. */
  today(): Promise<RouteDetail | null>
  /**
   * Quando a rota devolvida por último foi lida do servidor. Com o app offline a rota vem do
   * snapshot guardado, e esta é a hora dele, não a de agora.
   */
  readAt?(): Date | null
}

/** Data de calendário de hoje no fuso de São Paulo (UTC-3, sem horário de verão desde 2019). */
export function todayInSaoPaulo(now: Date): string {
  return new Date(now.getTime() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/**
 * Rota do dia lida do snapshot. Sem rede (ou com a API fora do prazo), usa o último snapshot
 * guardado, para o Vendedor seguir trabalhando; sem snapshot guardado, a falha aparece.
 */
export function createRouteRepository(
  snapshots: Pick<SnapshotRepository, 'refresh' | 'cached'>,
  now: () => Date = () => new Date(),
): RouteRepository {
  let lastReadAt: Date | null = null
  return {
    async today() {
      let result: Awaited<ReturnType<SnapshotRepository['refresh']>> | null
      try {
        result = await snapshots.refresh()
      } catch (error) {
        if (!(error instanceof NetworkError || error instanceof RequestTimeoutError)) throw error
        result = await snapshots.cached()
        if (!result) throw error
      }
      lastReadAt = result.readAt
      const today = todayInSaoPaulo(now())
      return result.snapshot.routes.find((route) => route.date === today) ?? null
    },
    readAt: () => lastReadAt,
  }
}
