import type { RouteVisit, VisitStatus } from '@axis/contracts'
import { CircleCheck, CirclePlay, CircleX, Clock, type LucideIcon } from 'lucide-react-native'
import { Pressable, Text, View } from 'react-native'
import { colors } from '../theme/colors'
import { SyncChip, type SyncState } from './sync-chip'
import { MIN_TOUCH_TARGET } from './touch-target'

export const VISIT_STATUS_LABEL: Record<VisitStatus, string> = {
  pending: 'Pendente',
  in_progress: 'Em andamento',
  completed: 'Concluída',
  not_performed: 'Não realizada',
}

/** O estado nunca é só cor: cada um tem texto e um ícone de forma própria. */
const STATUS_ICON: Record<VisitStatus, { Icon: LucideIcon; color: string }> = {
  pending: { Icon: Clock, color: colors.textMuted },
  in_progress: { Icon: CirclePlay, color: colors.primary },
  completed: { Icon: CircleCheck, color: colors.text },
  not_performed: { Icon: CircleX, color: colors.danger },
}

function formatAddress({
  street,
  number,
  complement,
  district,
  city,
  state,
}: RouteVisit['customer']) {
  const line = complement ? `${street}, ${number} - ${complement}` : `${street}, ${number}`
  return `${line} · ${district} · ${city}/${state}`
}

const SYNC_SPOKEN: Record<SyncState, string> = {
  none: '',
  synced: ', sincronizada',
  pending: ', aguardando envio',
  error: ', erro no envio',
}

type VisitRowProps = {
  visit: RouteVisit
  /** Onde a Visita está em relação ao servidor; some quando não há trabalho feito nela. */
  sync?: SyncState
  /** Com ação, a linha abre a Visita; sem ela, só mostra. */
  onPress?: () => void
}

/**
 * Uma Visita da rota do dia. O item é um único bloco para o leitor de tela (nome, endereço e
 * estado numa fala só).
 */
export function VisitRow({ visit, sync = 'none', onPress }: VisitRowProps) {
  const address = formatAddress(visit.customer)
  const label = VISIT_STATUS_LABEL[visit.status]
  const { Icon, color } = STATUS_ICON[visit.status]
  const spoken = `Visita ${visit.position}: ${visit.customer.tradeName}, ${address}, ${label}${SYNC_SPOKEN[sync]}`

  const content = (
    <>
      <Text className="text-base font-semibold text-text">{visit.customer.tradeName}</Text>
      <Text className="text-sm text-textMuted">{address}</Text>
      <View className="flex-row items-center gap-2">
        <View testID={`visit-status-icon-${visit.status}`}>
          <Icon color={color} size={20} />
        </View>
        <Text className="text-sm font-semibold text-text">{label}</Text>
      </View>
      <SyncChip state={sync} />
    </>
  )

  if (onPress) {
    return (
      <Pressable
        testID="visit-row"
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint="Abre a Visita"
        onPress={onPress}
        style={{ minHeight: MIN_TOUCH_TARGET }}
        className="gap-1 rounded-lg bg-surface px-4 py-3"
      >
        {content}
      </Pressable>
    )
  }

  return (
    <View
      testID="visit-row"
      accessible
      accessibilityRole="text"
      accessibilityLabel={spoken}
      style={{ minHeight: MIN_TOUCH_TARGET }}
      className="gap-1 rounded-lg bg-surface px-4 py-3"
    >
      {content}
    </View>
  )
}
