import type { ReactNode } from 'react'
import { Text, View } from 'react-native'

/** Bloco da tela da Visita, com título que o leitor de tela reconhece como cabeçalho. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3 rounded-lg bg-surface p-4">
      <Text accessibilityRole="header" className="text-lg font-semibold text-text">
        {title}
      </Text>
      {children}
    </View>
  )
}
