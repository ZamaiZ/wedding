import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

/** Sem resposta em 6 s: tratamos como falha de conexão (nunca como convite inválido). */
const WAIT_MS = 6000

export type Invite =
  | { status: 'checking' }
  | { status: 'valid'; label: string }
  | { status: 'invalid' }
  | { status: 'unreachable' }

type Result = { code: string; attempt: number; invite: Exclude<Invite, { status: 'checking' }> }

/**
 * Confere o código do link (`/c/<code>`) no banco. O texto do convite vem junto (`label`).
 * `invalid` só quando o banco responde que o código não existe; erro de rede ou demora vira `unreachable`.
 * `retry()` refaz a consulta.
 */
export function useInvite(code: string | undefined): { invite: Invite; retry: () => void } {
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
      .rpc('invite_label', { p_code: code })
      .then(({ data, error }) => {
        if (error) return done({ status: 'unreachable' })
        done(typeof data === 'string' ? { status: 'valid', label: data } : { status: 'invalid' })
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

  const invite: Invite = !code ? { status: 'invalid' } : result && result.code === code && result.attempt === attempt ? result.invite : { status: 'checking' }
  return { invite, retry: () => setAttempt((n) => n + 1) }
}
