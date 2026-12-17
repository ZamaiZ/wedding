import { useEffect, useRef, useState, type FormEvent } from 'react'
import { FaCircleCheck } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { reserveItem } from '../../lib/api'
import { useInviteContext } from '../access/InviteContext'
import { maskPhone } from '../../lib/phone'
import { reservationSchema } from '../../lib/schemas'
import type { PublicItem } from '../../types'

type Field = 'name' | 'email' | 'phone' | 'consent'
const FIELD_ERRORS: Record<Field, string> = {
  name: 'Informe seu nome completo.',
  email: 'E-mail inválido. Confira ou deixe em branco.',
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

/** `phone` é o WhatsApp do convite (já com máscara), se houver. */
/** crypto.randomUUID só existe em contexto seguro (https/localhost); sem ele, a chave vem de números aleatórios no mesmo formato. */
function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = crypto.getRandomValues(new Uint8Array(1))[0] & 15
    return (c === 'x' ? r : (r & 3) | 8).toString(16)
  })
}

type Props = { item: PublicItem; phone?: string; onSubmitting?: (pending: boolean) => void; onDone: () => void; onConflict: () => void; onCancel: () => void }

export function ReserveForm({ item, phone = '', onSubmitting, onDone, onConflict, onCancel }: Props) {
  const { code, label } = useInviteContext()
  // Nome (texto do convite) e telefone (WhatsApp do convite) já vêm preenchidos; só o e-mail, opcional, fica para o convidado.
  const [values, setValues] = useState({ name: label, email: '', phone })
  const phoneTouched = useRef(false)
  useEffect(() => {
    // o telefone pode chegar depois do formulário abrir: preenche, a menos que a pessoa já tenha mexido nele
    if (phone && !phoneTouched.current) setValues((v) => ({ ...v, phone }))
  }, [phone])
  const prefilled = !!label.trim() || !!phone
  const [consent, setConsent] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  // uma chave por formulário aberto: reenviar a mesma tentativa (resposta perdida, duplo toque) nunca duplica nem acusa conflito falso
  const [attemptKey] = useState(newKey)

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
    onSubmitting?.(true)
    const result = await reserveItem({
      itemId: item.id,
      name: parsed.data.name,
      email: parsed.data.email ?? '',
      phone: values.phone,
      code,
      consent: true,
      website: '',
      idempotencyKey: attemptKey,
    })
    inFlight.current = false
    setPending(false)
    onSubmitting?.(false)
    if (result.ok) return onDone()
    setFailure(FAILURE[result.reason] ?? FAILURE.error)
    if (result.reason === 'conflict') onConflict()
  }

  return (
    <Modal onClose={onCancel} labelledBy="reserve-title" className="reserve-modal">
      <h2 id="reserve-title">Quase lá!</h2>
      <p className="reserve-intro">
        Você vai presentear os noivos com <strong>{item.title}</strong>.
      </p>
      {prefilled && (
        <p className="reserve-note">
          <FaCircleCheck aria-hidden="true" />
          <span>Já preenchemos seus dados. Confira e, se quiser, deixe seu e-mail.</span>
        </p>
      )}
      <form onSubmit={submit} noValidate className="reserve-form">
        <label>
          <span>Nome completo</span>
          <input type="text" autoComplete="name" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} aria-invalid={!!errors.name} />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>
        <label>
          <span>Telefone (com DDD)</span>
          <input type="tel" autoComplete="tel-national" inputMode="tel" value={values.phone} onChange={(e) => {
              phoneTouched.current = true
              setValues({ ...values, phone: maskPhone(e.target.value) })
            }} aria-invalid={!!errors.phone} />
          {errors.phone && <small className="field-error">{errors.phone}</small>}
        </label>
        <label>
          <span>
            E-mail <em className="opt">opcional</em>
          </span>
          <input type="email" autoComplete="email" inputMode="email" value={values.email} onChange={(e) => setValues({ ...values, email: e.target.value })} aria-invalid={!!errors.email} data-autofocus={prefilled || undefined} />
          {errors.email && <small className="field-error">{errors.email}</small>}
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
