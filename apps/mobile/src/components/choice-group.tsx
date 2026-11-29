import { Pressable, Text, View } from 'react-native'
import { MIN_TOUCH_TARGET } from './touch-target'

type Option<T extends string> = { value: T; label: string }

type ChoiceGroupProps<T extends string> = {
  /** Pergunta que o grupo responde; também é o rótulo de acessibilidade do conjunto. */
  label: string
  options: readonly Option<T>[]
  value: T | null
  onChange: (value: T) => void
}

/** Escolha de uma opção entre poucas. O selecionado muda de cor e de contorno, e é anunciado. */
export function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceGroupProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} className="gap-2">
      <Text className="text-sm font-medium text-text">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={{ minHeight: MIN_TOUCH_TARGET, minWidth: MIN_TOUCH_TARGET }}
              className={`items-center justify-center rounded-lg border-2 px-3 py-2 ${selected ? 'border-primary bg-primary' : 'border-border bg-background'}`}
            >
              <Text
                className={`text-base font-semibold ${selected ? 'text-onPrimary' : 'text-text'}`}
              >
                {selected ? `✓ ${option.label}` : option.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}
