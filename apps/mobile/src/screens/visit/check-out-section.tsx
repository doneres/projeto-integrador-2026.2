import type { Outcome } from '@axis/contracts'
import { useState } from 'react'
import { Button } from '@/components/button'
import { ChoiceGroup } from '@/components/choice-group'
import { Notice } from '@/components/notice'
import { Section } from '@/components/section'
import { TextField } from '@/components/text-field'
import type { VisitActions, VisitWork } from '@/hooks/visit-flow'

const OUTCOMES = [
  { value: 'sale_made', label: 'Venda realizada' },
  { value: 'audit_only', label: 'Apenas auditoria' },
  { value: 'customer_closed', label: 'Cliente fechado' },
  { value: 'not_performed', label: 'Não realizada' },
] as const

type Props = { work: VisitWork | undefined; actions: VisitActions }

export function CheckOutSection({ work, actions }: Props) {
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [justification, setJustification] = useState('')
  const [summary, setSummary] = useState('')
  const [problems, setProblems] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const needsReason = outcome === 'customer_closed' || outcome === 'not_performed'

  async function finish() {
    if (!outcome) return
    const input = { outcome, justification, summary }
    const found = actions.checkOutProblems(work, input)
    setProblems(found)
    if (found.length > 0) return
    setBusy(true)
    try {
      await actions.checkOut(input)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Section title="Check-out">
      <ChoiceGroup
        label="Desfecho da Visita"
        options={OUTCOMES}
        value={outcome}
        onChange={(value) => {
          setOutcome(value)
          setProblems([])
        }}
      />
      {needsReason ? (
        <TextField
          label="Justificativa do desfecho"
          value={justification}
          onChangeText={setJustification}
          accessibilityLabel="Justificativa do desfecho"
          accessibilityRole="text"
        />
      ) : null}
      <TextField
        label="Observações (opcional)"
        value={summary}
        onChangeText={setSummary}
        accessibilityLabel="Observações da Visita"
        accessibilityRole="text"
      />
      {problems.map((problem) => (
        <Notice key={problem} message={problem} />
      ))}
      <Button
        title="Finalizar visita"
        accessibilityLabel="Finalizar a Visita com o check-out"
        accessibilityRole="button"
        disabled={busy || !outcome}
        onPress={() => void finish()}
      />
    </Section>
  )
}
