import { useMemo } from 'react'
import { createVisitActions } from '@/repositories/visit-actions'
import { useSession } from './session'
import type { VisitContext } from './use-visit-context'

/** As ações do Vendedor numa Visita (check-in, auditoria, Fotos, Pedido, check-out e descarte). */
export function useVisitActions({ visit, radiusMeters }: VisitContext) {
  const { data } = useSession()
  return useMemo(
    () =>
      createVisitActions({
        visit,
        radiusMeters,
        work: data.work,
        outbox: data.outbox,
        device: data.device,
        now: data.now,
      }),
    [visit, radiusMeters, data],
  )
}
