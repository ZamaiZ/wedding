import { useCallback, useEffect, useState } from 'react'
import { parseInviteState } from '../lib/schemas'
import { supabase } from '../lib/supabase'
import type { InviteState } from '../types'

export { parseInviteState }

/** Sem resposta em 6 s: tratamos como falha de conexão (nunca como convite inválido). */
const WAIT_MS = 6000

export type Invite =
  | { status: 'checking' }
  | { status: 'valid'; state: InviteState }
  | { status: 'invalid' }
  | { status: 'unreachable' }

type Result = { code: string; attempt: number; invite: Exclude<Invite, { status: 'checking' }> }

/**
 * Confere o código do link (`/c/<code>`) no banco e traz o estado do convite (tipo, resposta, pessoas, presentes).
 * `invalid` só quando o banco responde que o código não existe; erro de rede ou demora vira `unreachable`.
 * `retry()` refaz a consulta do zero; `refresh()` só atualiza o estado, sem voltar a "conferindo".
 */
export function useInvite(code: string | undefined): { invite: Invite; retry: () => void; refresh: () => Promise<void> } {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<Result | null>(null)

  useEffect(() => {
    if (!code) return
    let alive = true
    const done = (invite: Result['invite']) => {
      if (alive) setResult({ code, attempt, invite })
    }
    const timer = window.setTimeout(() => done({ status: 'unreachable' }), WAIT_MS)
    void supabase
      .rpc('invite_state', { p_code: code })
      .then(({ data, error }) => {
        if (error) return done({ status: 'unreachable' })
        const state = parseInviteState(data)
        done(state ? { status: 'valid', state } : { status: 'invalid' })
      })
      .then(
        () => window.clearTimeout(timer),
        () => window.clearTimeout(timer),
      )
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [code, attempt])

  const refresh = useCallback(async () => {
    if (!code) return
    const { data, error } = await supabase.rpc('invite_state', { p_code: code })
    if (error) return // sem rede: segue com o que já sabemos
    const state = parseInviteState(data)
    setResult((prev) => ({ code, attempt: prev?.attempt ?? attempt, invite: state ? { status: 'valid', state } : { status: 'invalid' } }))
  }, [code, attempt])

  const invite: Invite = !code ? { status: 'invalid' } : result && result.code === code && result.attempt === attempt ? result.invite : { status: 'checking' }
  return { invite, retry: () => setAttempt((n) => n + 1), refresh }
}
