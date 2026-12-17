import { useRef, useState, type FormEvent } from 'react'
import { Modal } from '../../components/Modal'
import { reserveItem } from '../../lib/api'
import { useInviteContext } from '../access/InviteContext'
import { reservationSchema } from '../../lib/schemas'
import type { PublicItem } from '../../types'

type Field = 'name' | 'email' | 'phone' | 'consent'
const FIELD_ERRORS: Record<Field, string> = {
  name: 'Informe seu nome completo.',
  email: 'E-mail inválido.',
  phone: 'Telefone inválido. Use DDD, por exemplo (11) 99999-8888.',
  consent: 'É preciso aceitar o aviso de privacidade.',
}
const FAILURE: Record<string, string> = {
  conflict: 'Esse presente acabou de ser escolhido por outra pessoa. Que tal escolher outro?',
  rate_limited: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
  invalid: 'Confira os dados e tente novamente.',
  forbidden: 'Este convite não está mais valendo. Abra o link do seu convite de novo.',
  error: 'Algo deu errado do nosso lado. Tente novamente em instantes.',
}

function maskPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

type Props = { item: PublicItem; onDone: () => void; onConflict: () => void; onCancel: () => void }

export function ReserveForm({ item, onDone, onConflict, onCancel }: Props) {
  const { code } = useInviteContext()
  const [values, setValues] = useState({ name: '', email: '', phone: '' })
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current) return
    setFailure(null)
    const parsed = reservationSchema.safeParse({
      itemId: item.id,
      name: values.name,
      email: values.email,
      phone: values.phone,
      code,
      consent,
      website: '',
    })
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as Field
        if (key in FIELD_ERRORS) next[key] = FIELD_ERRORS[key]
      }
      setErrors(next)
      return
    }
    setErrors({})
    inFlight.current = true
    setPending(true)
    const result = await reserveItem({
      itemId: item.id,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: values.phone,
      code,
      consent: true,
      website: '',
    })
    inFlight.current = false
    setPending(false)
    if (result.ok) return onDone()
    setFailure(FAILURE[result.reason] ?? FAILURE.error)
    if (result.reason === 'conflict') onConflict()
  }

  return (
    <Modal onClose={onCancel} labelledBy="reserve-title" className="reserve-modal">
      <h2 id="reserve-title">Quase lá!</h2>
      <p className="reserve-intro">
        Você vai presentear os noivos com <strong>{item.title}</strong>. Deixe seus dados para eles saberem de quem foi o carinho.
      </p>
      <form onSubmit={submit} noValidate className="reserve-form">
        <label>
          <span>Nome completo</span>
          <input type="text" autoComplete="name" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={!!errors.name} data-autofocus />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>
        <label>
          <span>E-mail</span>
          <input type="email" autoComplete="email" inputMode="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} aria-invalid={!!errors.email} />
          {errors.email && <small className="field-error">{errors.email}</small>}
        </label>
        <label>
          <span>Telefone (com DDD)</span>
          <input type="tel" autoComplete="tel-national" inputMode="tel" value={values.phone} onChange={(e) => setValues({ ...values, phone: maskPhone(e.target.value) })} aria-invalid={!!errors.phone} />
          {errors.phone && <small className="field-error">{errors.phone}</small>}
        </label>

        {/* Isca para robôs: invisível e fora da ordem de tabulação. */}
        <div className="hp" aria-hidden="true">
          <label>
            Não preencha
            <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        <label className="consent">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={!!errors.consent} />
          <span>
            Li e aceito o <a href="/privacidade" target="_blank" rel="noopener">aviso de privacidade</a>.
          </span>
        </label>
        {errors.consent && <small className="field-error">{errors.consent}</small>}

        {failure && (
          <p role="alert" className="form-alert">
            {failure}
          </p>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Voltar
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? 'Enviando…' : 'Confirmar presente'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
