import { type ApiClient, createApiClient } from '@/services/api-client'
import { type ApiUrlSettings, createApiUrlSettings } from '@/services/api-url'
import { type Connectivity, deviceConnectivity } from '@/services/connectivity'
import type { Device } from '@/services/device'
import { getEnv } from '@/services/env'
import { createFileStore } from '@/services/file-store'
import { type KeyValueStore, secureStore } from '@/services/key-value-store'
import { createSendQueue, type SendQueueControl } from '@/services/send-queue'
import { type AuthRepository, createAuthRepository } from './auth-repository'
import { createOutbox, type Outbox } from './outbox'
import { createProspectRepository, type ProspectRepository } from './prospect-repository'
import { createRouteRepository, type RouteRepository } from './route-repository'
import { createScoreRepository, type ScoreRepository } from './score-repository'
import { createSessionRepository, type SessionRepository } from './session-repository'
import { createSnapshotRepository, type SnapshotRepository } from './snapshot-repository'
import { createVisitWorkRepository, type VisitWorkRepository } from './visit-work'

/**
 * GPS e câmera só são carregados quando usados: os módulos nativos não existem nos testes e não
 * precisam ser inicializados para quem só lê a rota.
 */
const lazyDevice: Device = {
  currentPosition: () => require('@/services/device').device.currentPosition(),
  takePhoto: () => require('@/services/device').device.takePhoto(),
}

export type UnauthorizedListener = (token: string | null) => void

/** Quem quer saber de um 401 se inscreve; o cliente HTTP publica. */
export function createUnauthorizedBus() {
  const listeners = new Set<UnauthorizedListener>()
  return {
    subscribe(listener: UnauthorizedListener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    emit(token: string | null) {
      for (const listener of [...listeners]) listener(token)
    },
  }
}

/** Tudo que as telas precisam do mundo de fora: API, sessão guardada e URL da API. */
export type AppData = {
  api: ApiClient
  auth: AuthRepository
  routes: RouteRepository
  prospects: ProspectRepository
  /** Realizado e Score do mês do Vendedor, lidos do servidor (RF25). */
  scores: ScoreRepository
  sessions: SessionRepository
  apiUrl: ApiUrlSettings
  /** Rede do aparelho: decide se voltar ao app já vale uma nova leitura. */
  connectivity: Connectivity
  /** Estado da fila de envio: quando ela esvazia com sucesso, o Score é relido. */
  sendQueue: SendQueueControl
  /** Snapshot guardado no aparelho: Comodatos, Produtos e raio para trabalhar sem rede. */
  snapshots: SnapshotRepository
  /** O que o Vendedor fez em cada Visita e ainda está (ou esteve) na fila de envio. */
  work: VisitWorkRepository
  /** Processador da fila: envia os passos pendentes em ordem. */
  outbox: Outbox
  /** GPS e câmera do aparelho. */
  device: Device
  /** Relógio do app, para carimbar a hora da última leitura bem-sucedida. */
  now(): Date
  /**
   * Avisa quando a API recusa o token (401), com o token recusado. Devolve a função que cancela o
   * aviso.
   */
  onUnauthorized(listener: UnauthorizedListener): () => void
}

type Deps = {
  store: KeyValueStore
  /** Dados grandes (snapshot, Visitas, Fotos). Padrão: o mesmo `store`. */
  bulkStore?: KeyValueStore
  fetch?: typeof fetch
  envApiUrl: () => string
  connectivity?: Connectivity
  sendQueue?: SendQueueControl
  device?: Device
  now?: () => Date
}

export function createAppData({
  store,
  bulkStore = store,
  fetch,
  envApiUrl,
  connectivity = deviceConnectivity,
  sendQueue = createSendQueue(),
  device = lazyDevice,
  now = () => new Date(),
}: Deps): AppData {
  const sessions = createSessionRepository(store)
  const apiUrl = createApiUrlSettings(store, envApiUrl)
  const unauthorized = createUnauthorizedBus()
  const api = createApiClient({
    fetch,
    getBaseUrl: () => apiUrl.resolve(),
    getToken: async () => (await sessions.load())?.token ?? null,
    onUnauthorized: unauthorized.emit,
  })
  const currentUserId = async () => (await sessions.load())?.user.id ?? null
  const snapshots = createSnapshotRepository(api, bulkStore, currentUserId, now)
  const work = createVisitWorkRepository(bulkStore, currentUserId)
  const outbox = createOutbox({ work, api, sendQueue, connectivity })
  // Qualquer mudança no trabalho (novo passo, passo enviado ou recusado) atualiza o estado da fila.
  work.subscribe(() => void outbox.syncStatus())
  return {
    api,
    auth: createAuthRepository(api),
    routes: createRouteRepository(snapshots, now),
    snapshots,
    work,
    outbox,
    device,
    prospects: createProspectRepository(api),
    scores: createScoreRepository(api, now),
    sessions,
    apiUrl,
    connectivity,
    sendQueue,
    now,
    onUnauthorized: unauthorized.subscribe,
  }
}

let shared: AppData | undefined

/** Instância do app: armazenamento seguro do aparelho e URL do ambiente do build. */
export function getAppData(): AppData {
  shared ??= createAppData({
    store: secureStore,
    bulkStore: createFileStore(),
    envApiUrl: () => getEnv().apiUrl,
  })
  return shared
}
