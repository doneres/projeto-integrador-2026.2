import type { Product, RouteVisit, SnapshotLoan } from '@axis/contracts'
import { useEffect, useState } from 'react'
import { useSession } from './session'

export type VisitContext = {
  visit: RouteVisit
  /** Comodatos ativos do Cliente da Visita. */
  loans: SnapshotLoan[]
  products: Product[]
  radiusMeters: number
}

export type VisitContextState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; context: VisitContext }

/**
 * A Visita e o que o app precisa para atendê-la sem rede, lidos do snapshot guardado no aparelho
 * (a rota do dia o grava a cada leitura bem-sucedida).
 */
export function useVisitContext(visitId: string): VisitContextState {
  const { data } = useSession()
  const [state, setState] = useState<VisitContextState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    void data.snapshots.cached().then((cached) => {
      if (!active) return
      const visit = cached?.snapshot.routes
        .flatMap((route) => route.visits)
        .find((candidate) => candidate.id === visitId)
      if (!cached || !visit) {
        setState({ status: 'missing' })
        return
      }
      setState({
        status: 'ready',
        context: {
          visit,
          loans: cached.snapshot.loans.filter((loan) => loan.customerId === visit.customerId),
          products: cached.snapshot.products,
          radiusMeters: cached.snapshot.checkinRadiusMeters,
        },
      })
    })
    return () => {
      active = false
    }
  }, [data, visitId])

  return state
}
