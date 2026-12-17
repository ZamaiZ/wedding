import { createContext, useContext, type ReactNode } from 'react'

type Value = { code: string; label: string }

const InviteContext = createContext<Value | null>(null)

/** O convite do link atual: o código vai em cada consulta da lista e na reserva. */
export function InviteProvider({ code, label, children }: Value & { children: ReactNode }) {
  return <InviteContext.Provider value={{ code, label }}>{children}</InviteContext.Provider>
}

export function useInviteContext(): Value {
  const v = useContext(InviteContext)
  if (!v) throw new Error('useInviteContext fora de <InviteProvider>')
  return v
}
