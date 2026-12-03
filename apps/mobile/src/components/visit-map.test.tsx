import { fireEvent, render, screen } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { navigationUrl, VisitMap } from './visit-map'

const customer = { latitude: -16.6869, longitude: -49.2648 }

describe('VisitMap', () => {
  it('mostra o raio, o marcador do Cliente e o círculo, sem marcador de check-in antes dele', async () => {
    await render(<VisitMap customerName="Mercado 1" customer={customer} radiusMeters={100} />)

    expect(screen.getByText('Raio do check-in: 100 m ao redor de Mercado 1.')).toBeOnTheScreen()
    expect(screen.getAllByTestId('Marker', { includeHiddenElements: true })).toHaveLength(1)
    expect(screen.getAllByTestId('Circle', { includeHiddenElements: true })).toHaveLength(1)
  })

  it('acrescenta o marcador do check-in quando ele existe', async () => {
    await render(
      <VisitMap
        customerName="Mercado 1"
        customer={customer}
        radiusMeters={100}
        checkIn={{ latitude: -16.687, longitude: -49.265 }}
      />,
    )

    expect(screen.getAllByTestId('Marker', { includeHiddenElements: true })).toHaveLength(2)
  })

  it('"Navegar" abre a rota do Google Maps até o Cliente', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await render(<VisitMap customerName="Mercado 1" customer={customer} radiusMeters={100} />)

    await fireEvent.press(
      screen.getByRole('link', { name: 'Abrir a rota até Mercado 1 no Google Maps' }),
    )

    expect(open).toHaveBeenCalledWith(navigationUrl(customer))
    open.mockRestore()
  })

  it('o link de navegação usa as coordenadas do Cliente', () => {
    expect(navigationUrl(customer)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=-16.6869,-49.2648',
    )
  })
})
