import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

const WAIT_MS = 2500

/** Texto do convite (`/c/<code>`). `ready` vira true quando a resposta chega, o código não existe, dá erro ou passa de 2,5 s: nunca trava a abertura. */
export function useInviteLabel(code: string | undefined): { label: string; ready: boolean } {
  const [state, setState] = useState<{ code: string | undefined; label: string; ready: boolean }>({ code, label: '', ready: !code })

  useEffect(() => {
    if (!code) return
    let alive = true
    const done = (label: string) => {
      if (alive) setState({ code, label, ready: true })
    }
    const timer = window.setTimeout(() => done(''), WAIT_MS)
    supabase
      .rpc('invite_label', { p_code: code })
      .then(({ data, error }) => done(!error && typeof data === 'string' ? data : ''))
      .then(
        () => window.clearTimeout(timer),
        () => window.clearTimeout(timer),
      )
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [code])

  // Código mudou e a resposta ainda é do anterior: volta a "carregando" sem setState dentro do effect.
  if (state.code !== code) return { label: '', ready: !code }
  return { label: state.label, ready: state.ready }
}
