import { orderTotalCents, type Product } from '@axis/contracts'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '@/components/button'
import { formatCents } from '@/components/format'
import { Section } from '@/components/section'
import type { VisitActions, VisitWork } from '@/hooks/visit-flow'

type Props = {
  products: Product[]
  work: VisitWork | undefined
  actions: VisitActions
  readOnly: boolean
}

export function OrderSection({ products, work, actions, readOnly }: Props) {
  const [quantities, setQuantities] = useState<Record<string, number>>(() =>
    Object.fromEntries(work?.order?.data.items.map((i) => [i.productId, i.quantity]) ?? []),
  )
  const [busy, setBusy] = useState(false)

  const items = products
    .filter((product) => (quantities[product.id] ?? 0) > 0)
    .map((product) => ({
      productId: product.id,
      quantity: quantities[product.id] ?? 0,
      unitPriceCents: product.unitPriceCents,
    }))
  const total = orderTotalCents(items)
  const change = (id: string, delta: number) =>
    setQuantities((current) => ({
      ...current,
      [id]: Math.max(0, Math.min(9999, (current[id] ?? 0) + delta)),
    }))

  async function save() {
    setBusy(true)
    try {
      await actions.saveOrder(items.map(({ productId, quantity }) => ({ productId, quantity })))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title="Pedido de reposição">
      {products.length === 0 ? (
        <Text className="text-base text-textMuted">Sem Produtos no catálogo. Atualize a rota.</Text>
      ) : null}
      {products.map((product) => (
        <View
          key={product.id}
          className="flex-row items-center gap-2 rounded-lg border-2 border-border bg-background p-2"
        >
          <View className="flex-1">
            <Text className="text-base font-semibold text-text">{product.name}</Text>
            <Text className="text-sm text-textMuted">{formatCents(product.unitPriceCents)}</Text>
          </View>
          {readOnly ? (
            <Text className="text-base text-text">{quantities[product.id] ?? 0}</Text>
          ) : (
            <View className="flex-row items-center gap-1">
              <Button
                title="-"
                variant="secondary"
                accessibilityLabel={`Diminuir a quantidade de ${product.name}`}
                accessibilityRole="button"
                onPress={() => change(product.id, -1)}
              />
              <Text
                accessibilityLabel={`${quantities[product.id] ?? 0} unidades de ${product.name}`}
                className="w-8 text-center text-base font-semibold text-text"
              >
                {quantities[product.id] ?? 0}
              </Text>
              <Button
                title="+"
                variant="secondary"
                accessibilityLabel={`Aumentar a quantidade de ${product.name}`}
                accessibilityRole="button"
                onPress={() => change(product.id, 1)}
              />
            </View>
          )}
        </View>
      ))}
      <Text className="text-base font-semibold text-text">{`Total: ${formatCents(total)}`}</Text>
      {readOnly ? null : (
        <Button
          title={work?.order ? 'Atualizar pedido' : 'Salvar pedido'}
          accessibilityLabel="Salvar o pedido de reposição"
          accessibilityRole="button"
          disabled={busy || items.length === 0}
          onPress={() => void save()}
        />
      )}
    </Section>
  )
}
