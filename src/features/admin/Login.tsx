import { useState, type FormEvent } from 'react'
import { FaArrowRightToBracket, FaEnvelope } from 'react-icons/fa6'
import { useNavigate } from 'react-router-dom'
import { siteConfig } from '../../config/site'
import { usePwa } from '../../hooks/usePwa'
import { supabase } from '../../lib/supabase'
import { ThemeSwitch } from './theme/ThemeSwitch'
import { useAdminThemeHost } from './theme/useAdminTheme'
import { ADMIN_PWA } from './pwa'
import './admin.css'

export function Login() {
  usePwa(ADMIN_PWA)
  useAdminThemeHost()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const { a, b } = siteConfig.couple

  async function withPassword(e: FormEvent) {
    e.preventDefault()
    if (pending || !email.trim() || !password) return
    setPending(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
    setPending(false)
    if (err) return setError('E-mail ou senha incorretos.')
    navigate('/admin', { replace: true })
  }

  async function withLink() {
    if (pending || !email.trim()) return
    setPending(true)
    setError(null)
    // Nunca cria usuário; a resposta é a mesma para qualquer e-mail (não revela quem é admin).
    await supabase.auth
      .signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/admin` } })
      .catch(() => undefined)
    setPending(false)
    setSent(true)
  }

  return (
    <main className="admin-app auth-page">
      <div className="auth-theme">
        <ThemeSwitch />
      </div>
      <div className="auth-card">
        <span className="brand-mark auth-mark">
          {a[0]}&amp;{b[0]}
        </span>
        <h1>Painel dos noivos</h1>
        <p className="auth-sub">Entre com e-mail e senha, ou receba um link de acesso.</p>
        <form onSubmit={(e) => void withPassword(e)} className="form-grid">
          <label className="form-field">
            <span>E-mail</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="form-field">
            <span>Senha</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && (
            <p role="alert" className="form-alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block" disabled={pending || !password}>
            <FaArrowRightToBracket aria-hidden="true" /> {pending ? 'Entrando…' : 'Entrar'}
          </button>
          <button type="button" className="btn btn-ghost btn-block" disabled={pending || !email.trim()} onClick={() => void withLink()}>
            <FaEnvelope aria-hidden="true" /> Enviar link de acesso
          </button>
          <div role="status">{sent && <p className="auth-sent">Se este e-mail tiver acesso, enviamos um link para entrar. Confira sua caixa de entrada.</p>}</div>
        </form>
      </div>
    </main>
  )
}
