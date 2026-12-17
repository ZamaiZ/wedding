import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { FaCheck, FaEye, FaEyeSlash, FaKey, FaLock, FaShieldHalved } from 'react-icons/fa6'
import { supabase } from '../../lib/supabase'
import { PageHeader } from './ui'
import './admin.css'

const MIN = 8
const LEVELS = ['Muito curta', 'Fraca', 'Razoável', 'Boa', 'Forte'] as const

/** 0 a 4: comprimento, mistura de maiúsculas/minúsculas/números e símbolo. Só orienta; a regra que vale é o mínimo. */
function strength(p: string) {
  if (p.length < MIN) return 0
  let s = 1
  if (p.length >= 12) s++
  if (/[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p)) s++
  if (/[^A-Za-z0-9]/.test(p)) s++
  return Math.min(4, s)
}

function PasswordField({ label, value, onChange, autoComplete, autoFocus }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <label className="form-field pw-field">
      <span>{label}</span>
      <div className="pw-input">
        <input type={show ? 'text' : 'password'} autoComplete={autoComplete} autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="pw-eye" aria-label={show ? `Ocultar ${label.toLowerCase()}` : `Mostrar ${label.toLowerCase()}`} aria-pressed={show} onClick={() => setShow((s) => !s)}>
          {show ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
        </button>
      </div>
    </label>
  )
}

function Rule({ ok, children }: { ok: boolean; children: string }) {
  return (
    <li className={`pw-rule ${ok ? 'is-ok' : ''}`}>
      <span className="pw-tick" aria-hidden="true">
        <FaCheck />
      </span>
      {children}
      <span className="sr-only">{ok ? ' (ok)' : ' (pendente)'}</span>
    </li>
  )
}

/** Troca de senha: confere a senha atual, define a nova e pede a confirmação. */
export function PasswordPage() {
  const [email, setEmail] = useState('')
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    let alive = true
    void supabase.auth.getSession().then(({ data }) => alive && setEmail(data.session?.user.email ?? ''))
    return () => {
      alive = false
    }
  }, [])

  const score = useMemo(() => strength(next), [next])
  const longEnough = next.length >= MIN
  const differs = next.length > 0 && next !== current
  const matches = again.length > 0 && next === again
  const ready = !!current && longEnough && differs && matches && !pending

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!ready || !email) return
    setPending(true)
    setError(null)
    // Confere a senha atual de verdade (a sessão aberta sozinha não prova que quem está no teclado a conhece).
    const { error: authErr } = await supabase.auth.signInWithPassword({ email, password: current })
    if (authErr) {
      setPending(false)
      return setError(authErr.status === 429 ? 'Muitas tentativas. Aguarde um instante e tente de novo.' : 'A senha atual está incorreta.')
    }
    const { error: updErr } = await supabase.auth.updateUser({ password: next })
    setPending(false)
    if (updErr) return setError(updErr.status === 429 ? 'Muitas tentativas. Aguarde um instante e tente de novo.' : 'Não foi possível trocar a senha. Tente uma senha diferente.')
    setCurrent('')
    setNext('')
    setAgain('')
    setDone(true)
  }

  return (
    <>
      <PageHeader title="Senha" subtitle={email ? `Acesso de ${email}` : 'Troque a senha de acesso ao painel.'} />
      <div className="pw-wrap">
        <section className="panel pad pw-card" aria-labelledby="pw-title">
          {done ? (
            <div className="pw-done" role="status">
              <span className="pw-done-ring" aria-hidden="true">
                <FaCheck />
              </span>
              <h2>Senha alterada</h2>
              <p>Use a nova senha no próximo acesso. Você continua conectado neste aparelho.</p>
              <button type="button" className="btn btn-ghost" onClick={() => setDone(false)}>
                Trocar de novo
              </button>
            </div>
          ) : (
            <form onSubmit={(e) => void submit(e)} className="form-grid" noValidate>
              <div className="pw-head">
                <span className="pw-badge" aria-hidden="true">
                  <FaLock />
                </span>
                <div>
                  <h2 id="pw-title">Trocar senha</h2>
                  <p>Informe a atual e escolha uma nova.</p>
                </div>
              </div>

              <PasswordField label="Senha atual" value={current} onChange={setCurrent} autoComplete="current-password" autoFocus />
              <hr className="pw-sep" />
              <PasswordField label="Nova senha" value={next} onChange={setNext} autoComplete="new-password" />

              <div className="pw-meter" aria-live="polite">
                <div className="pw-bars" aria-hidden="true">
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} className={`pw-bar ${score >= i ? `on l${score}` : ''}`} />
                  ))}
                </div>
                <small className={`pw-level l${score}`}>{next ? LEVELS[score] : 'Mínimo de 8 caracteres'}</small>
              </div>

              <PasswordField label="Confirmar nova senha" value={again} onChange={setAgain} autoComplete="new-password" />

              <ul className="pw-rules" aria-label="Requisitos">
                <Rule ok={longEnough}>Pelo menos 8 caracteres</Rule>
                <Rule ok={differs}>Diferente da senha atual</Rule>
                <Rule ok={matches}>Confirmação igual à nova senha</Rule>
              </ul>

              {error && (
                <p role="alert" className="form-alert pw-shake">
                  {error}
                </p>
              )}
              <button type="submit" className="btn btn-primary btn-block" disabled={!ready}>
                <FaKey aria-hidden="true" /> {pending ? 'Salvando…' : 'Salvar nova senha'}
              </button>
            </form>
          )}
        </section>

        <aside className="pw-tip" aria-label="Dica">
          <span className="pw-tip-ico" aria-hidden="true">
            <FaShieldHalved />
          </span>
          <b>Uma boa senha</b>
          <p>Prefira uma frase longa que só vocês dois saibam. Não reutilize a senha de outros sites e não a envie por mensagem.</p>
        </aside>
      </div>
    </>
  )
}
