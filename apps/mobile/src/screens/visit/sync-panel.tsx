import { Alert, Text, View } from 'react-native'
import { Button } from '@/components/button'
import { Section } from '@/components/section'
import type { VisitActions } from '@/hooks/visit-flow'
import { type StepKey, stepsOf, type VisitWork } from '@/hooks/visit-flow'

const STEP_LABEL: Record<StepKey, string> = {
  checkIn: 'Check-in',
  audit: 'Auditoria de PDV',
  photos: 'Foto',
  order: 'Pedido',
  checkOut: 'Check-out',
}

const STATUS_LABEL = {
  pending: 'Aguardando envio',
  sent: 'Enviado',
  error: 'Recusado pelo servidor',
} as const

type Props = {
  work: VisitWork
  actions: VisitActions
  onRetry: () => void
  onSendNow: () => void
}

/** O que já foi enviado, o que espera rede e o que o servidor recusou (com o motivo). */
export function SyncPanel({ work, actions, onRetry, onSendNow }: Props) {
  const steps = stepsOf(work)
  if (steps.length === 0) return null
  const hasError = steps.some(({ step }) => step.status === 'error')
  const hasPending = steps.some(({ step }) => step.status === 'pending')

  function confirmDiscard(key: StepKey, index?: number) {
    Alert.alert(
      'Descartar este passo?',
      key === 'checkIn'
        ? 'A Visita volta a Pendente e o que foi feito nela é apagado do aparelho.'
        : 'Este passo e os que dependem dele saem do aparelho. O servidor não recebeu nada deles.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Descartar',
          style: 'destructive',
          onPress: () => void actions.discard(key, index),
        },
      ],
    )
  }

  return (
    <Section title="Envio ao servidor">
      {steps.map(({ key, step, index }) => (
        <View
          key={`${key}-${index ?? 0}`}
          accessible
          accessibilityLabel={`${STEP_LABEL[key]}: ${STATUS_LABEL[step.status]}${step.error ? `. ${step.error}` : ''}`}
          className="gap-1"
        >
          <Text className={`text-base ${step.status === 'error' ? 'text-danger' : 'text-text'}`}>
            {`${STEP_LABEL[key]}: ${STATUS_LABEL[step.status]}`}
          </Text>
          {step.error ? <Text className="text-sm text-danger">{step.error}</Text> : null}
          {step.status === 'error' ? (
            <Button
              title="Descartar"
              variant="danger"
              accessibilityLabel={`Descartar ${STEP_LABEL[key]}`}
              accessibilityRole="button"
              onPress={() => confirmDiscard(key, index)}
            />
          ) : null}
        </View>
      ))}
      {hasPending ? (
        <Button
          title="Enviar agora"
          variant="secondary"
          accessibilityLabel="Enviar os passos pendentes agora"
          accessibilityRole="button"
          onPress={onSendNow}
        />
      ) : null}
      {hasError ? (
        <Button
          title="Tentar de novo"
          variant="secondary"
          accessibilityLabel="Tentar enviar de novo os passos recusados"
          accessibilityRole="button"
          onPress={onRetry}
        />
      ) : null}
    </Section>
  )
}
