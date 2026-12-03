import { router } from 'expo-router'
import { ActivityIndicator, ScrollView, Text, View } from 'react-native'
import { Button } from '@/components/button'
import { Notice } from '@/components/notice'
import { SyncChip } from '@/components/sync-chip'
import { VisitMap } from '@/components/visit-map'
import { VISIT_STATUS_LABEL } from '@/components/visit-row'
import { useSession } from '@/hooks/session'
import { useVisitActions } from '@/hooks/use-visit-actions'
import { useVisitContext, type VisitContext } from '@/hooks/use-visit-context'
import { useVisitWork } from '@/hooks/use-visit-work'
import { visitWithWork } from '@/hooks/visit-flow'
import { colors } from '@/theme/colors'
import { AuditSection } from './visit/audit-section'
import { CheckInSection } from './visit/check-in-section'
import { CheckOutSection } from './visit/check-out-section'
import { OrderSection } from './visit/order-section'
import { SyncPanel } from './visit/sync-panel'

function VisitBody({ context }: { context: VisitContext }) {
  const { data } = useSession()
  const { work, sync } = useVisitWork(context.visit.id)
  const actions = useVisitActions(context)

  const display = visitWithWork(context.visit, work)
  const customer = display.customer
  const checkedIn = display.status !== 'pending'
  const finished = display.status === 'completed' || display.status === 'not_performed'
  const checkInData = work?.checkIn?.data
  const outOfRadius = checkInData
    ? Boolean(checkInData.justification)
    : display.checkInStatus === 'out_of_radius'
  // O que foi feito no aparelho vale mais que o snapshot (que só traz o check-in depois da releitura).
  const checkInPoint = checkInData
    ? { latitude: checkInData.latitude, longitude: checkInData.longitude }
    : display.checkInLatitude !== null && display.checkInLongitude !== null
      ? { latitude: display.checkInLatitude, longitude: display.checkInLongitude }
      : null

  return (
    <ScrollView className="flex-1 bg-background" contentContainerClassName="gap-4 px-6 py-8">
      <Button
        title="Voltar à rota"
        variant="secondary"
        accessibilityLabel="Voltar para a rota do dia"
        accessibilityRole="button"
        onPress={() => router.back()}
      />
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-2xl font-bold text-text">
          {customer.tradeName}
        </Text>
        <Text className="text-base text-textMuted">
          {`${customer.street}, ${customer.number} · ${customer.district} · ${customer.city}/${customer.state}`}
        </Text>
        <Text className="text-base font-semibold text-text">
          {`Visita ${display.position}: ${VISIT_STATUS_LABEL[display.status]}`}
        </Text>
        <SyncChip state={sync} />
      </View>

      <VisitMap
        customerName={customer.tradeName}
        customer={{ latitude: customer.latitude, longitude: customer.longitude }}
        radiusMeters={context.radiusMeters}
        checkIn={checkInPoint}
      />

      <CheckInSection
        actions={actions}
        checkedInAt={checkedIn ? display.checkedInAt : null}
        outOfRadius={outOfRadius}
      />

      {checkedIn ? (
        <>
          <AuditSection loans={context.loans} work={work} actions={actions} readOnly={finished} />
          <OrderSection
            products={context.products}
            work={work}
            actions={actions}
            readOnly={finished}
          />
          {finished ? null : <CheckOutSection work={work} actions={actions} />}
        </>
      ) : null}

      {work ? (
        <SyncPanel
          work={work}
          actions={actions}
          onSendNow={() => void data.outbox.run()}
          onRetry={() => void data.outbox.retryErrors().then(() => data.outbox.run())}
        />
      ) : null}
    </ScrollView>
  )
}

export function VisitScreen({ visitId }: { visitId: string }) {
  const state = useVisitContext(visitId)

  if (state.status === 'loading') {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator accessibilityLabel="Carregando a Visita" color={colors.primary} />
      </View>
    )
  }
  if (state.status === 'missing') {
    return (
      <View className="flex-1 gap-4 bg-background px-6 py-8">
        <Notice message="Visita não encontrada neste aparelho. Volte e atualize a rota." />
        <Button
          title="Voltar à rota"
          accessibilityLabel="Voltar para a rota do dia"
          accessibilityRole="button"
          onPress={() => router.back()}
        />
      </View>
    )
  }
  return <VisitBody context={state.context} />
}
