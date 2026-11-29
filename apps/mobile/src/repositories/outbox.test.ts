import { createMemoryStore } from '@test/memory-store'
import { ApiRequestError, NetworkError } from '@/services/api-client'
import { createSendQueue } from '@/services/send-queue'
import { createOutbox } from './outbox'
import { createVisitWorkRepository, emptyWork, syncStateOf, type VisitWork } from './visit-work'

const USER = 'user-1'
const T0 = '2026-11-10T13:00:00.000Z'

function setup({ online = true } = {}) {
  const store = createMemoryStore()
  const work = createVisitWorkRepository(store, async () => USER)
  const sendQueue = createSendQueue()
  const request = jest.fn().mockResolvedValue({})
  let isOnline = online
  const outbox = createOutbox({
    work,
    api: { request },
    sendQueue,
    connectivity: { isOnline: async () => isOnline },
  })
  return {
    work,
    sendQueue,
    request,
    outbox,
    setOnline: (value: boolean) => {
      isOnline = value
    },
  }
}

const checkIn = { latitude: -16.68, longitude: -49.25, accuracyMeters: 5, occurredAt: T0 }

function fullVisit(visitId: string, startedAt = T0): VisitWork {
  return {
    ...emptyWork(visitId, startedAt),
    checkIn: { data: checkIn, status: 'pending' },
    audit: {
      data: {
        items: [{ id: 'item-1', loanId: 'loan-1', condition: 'damaged', occurredAt: T0 }],
      },
      status: 'pending',
    },
    photos: [{ data: { id: 'photo-1', auditItemId: 'item-1', takenAt: T0 }, status: 'pending' }],
    order: {
      data: { id: 'order-1', items: [{ productId: 'prod-1', quantity: 2 }] },
      status: 'pending',
    },
    checkOut: { data: { outcome: 'sale_made', occurredAt: T0 }, status: 'pending' },
  }
}

describe('createOutbox', () => {
  it('envia os passos da Visita na ordem do servidor e fecha a fila', async () => {
    const { work, request, outbox, sendQueue } = setup()
    await work.savePhotoData('photo-1', 'BASE64')
    await work.save(fullVisit('visit-1'))

    await outbox.run()

    expect(request.mock.calls.map(([path, options]) => `${options.method} ${path}`)).toEqual([
      'POST /v1/visits/visit-1/check-in',
      'PUT /v1/visits/visit-1/audit',
      'POST /v1/visits/visit-1/photos',
      'POST /v1/orders',
      'POST /v1/visits/visit-1/check-out',
    ])
    expect(request.mock.calls[2]?.[1].body).toMatchObject({
      id: 'photo-1',
      auditItemId: 'item-1',
      dataBase64: 'BASE64',
      contentType: 'image/jpeg',
    })
    expect(request.mock.calls[3]?.[1].body).toMatchObject({ id: 'order-1', visitId: 'visit-1' })
    expect(syncStateOf(await work.get('visit-1'))).toBe('synced')
    expect(sendQueue.status()).toBe('idle')
  })

  it('sem rede não envia nada e a fila fica pendente', async () => {
    const { work, request, outbox, sendQueue } = setup({ online: false })
    await work.save({ ...emptyWork('visit-1', T0), checkIn: { data: checkIn, status: 'pending' } })

    await outbox.run()

    expect(request).not.toHaveBeenCalled()
    expect(sendQueue.status()).toBe('pending')
  })

  it('falha de rede no meio mantém o passo pendente e a próxima rodada continua dele', async () => {
    const { work, request, outbox } = setup()
    await work.savePhotoData('photo-1', 'BASE64')
    await work.save(fullVisit('visit-1'))
    request.mockResolvedValueOnce({}).mockRejectedValueOnce(new NetworkError())

    await outbox.run()
    const after = await work.get('visit-1')
    expect(after?.checkIn?.status).toBe('sent')
    expect(after?.audit?.status).toBe('pending')

    request.mockResolvedValue({})
    await outbox.run()
    expect(syncStateOf(await work.get('visit-1'))).toBe('synced')
    // O check-in não foi reenviado.
    expect(request.mock.calls.filter(([path]) => String(path).endsWith('/check-in'))).toHaveLength(
      1,
    )
  })

  it('o servidor recusa o Pedido: vira erro, trava o check-out dessa Visita e as outras seguem', async () => {
    const { work, request, outbox, sendQueue } = setup()
    await work.savePhotoData('photo-1', 'BASE64')
    await work.save(fullVisit('visit-1', '2026-11-10T13:00:00.000Z'))
    await work.save({
      ...emptyWork('visit-2', '2026-11-10T14:00:00.000Z'),
      checkIn: { data: checkIn, status: 'pending' },
    })
    request.mockImplementation(async (path: string) => {
      if (path === '/v1/orders') {
        throw new ApiRequestError(409, 'CLIENTE_NAO_ATIVO', 'O Cliente não está ativo')
      }
      return {}
    })

    await outbox.run()

    const blocked = await work.get('visit-1')
    expect(blocked?.order).toMatchObject({ status: 'error', error: 'O Cliente não está ativo' })
    expect(blocked?.checkOut?.status).toBe('pending')
    expect(request.mock.calls.some(([path]) => String(path).endsWith('/visit-1/check-out'))).toBe(
      false,
    )
    expect((await work.get('visit-2'))?.checkIn?.status).toBe('sent')
    expect(syncStateOf(blocked)).toBe('error')
    expect(sendQueue.status()).toBe('error')
  })

  it('retryErrors devolve os recusados a pendente', async () => {
    const { work, request, outbox } = setup()
    await work.save({
      ...emptyWork('visit-1', T0),
      checkIn: { data: checkIn, status: 'error', error: 'recusado' },
    })

    await outbox.retryErrors()
    expect((await work.get('visit-1'))?.checkIn).toMatchObject({ status: 'pending' })

    await outbox.run()
    expect(request).toHaveBeenCalledTimes(1)
  })

  it('erro 5xx e 401 não são recusa: o passo continua pendente', async () => {
    const { work, request, outbox } = setup()
    await work.save({ ...emptyWork('visit-1', T0), checkIn: { data: checkIn, status: 'pending' } })
    request.mockRejectedValueOnce(new ApiRequestError(503, undefined, 'indisponível'))
    await outbox.run()
    request.mockRejectedValueOnce(new ApiRequestError(401, undefined, 'sessão'))
    await outbox.run()
    expect((await work.get('visit-1'))?.checkIn?.status).toBe('pending')
  })

  it('o que o Vendedor altera durante o envio não é perdido', async () => {
    const { work, request, outbox } = setup()
    await work.save({ ...emptyWork('visit-1', T0), checkIn: { data: checkIn, status: 'pending' } })
    request.mockImplementationOnce(async () => {
      const current = (await work.get('visit-1')) as VisitWork
      await work.save({
        ...current,
        audit: {
          data: { items: [{ id: 'i', loanId: 'l', condition: 'intact', occurredAt: T0 }] },
          status: 'pending',
        },
      })
      return {}
    })

    await outbox.run()

    const saved = await work.get('visit-1')
    expect(saved?.checkIn?.status).toBe('sent')
    expect(saved?.audit?.status).toBe('sent')
  })

  it('rodadas simultâneas viram uma só', async () => {
    const { work, request, outbox } = setup()
    await work.save({ ...emptyWork('visit-1', T0), checkIn: { data: checkIn, status: 'pending' } })

    await Promise.all([outbox.run(), outbox.run()])

    expect(request).toHaveBeenCalledTimes(1)
  })

  it('cada Vendedor tem o seu trabalho: trocar de conta não mistura', async () => {
    const store = createMemoryStore()
    let user = 'a'
    const repo = createVisitWorkRepository(store, async () => user)
    await repo.save(emptyWork('visit-1', T0))
    user = 'b'
    expect(await repo.all()).toEqual([])
    user = 'a'
    expect(await repo.all()).toHaveLength(1)
  })
})
