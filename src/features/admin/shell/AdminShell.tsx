import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../../../lib/supabase'
import { switchAnchor, transitionTheme } from '../theme/transitionTheme'
import { getAdminTheme } from '../theme/useAdminTheme'
import { MobileDock } from './MobileDock'
import { PasswordDialog } from './PasswordDialog'
import { Sidebar } from './Sidebar'

const KEY = 'admin-sidebar'

/** Casca do painel: sidebar recolhível no desktop, dock flutuante com gaveta no celular. Só renderiza depois do Guard. */
export function AdminShell() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(KEY) === 'collapsed')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState(false)

  useEffect(() => {
    let alive = true
    void supabase.auth.getSession().then(({ data }) => alive && setEmail(data.session?.user.email ?? ''))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(KEY, collapsed ? 'collapsed' : 'open')
  }, [collapsed])

  // Ctrl/Cmd + B recolhe e expande o menu lateral
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        setCollapsed((c) => !c)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Ctrl + Alt + T alterna o tema (fora de campos de texto)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !e.ctrlKey || !e.altKey || e.metaKey || e.shiftKey || e.key.toLowerCase() !== 't') return
      const t = e.target as HTMLElement | null
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      e.preventDefault()
      transitionTheme(getAdminTheme() === 'dark' ? 'light' : 'dark', switchAnchor())
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // trocou de área: volta ao topo (sem roubar o foco na primeira carga)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    window.scrollTo(0, 0)
    main.current?.focus({ preventScroll: true })
  }, [pathname])

  async function signOut() {
    await supabase.auth.signOut()
    navigate('/admin/login')
  }

  return (
    <div className={`admin-app admin-shell ${collapsed ? 'is-collapsed' : ''}`}>
      <a className="skip-link" href="#admin-main">
        Ir para o conteúdo
      </a>
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)} email={email} onPassword={() => setPassword(true)} onSignOut={() => void signOut()} />
      <main id="admin-main" ref={main} tabIndex={-1} className="admin-main">
        <div className="admin-page">
          <Outlet />
        </div>
      </main>
      <MobileDock email={email} onPassword={() => setPassword(true)} onSignOut={() => void signOut()} />
      {password && <PasswordDialog onClose={() => setPassword(false)} />}
    </div>
  )
}
