import type { Condition, SnapshotLoan } from '@axis/contracts'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '@/components/button'
import { ChoiceGroup } from '@/components/choice-group'
import { Notice } from '@/components/notice'
import { Section } from '@/components/section'
import { TextField } from '@/components/text-field'
import type { VisitActions, VisitWork } from '@/hooks/visit-flow'
import { DeviceError } from '@/hooks/visit-flow'

export const CONDITION_LABEL: Record<Condition, string> = {
  intact: 'Íntegro',
  damaged: 'Avariado',
  missing: 'Ausente',
  needs_maintenance: 'Manutenção',
}
const OPTIONS = (Object.keys(CONDITION_LABEL) as Condition[]).map((value) => ({
  value,
  label: CONDITION_LABEL[value],
}))
const NEEDS_PHOTO: Condition[] = ['damaged', 'needs_maintenance']

type Entry = { condition: Condition | null; justification: string }

type Props = {
  loans: SnapshotLoan[]
  work: VisitWork | undefined
  actions: VisitActions
  readOnly: boolean
}

export function AuditSection({ loans, work, actions, readOnly }: Props) {
  const saved = work?.audit?.data.items ?? []
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(
      saved.map((item) => [
        item.loanId,
        { condition: item.condition, justification: item.justification ?? '' },
      ]),
    ),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (loans.length === 0) {
    return (
      <Section title="Auditoria de PDV">
        <Text className="text-base text-textMuted">
          Cliente sem Comodato: não há auditoria nesta Visita.
        </Text>
      </Section>
    )
  }

  const patch = (loanId: string, change: Partial<Entry>) =>
    setEntries((current) => ({
      ...current,
      [loanId]: {
        condition: current[loanId]?.condition ?? null,
        justification: current[loanId]?.justification ?? '',
        ...change,
      },
    }))
  const filled = loans.filter((loan) => entries[loan.id]?.condition)
  const missingReason = filled.some(
    (loan) => entries[loan.id]?.condition === 'missing' && !entries[loan.id]?.justification.trim(),
  )

  async function save() {
    setError(null)
    setBusy(true)
    try {
      await actions.saveAudit(
        filled.map((loan) => ({
          loanId: loan.id,
          condition: entries[loan.id]?.condition as Condition,
          justification: entries[loan.id]?.justification,
        })),
      )
    } finally {
      setBusy(false)
    }
  }

  async function photo(auditItemId: string | null) {
    setError(null)
    try {
      await actions.addPhoto(auditItemId)
    } catch (caught) {
      setError(caught instanceof DeviceError ? caught.message : 'Não foi possível tirar a Foto.')
    }
  }

  const photosOf = (auditItemId: string | null) =>
    work?.photos.filter((candidate) => candidate.data.auditItemId === auditItemId).length ?? 0

  return (
    <Section title="Auditoria de PDV">
      <Text className="text-base text-textMuted">
        Avariado e Manutenção exigem uma Foto do item; Ausente exige justificativa; a Visita precisa
        de ao menos uma Foto (RN03). Salve a auditoria para liberar as Fotos.
      </Text>
      {error ? <Notice message={error} /> : null}
      {loans.map((loan) => {
        const entry = entries[loan.id]
        const item = saved.find((candidate) => candidate.loanId === loan.id)
        return (
          <View key={loan.id} className="gap-2 rounded-lg border-2 border-border bg-background p-3">
            <Text className="text-base font-semibold text-text">{loan.material.name}</Text>
            <Text className="text-sm text-textMuted">{`Patrimônio ${loan.serialNumber}`}</Text>
            {readOnly ? (
              <Text className="text-base text-text">
                {item ? CONDITION_LABEL[item.condition] : 'Não auditado'}
              </Text>
            ) : (
              <ChoiceGroup
                label={`Estado de conservação de ${loan.material.name}, patrimônio ${loan.serialNumber}`}
                options={OPTIONS}
                value={entry?.condition ?? null}
                onChange={(condition) => patch(loan.id, { condition })}
              />
            )}
            {!readOnly && entry?.condition === 'missing' ? (
              <TextField
                label="Justificativa (item ausente)"
                value={entry.justification}
                onChangeText={(justification) => patch(loan.id, { justification })}
                accessibilityLabel={`Justificativa do item ausente ${loan.material.name}`}
                accessibilityRole="text"
              />
            ) : null}
            {item && NEEDS_PHOTO.includes(item.condition) ? (
              <>
                <Text className="text-sm text-text">{`Fotos do item: ${photosOf(item.id)}`}</Text>
                {readOnly ? null : (
                  <Button
                    title="Tirar foto do item"
                    variant="secondary"
                    accessibilityLabel={`Tirar foto de ${loan.material.name}, patrimônio ${loan.serialNumber}`}
                    accessibilityRole="button"
                    onPress={() => void photo(item.id)}
                  />
                )}
              </>
            ) : null}
          </View>
        )
      })}
      {saved.length > 0 ? (
        <>
          <Text className="text-sm text-text">{`Fotos da Visita: ${photosOf(null)}`}</Text>
          {readOnly ? null : (
            <Button
              title="Tirar foto da Visita"
              variant="secondary"
              accessibilityLabel="Tirar foto geral da Visita"
              accessibilityRole="button"
              onPress={() => void photo(null)}
            />
          )}
        </>
      ) : null}
      {readOnly ? null : (
        <Button
          title={saved.length > 0 ? 'Atualizar auditoria' : 'Salvar auditoria'}
          accessibilityLabel="Salvar a auditoria de PDV"
          accessibilityRole="button"
          disabled={busy || filled.length === 0 || missingReason}
          onPress={() => void save()}
        />
      )}
    </Section>
  )
}
