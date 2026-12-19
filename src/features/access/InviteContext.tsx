import { createContext, useContext, type ReactNode } from 'react'
import type { InviteState } from '../../types'

type Value = {
  code: string
  /** Texto do convite ("Para: …"). */
  label: string
  state: InviteState
  /** Atualiza o estado do convite no banco (depois de responder, reservar ou quando outro lugar mudou). */
  refresh: () => Promise<void>
}

const InviteContext = createContext<Value | null>(null)

/** O convite do link atual: o código vai em cada consulta da lista e na reserva; `state` traz a resposta e as pessoas. */
export function InviteProvider({ code, state, refresh, children }: { code: string; state: InviteState; refresh: () => Promise<void>; children: ReactNode }) {
  return <InviteContext.Provider value={{ code, label: state.label, state, refresh }}>{children}</InviteContext.Provider>
}

export function useInviteContext(): Value {
  const v = useContext(InviteContext)
  if (!v) throw new Error('useInviteContext fora de <InviteProvider>')
  return v
}
