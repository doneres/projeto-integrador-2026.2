import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useSession } from './session'

/** Com pendência, a fila tenta de novo a cada tanto (ADR 0002): rede que volta é notada em segundos. */
export const OUTBOX_INTERVAL_MS = 15_000

/**
 * Liga a fila de envio enquanto há sessão: roda ao entrar, ao voltar ao foreground e em intervalo
 * curto. Sem pendência a rodada não faz nada, então o intervalo custa pouco.
 */
export function useOutboxRunner() {
  const { state, data } = useSession()
  const signedIn = state.status === 'signedIn'

  useEffect(() => {
    if (!signedIn) return
    void data.outbox.run()
    const timer = setInterval(() => void data.outbox.run(), OUTBOX_INTERVAL_MS)
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void data.outbox.run()
    })
    return () => {
      clearInterval(timer)
      subscription.remove()
    }
  }, [signedIn, data])
}
