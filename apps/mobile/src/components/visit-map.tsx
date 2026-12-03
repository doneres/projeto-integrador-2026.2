import { Linking, Text, View } from 'react-native'
import MapView, { Circle, Marker } from 'react-native-maps'
import { colors } from '@/theme/colors'
import { Button } from './button'
import { Section } from './section'

type Point = { latitude: number; longitude: number }

type Props = {
  customerName: string
  customer: Point
  radiusMeters: number
  /** Onde o Vendedor fez o check-in, se já fez. */
  checkIn?: Point | null
}

const METERS_PER_DEGREE = 111_320
/** O círculo do raio ocupa cerca de um terço da prévia; nunca menos que ~450 m de lado. */
const MIN_SPAN_DEGREES = 0.004

/** Link do Google Maps (app ou navegador) com a rota até o Cliente. Não usa chave de API. */
export function navigationUrl({ latitude, longitude }: Point): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
}

function spanDegrees(radiusMeters: number): number {
  return Math.max((radiusMeters * 6) / METERS_PER_DEGREE, MIN_SPAN_DEGREES)
}

/**
 * Prévia do mapa na Visita: marcador do Cliente, círculo do raio do check-in e, depois do
 * check-in, onde ele foi feito. É só conferência visual — o check-in não depende dela (RN01 é
 * calculada pelo GPS), então se o mapa não carregar o resto da tela segue funcionando.
 */
export function VisitMap({ customerName, customer, radiusMeters, checkIn }: Props) {
  const span = spanDegrees(radiusMeters)

  return (
    <Section title="Localização">
      <Text className="text-base text-textMuted">
        {`Raio do check-in: ${radiusMeters} m ao redor de ${customerName}.`}
      </Text>
      {/* Decorativo para leitor de tela: o texto acima e o botão abaixo dão a mesma informação. */}
      <View
        className="h-56 overflow-hidden rounded-lg bg-surface"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <MapView
          style={{ flex: 1 }}
          initialRegion={{ ...customer, latitudeDelta: span, longitudeDelta: span }}
          liteMode
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          toolbarEnabled={false}
        >
          <Marker coordinate={customer} title={customerName} />
          <Circle
            center={customer}
            radius={radiusMeters}
            strokeColor={colors.primary}
            strokeWidth={2}
            fillColor="rgba(29, 78, 216, 0.15)"
          />
          {checkIn ? <Marker coordinate={checkIn} title="Seu check-in" pinColor="blue" /> : null}
        </MapView>
      </View>
      <Button
        title="Navegar até o Cliente"
        variant="secondary"
        accessibilityLabel={`Abrir a rota até ${customerName} no Google Maps`}
        accessibilityRole="link"
        onPress={() => void Linking.openURL(navigationUrl(customer)).catch(() => undefined)}
      />
    </Section>
  )
}
