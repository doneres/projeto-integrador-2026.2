import type { SnapshotLoan, SyncSnapshot } from '@axis/contracts'
import { createFakeAppData, sellerSession } from '@test/fake-app-data'
import { snapshotWith } from '@test/prospect-fixtures'
import { routeWith } from '@test/route-fixtures'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { SessionProvider } from '@/hooks/session'
import type { Device, Position } from '@/services/device'
import { VisitScreen } from './visit-screen'

const STAMP = '2026-11-06T11:00:00.000Z'
const route = routeWith(['pending'])
const visit = route.visits[0]
if (!visit) throw new Error('fixture')

const loan: SnapshotLoan = {
  id: '0198f2a0-7c1e-7000-8000-000000000a01',
  materialId: '0198f2a0-7c1e-7000-8000-000000000b01',
  customerId: visit.customerId,
  serialNumber: 'PAT-100',
  installedAt: '2026-01-01',
  endedAt: null,
  createdAt: STAMP,
  updatedAt: STAMP,
  material: {
    id: '0198f2a0-7c1e-7000-8000-000000000b01',
    name: 'Geladeira Vertical',
    category: 'Refrigeração',
    active: true,
    createdAt: STAMP,
    updatedAt: STAMP,
  },
}
const snapshot: SyncSnapshot = { ...snapshotWith([]), routes: [route], loans: [loan] }
const atCustomer: Position = {
  latitude: visit.customer.latitude,
  longitude: visit.customer.longitude,
  accuracyMeters: 5,
  mocked: false,
}

async function renderVisit(position: Position = atCustomer) {
  const base = createFakeAppData()
  await base.sessions.save(sellerSession())
  const device: Device = {
    currentPosition: async () => position,
    takePhoto: async () => ({ base64: 'AAAA', takenAt: STAMP }),
  }
  const data = {
    ...base,
    device,
    snapshots: {
      refresh: async () => ({ snapshot, readAt: new Date(STAMP) }),
      cached: async () => ({ snapshot, readAt: new Date(STAMP) }),
    },
  }
  await render(
    <SessionProvider data={data}>
      <VisitScreen visitId={visit.id} />
    </SessionProvider>,
  )
  await waitFor(() => expect(screen.getByRole('header', { name: 'Mercado 1' })).toBeOnTheScreen())
  return data
}

describe('VisitScreen', () => {
  it('mostra o mapa com o raio do check-in do snapshot', async () => {
    await renderVisit()
    expect(screen.getByRole('header', { name: 'Localização' })).toBeOnTheScreen()
    expect(screen.getByText(/Raio do check-in: 100 m/)).toBeOnTheScreen()
  })

  it('o marcador do check-in aparece na hora, sem esperar a releitura da rota', async () => {
    await renderVisit()
    expect(screen.getAllByTestId('Marker', { includeHiddenElements: true })).toHaveLength(1)

    await fireEvent.press(screen.getByRole('button', { name: 'Fazer check-in na Visita' }))

    await waitFor(() => expect(screen.getByText(/No local/)).toBeOnTheScreen())
    expect(screen.getAllByTestId('Marker', { includeHiddenElements: true })).toHaveLength(2)
  })

  it('Visita pendente mostra só o check-in', async () => {
    await renderVisit()
    expect(screen.getByRole('button', { name: 'Fazer check-in na Visita' })).toBeOnTheScreen()
    expect(screen.queryByText('Auditoria de PDV')).not.toBeOnTheScreen()
  })

  it('check-in No Local libera auditoria, pedido e check-out, e fica aguardando envio', async () => {
    await renderVisit()

    await fireEvent.press(screen.getByRole('button', { name: 'Fazer check-in na Visita' }))

    await waitFor(() => expect(screen.getByText(/No local/)).toBeOnTheScreen())
    expect(screen.getByRole('header', { name: 'Auditoria de PDV' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Pedido de reposição' })).toBeOnTheScreen()
    expect(screen.getByRole('header', { name: 'Check-out' })).toBeOnTheScreen()
    expect(screen.getByText('Check-in: Aguardando envio')).toBeOnTheScreen()
  })

  it('posição simulada é recusada com a explicação', async () => {
    await renderVisit({ ...atCustomer, mocked: true })

    await fireEvent.press(screen.getByRole('button', { name: 'Fazer check-in na Visita' }))

    await waitFor(() => expect(screen.getByText(/localização falsa/)).toBeOnTheScreen())
    expect(screen.queryByRole('header', { name: 'Auditoria de PDV' })).not.toBeOnTheScreen()
  })

  it('Fora do Raio exige justificativa antes de registrar', async () => {
    await renderVisit({ ...atCustomer, latitude: atCustomer.latitude + 0.01 })

    await fireEvent.press(screen.getByRole('button', { name: 'Fazer check-in na Visita' }))
    await waitFor(() => expect(screen.getByText(/fora do raio de 100 m/)).toBeOnTheScreen())
    expect(screen.getByRole('button', { name: 'Registrar check-in fora do raio' })).toBeDisabled()

    await fireEvent.changeText(
      screen.getByLabelText('Justificativa do check-in fora do raio'),
      'Cliente mudou de endereço',
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar check-in fora do raio' }))

    await waitFor(() => expect(screen.getByText(/Fora do raio$/)).toBeOnTheScreen())
  })

  it('item Avariado só libera a Foto depois de salvar a auditoria, e o check-out cobra a RN03', async () => {
    await renderVisit()
    await fireEvent.press(screen.getByRole('button', { name: 'Fazer check-in na Visita' }))
    await waitFor(() => expect(screen.getByText(/No local/)).toBeOnTheScreen())

    await fireEvent.press(screen.getByRole('radio', { name: 'Avariado' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar a auditoria de PDV' }))
    await waitFor(() =>
      expect(
        screen.getByRole('button', {
          name: 'Tirar foto de Geladeira Vertical, patrimônio PAT-100',
        }),
      ).toBeOnTheScreen(),
    )

    await fireEvent.press(screen.getByRole('radio', { name: 'Apenas auditoria' }))
    await fireEvent.press(
      screen.getByRole('button', { name: 'Finalizar a Visita com o check-out' }),
    )
    await waitFor(() => expect(screen.getByText(/sem nenhuma Foto/)).toBeOnTheScreen())

    await fireEvent.press(
      screen.getByRole('button', { name: 'Tirar foto de Geladeira Vertical, patrimônio PAT-100' }),
    )
    await waitFor(() => expect(screen.getByText('Fotos do item: 1')).toBeOnTheScreen())
    await fireEvent.press(
      screen.getByRole('button', { name: 'Finalizar a Visita com o check-out' }),
    )

    await waitFor(() => expect(screen.getByText('Visita 1: Concluída')).toBeOnTheScreen())
  })
})
