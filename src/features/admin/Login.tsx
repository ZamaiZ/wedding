import { useState, type FormEvent } from 'react'
import { FaEnvelope } from 'react-icons/fa6'
import { siteConfig } from '../../config/site'
import { supabase } from '../../lib/supabase'
import './admin.css'

export function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [pending, setPending] = useState(false)
  const { a, b } = siteConfig.couple

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending || !email.trim()) return
    setPending(true)
    // Nunca cria usuário; a resposta é a mesma para qualquer e-mail (não revela quem é admin).
    await supabase.auth
      .signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/admin` } })
      .catch(() => undefined)
    setPending(false)
    setSent(true)
  }

  return (
    <main className="admin-app auth-page">
      <div className="auth-card">
        <span className="brand-mark auth-mark">
          {a[0]}&amp;{b[0]}
        </span>
        <h1>Painel dos noivos</h1>
        <p className="auth-sub">Entre com o seu e-mail para receber um link de acesso.</p>
        <form onSubmit={submit} className="form-grid">
          <label className="form-field">
            <span>E-mail</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
            <FaEnvelope aria-hidden="true" /> {pending ? 'Enviando…' : 'Enviar link de acesso'}
          </button>
          <div role="status">{sent && <p className="auth-sent">Se este e-mail tiver acesso, enviamos um link para entrar. Confira sua caixa de entrada.</p>}</div>
        </form>
      </div>
    </main>
  )
}
