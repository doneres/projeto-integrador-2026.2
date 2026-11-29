import { prospect, snapshotWith } from '@test/prospect-fixtures'
import { routeWith } from '@test/route-fixtures'
import { NetworkError, RequestTimeoutError } from '@/services/api-client'
import { createRouteRepository, todayInSaoPaulo } from './route-repository'
import type { CachedSnapshot } from './snapshot-repository'

const NOW = new Date('2026-11-10T15:00:00Z') // 12h em Brasília
const READ_AT = new Date('2026-11-10T14:00:00Z')

function cachedWith(date: string, statuses: Parameters<typeof routeWith>[0] = ['pending']) {
  const route = { ...routeWith(statuses), date }
  return {
    route,
    cached: {
      snapshot: { ...snapshotWith([prospect(1, 'pending_approval')]), routes: [route] },
      readAt: READ_AT,
    } as CachedSnapshot,
  }
}

describe('todayInSaoPaulo', () => {
  it('usa o dia de Brasília: 23h30 locais ainda é o mesmo dia, embora em UTC já seja o seguinte', () => {
    expect(todayInSaoPaulo(new Date('2026-11-11T02:30:00Z'))).toBe('2026-11-10')
    expect(todayInSaoPaulo(new Date('2026-11-10T03:00:00Z'))).toBe('2026-11-10')
    expect(todayInSaoPaulo(new Date('2026-11-10T02:59:00Z'))).toBe('2026-11-09')
  })
})

describe('createRouteRepository', () => {
  it('devolve a rota de hoje do snapshot e a hora em que foi lida', async () => {
    const { route, cached } = cachedWith('2026-11-10')
    const repository = createRouteRepository(
      { refresh: async () => cached, cached: async () => null },
      () => NOW,
    )

    await expect(repository.today()).resolves.toEqual(route)
    expect(repository.readAt?.()).toEqual(READ_AT)
  })

  it('sem rota para hoje no snapshot devolve null: dia sem rota não é erro', async () => {
    const { cached } = cachedWith('2026-11-11')
    const repository = createRouteRepository(
      { refresh: async () => cached, cached: async () => null },
      () => NOW,
    )
    await expect(repository.today()).resolves.toBeNull()
  })

  it.each([new NetworkError(), new RequestTimeoutError()])(
    'sem rede (%s) usa o último snapshot guardado e a hora dele',
    async (error) => {
      const { route, cached } = cachedWith('2026-11-10')
      const repository = createRouteRepository(
        { refresh: jest.fn().mockRejectedValue(error), cached: async () => cached },
        () => NOW,
      )
      await expect(repository.today()).resolves.toEqual(route)
      expect(repository.readAt?.()).toEqual(READ_AT)
    },
  )

  it('sem rede e sem snapshot guardado a falha aparece', async () => {
    const error = new NetworkError()
    const repository = createRouteRepository({
      refresh: jest.fn().mockRejectedValue(error),
      cached: async () => null,
    })
    await expect(repository.today()).rejects.toBe(error)
  })

  it('outros erros (401, 500) não caem no cache', async () => {
    const error = new Error('boom')
    const { cached } = cachedWith('2026-11-10')
    const repository = createRouteRepository({
      refresh: jest.fn().mockRejectedValue(error),
      cached: async () => cached,
    })
    await expect(repository.today()).rejects.toBe(error)
  })
})
