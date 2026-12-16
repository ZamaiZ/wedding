import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import './admin.css'

export function Login() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [pending, setPending] = useState(false)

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
    <main className="admin-center">
      <h1>Painel dos noivos</h1>
      <form onSubmit={submit} className="admin-card">
        <label>
          <span>E-mail</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? 'Enviando…' : 'Enviar link de acesso'}
        </button>
        <div role="status">{sent && <p>Se este e-mail tiver acesso, enviamos um link para entrar. Confira sua caixa de entrada.</p>}</div>
      </form>
    </main>
  )
}
