import { CircleAlert, CircleCheck, Clock } from 'lucide-react-native'
import { Text, View } from 'react-native'
import { colors } from '../theme/colors'

/** Onde a Visita está em relação ao servidor (`none`: nada feito nela, o chip some). */
export type SyncState = 'none' | 'synced' | 'pending' | 'error'

const LABEL: Record<Exclude<SyncState, 'none'>, string> = {
  synced: 'Sincronizada',
  pending: 'Aguardando envio',
  error: 'Erro no envio',
}

/** Onde a Visita está em relação ao servidor. Texto e ícone: nunca só cor. */
export function SyncChip({ state }: { state: SyncState }) {
  if (state === 'none') return null
  const Icon = state === 'synced' ? CircleCheck : state === 'pending' ? Clock : CircleAlert
  const color = state === 'error' ? colors.danger : colors.textMuted
  return (
    <View testID={`sync-chip-${state}`} className="flex-row items-center gap-2">
      <Icon color={color} size={18} />
      <Text
        className={`text-sm font-semibold ${state === 'error' ? 'text-danger' : 'text-textMuted'}`}
      >
        {LABEL[state]}
      </Text>
    </View>
  )
}
