import { useState } from 'react'
import { Text } from 'react-native'
import { Button } from '@/components/button'
import { clock } from '@/components/format'
import { Notice } from '@/components/notice'
import { Section } from '@/components/section'
import { TextField } from '@/components/text-field'
import type { VisitActions } from '@/hooks/visit-flow'
import { DeviceError } from '@/hooks/visit-flow'

type Props = {
  actions: VisitActions
  /** Hora do check-in, se já foi feito; `null` se a Visita ainda está Pendente. */
  checkedInAt: string | null
  outOfRadius: boolean
}

const MOCKED =
  'A sua posição vem de um app de localização falsa. O check-in não é aceito: desligue o app de localização falsa e tente de novo.'

export function CheckInSection({ actions, checkedInAt, outOfRadius }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needs, setNeeds] = useState<{ distanceMeters: number; radiusMeters: number } | null>(null)
  const [justification, setJustification] = useState('')

  async function run() {
    setBusy(true)
    setError(null)
    try {
      const result = await actions.checkIn(needs ? justification : undefined)
      if (result.kind === 'mocked') setError(MOCKED)
      else if (result.kind === 'needs_justification') setNeeds(result)
      else setNeeds(null)
    } catch (caught) {
      setError(
        caught instanceof DeviceError ? caught.message : 'Não foi possível fazer o check-in.',
      )
    } finally {
      setBusy(false)
    }
  }

  if (checkedInAt) {
    return (
      <Section title="Check-in">
        <Text className="text-base text-text">
          {`Check-in às ${clock(checkedInAt)} — ${outOfRadius ? 'Fora do raio' : 'No local'}`}
        </Text>
      </Section>
    )
  }

  return (
    <Section title="Check-in">
      <Text className="text-base text-textMuted">
        Chegou no Cliente? O check-in usa o GPS do aparelho para conferir que você está no local.
      </Text>
      {error ? <Notice message={error} /> : null}
      {needs ? (
        <>
          <Notice
            message={`Você está a ${Math.round(needs.distanceMeters)} m do Cliente, fora do raio de ${needs.radiusMeters} m. Informe o motivo para registrar o check-in; o Coordenador verá a Flag de auditoria.`}
          />
          <TextField
            label="Justificativa do check-in fora do raio"
            value={justification}
            onChangeText={setJustification}
            accessibilityLabel="Justificativa do check-in fora do raio"
            accessibilityRole="text"
          />
        </>
      ) : null}
      <Button
        title={
          busy ? 'Obtendo a posição…' : needs ? 'Registrar check-in fora do raio' : 'Fazer check-in'
        }
        accessibilityLabel={needs ? 'Registrar check-in fora do raio' : 'Fazer check-in na Visita'}
        accessibilityRole="button"
        disabled={busy || (needs !== null && justification.trim() === '')}
        onPress={() => void run()}
      />
    </Section>
  )
}
