import { useEffect, useState } from 'react'
import { type SyncState, syncStateOf, type VisitWork } from '@/repositories/visit-work'
import { useSession } from './session'

/** Tudo o que o Vendedor fez no aparelho, sempre atualizado (cada passo enviado ou recusado avisa). */
export function useAllVisitWork(): VisitWork[] {
  const { data } = useSession()
  const [all, setAll] = useState<VisitWork[]>([])

  useEffect(() => {
    let active = true
    const read = () => {
      void data.work.all().then((works) => {
        if (active) setAll(works)
      })
    }
    read()
    const unsubscribe = data.work.subscribe(read)
    return () => {
      active = false
      unsubscribe()
    }
  }, [data])

  return all
}

/** O trabalho de uma Visita e onde ela está em relação ao servidor. */
export function useVisitWork(visitId: string): { work: VisitWork | undefined; sync: SyncState } {
  const all = useAllVisitWork()
  const work = all.find((candidate) => candidate.visitId === visitId)
  return { work, sync: syncStateOf(work) }
}
