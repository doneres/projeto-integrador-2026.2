import { createMemoryStore } from '@test/memory-store'
import { routeVisit } from '@test/route-fixtures'
import type { Device, Position } from '@/services/device'
import { createSendQueue } from '@/services/send-queue'
import { createOutbox } from './outbox'
import { createVisitActions } from './visit-actions'
import { createVisitWorkRepository } from './visit-work'

const NOW = new Date('2026-11-10T13:00:00.000Z')
const visit = routeVisit(1, 'pending')
const AT_CUSTOMER: Position = {
  latitude: visit.customer.latitude,
  longitude: visit.customer.longitude,
  accuracyMeters: 6,
  mocked: false,
}

function setup(
  position: Position = AT_CUSTOMER,
  photo: { base64: string; takenAt: string } | null = null,
) {
  const work = createVisitWorkRepository(createMemoryStore(), async () => 'user-1')
  const request = jest.fn().mockResolvedValue({})
  const outbox = createOutbox({
    work,
    api: { request },
    sendQueue: createSendQueue(),
    connectivity: { isOnline: async () => false }, // nada sai: o teste olha só o que ficou gravado
  })
  const device: Device = {
    currentPosition: async () => position,
    takePhoto: async () => photo,
  }
  const actions = createVisitActions({
    visit,
    radiusMeters: 100,
    work,
    outbox,
    device,
    now: () => NOW,
  })
  return { work, actions }
}

describe('createVisitActions', () => {
  it('check-in No Local grava o passo pendente com a leitura do GPS', async () => {
    const { work, actions } = setup()

    const result = await actions.checkIn()

    expect(result).toMatchObject({ kind: 'done', status: 'on_site' })
    expect((await work.get(visit.id))?.checkIn).toEqual({
      status: 'pending',
      data: {
        latitude: AT_CUSTOMER.latitude,
        longitude: AT_CUSTOMER.longitude,
        accuracyMeters: 6,
        occurredAt: NOW.toISOString(),
      },
    })
  })

  it('Fora do Raio pede justificativa e só grava com ela', async () => {
    const far = { ...AT_CUSTOMER, latitude: AT_CUSTOMER.latitude + 0.01 }
    const { work, actions } = setup(far)

    const asked = await actions.checkIn()
    expect(asked).toMatchObject({ kind: 'needs_justification', radiusMeters: 100 })
    expect((asked as { distanceMeters: number }).distanceMeters).toBeGreaterThan(1000)
    expect(await work.get(visit.id)).toBeUndefined()

    const done = await actions.checkIn('  Cliente mudou de endereço  ')
    expect(done).toMatchObject({ kind: 'done', status: 'out_of_radius' })
    expect((await work.get(visit.id))?.checkIn?.data.justification).toBe(
      'Cliente mudou de endereço',
    )
  })

  it('posição simulada é recusada (RN01) e nada é gravado', async () => {
    const { work, actions } = setup({ ...AT_CUSTOMER, mocked: true })
    expect(await actions.checkIn()).toEqual({ kind: 'mocked' })
    expect(await work.get(visit.id)).toBeUndefined()
  })

  it('salvar a auditoria de novo mantém o id do item (a Foto continua apontando para ele)', async () => {
    const { work, actions } = setup()
    await actions.saveAudit([{ loanId: 'loan-1', condition: 'damaged' }])
    const first = (await work.get(visit.id))?.audit?.data.items[0]?.id

    await actions.saveAudit([{ loanId: 'loan-1', condition: 'needs_maintenance' }])
    const item = (await work.get(visit.id))?.audit?.data.items[0]

    expect(item?.id).toBe(first)
    expect(item?.condition).toBe('needs_maintenance')
  })

  it('a Foto fica no aparelho e entra na fila ligada ao item', async () => {
    const taken = { base64: 'AAAA', takenAt: NOW.toISOString() }
    const { work, actions } = setup(AT_CUSTOMER, taken)

    expect(await actions.addPhoto('item-1')).toBe(true)

    const saved = await work.get(visit.id)
    expect(saved?.photos).toHaveLength(1)
    expect(saved?.photos[0]?.data).toMatchObject({
      auditItemId: 'item-1',
      takenAt: NOW.toISOString(),
    })
    expect(await work.photoData(saved?.photos[0]?.data.id as string)).toBe('AAAA')
  })

  it('câmera cancelada não grava nada', async () => {
    const { work, actions } = setup()
    expect(await actions.addPhoto(null)).toBe(false)
    expect(await work.get(visit.id)).toBeUndefined()
  })

  it('o check-out é barrado pela RN03 enquanto item Avariado não tem Foto', async () => {
    const { work, actions } = setup(AT_CUSTOMER, { base64: 'AAAA', takenAt: NOW.toISOString() })
    await actions.saveAudit([{ loanId: 'loan-1', condition: 'damaged' }])
    const audit = (await work.get(visit.id))?.audit?.data.items[0]

    expect(
      actions.checkOutProblems(await work.get(visit.id), { outcome: 'audit_only' })[0],
    ).toMatch(/sem nenhuma Foto/)

    await actions.addPhoto(audit?.id ?? null)
    expect(actions.checkOutProblems(await work.get(visit.id), { outcome: 'audit_only' })).toEqual(
      [],
    )
  })

  it('o Desfecho exige o que o servidor exige', async () => {
    const { work, actions } = setup()
    expect(actions.checkOutProblems(await work.get(visit.id), { outcome: 'sale_made' })).toContain(
      '"Venda realizada" exige um Pedido',
    )
    expect(actions.checkOutProblems(undefined, { outcome: 'customer_closed' })).toContain(
      'Informe a justificativa do desfecho',
    )
    await actions.saveOrder([{ productId: 'p', quantity: 1 }])
    expect(actions.checkOutProblems(await work.get(visit.id), { outcome: 'sale_made' })).toEqual([])
  })

  it('descartar o check-in devolve a Visita a Pendente (sem trabalho guardado)', async () => {
    const { work, actions } = setup()
    await actions.checkIn()
    await actions.discard('checkIn')
    expect(await work.get(visit.id)).toBeUndefined()
  })
})
