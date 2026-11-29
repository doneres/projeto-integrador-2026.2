import { Platform, StatusBar, View } from 'react-native'

/**
 * Espaço da barra de status do Android no topo das telas rolantes: o app desenha por baixo dela
 * (edge-to-edge), e sem isto o primeiro botão ou título fica sob os ícones do sistema.
 */
export function StatusBarSpacer() {
  const height = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0
  return <View testID="status-bar-spacer" style={{ height }} />
}
