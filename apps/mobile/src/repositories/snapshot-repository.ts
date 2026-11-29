import { type SyncSnapshot, syncSnapshotSchema } from '@axis/contracts'
import type { ApiClient } from '@/services/api-client'
import type { KeyValueStore } from '@/services/key-value-store'

/** O Render Free dorme em 15 min e leva cerca de um minuto para acordar: a leitura espera até 90 s. */
export const SNAPSHOT_TIMEOUT_MS = 90_000

export type CachedSnapshot = { snapshot: SyncSnapshot; readAt: Date }

export type SnapshotRepository = {
  /** Lê `GET /v1/sync/snapshot`, guarda no aparelho e devolve. Falha de rede propaga. */
  refresh(): Promise<CachedSnapshot>
  /** O último snapshot guardado para o Vendedor logado, ou `null` se nunca leu. */
  cached(): Promise<CachedSnapshot | null>
}

/**
 * Snapshot do Vendedor (#27): rota de hoje e de amanhã, Clientes, Comodatos, Produtos e raio. É o
 * que deixa o app trabalhar sem rede: a cada leitura bem-sucedida ele fica guardado, por Vendedor.
 */
export function createSnapshotRepository(
  api: Pick<ApiClient, 'request'>,
  store: KeyValueStore,
  currentUserId: () => Promise<string | null>,
  now: () => Date,
): SnapshotRepository {
  const memory = new Map<string, CachedSnapshot>()
  const keyOf = (userId: string) => `snapshot-${userId}`

  return {
    async refresh() {
      const userId = await currentUserId()
      const response = await api.request('/v1/sync/snapshot', { timeoutMs: SNAPSHOT_TIMEOUT_MS })
      const snapshot = syncSnapshotSchema.parse(response)
      const cached = { snapshot, readAt: now() }
      if (userId) {
        memory.set(userId, cached)
        await store.set(
          keyOf(userId),
          JSON.stringify({ snapshot, readAt: cached.readAt.toISOString() }),
        )
      }
      return cached
    },

    async cached() {
      const userId = await currentUserId()
      if (!userId) return null
      const inMemory = memory.get(userId)
      if (inMemory) return inMemory
      const raw = await store.get(keyOf(userId))
      if (!raw) return null
      try {
        const stored = JSON.parse(raw) as { snapshot: unknown; readAt: string }
        const cached = {
          snapshot: syncSnapshotSchema.parse(stored.snapshot),
          readAt: new Date(stored.readAt),
        }
        memory.set(userId, cached)
        return cached
      } catch {
        // Arquivo antigo ou corrompido: como se nunca tivesse lido.
        return null
      }
    },
  }
}
