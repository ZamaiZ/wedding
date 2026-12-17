import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

type State = 'loading' | 'anon' | 'denied' | 'admin'

/** Só renderiza `children` para sessão válida cujo e-mail está na allowlist (RPC is_admin). */
export function Guard({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>('loading')
  // Depois de negar, o signOut() dispara SIGNED_OUT; isso não pode trocar a mensagem por um redirecionamento.
  const denied = useRef(false)

  useEffect(() => {
    let alive = true
    async function check() {
      const { data } = await supabase.auth.getSession()
      if (!alive) return
      if (!data.session) return setState('anon')
      const { data: ok, error } = await supabase.rpc('is_admin')
      if (!alive) return
      if (error || ok !== true) {
        denied.current = true
        setState('denied')
        void supabase.auth.signOut()
        return
      }
      setState('admin')
    }
    void check()
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !denied.current) setState('anon')
      if (event === 'SIGNED_IN') {
        denied.current = false
        void check()
      }
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  if (state === 'loading') return <p className="admin-app admin-loading" role="status">Carregando…</p>
  if (state === 'anon') return <Navigate to="/admin/login" replace />
  if (state === 'denied')
    return (
      <main className="admin-app auth-page">
        <div className="auth-card">
          <h1>Acesso negado</h1>
          <p className="auth-sub">Este e-mail não tem permissão para acessar o painel.</p>
          <a className="btn btn-ghost btn-block" href="/">Voltar ao site</a>
        </div>
      </main>
    )
  return <>{children}</>
}
