import { useRef, useState, type FormEvent } from 'react'
import { Modal } from '../../components/Modal'
import { reserveItem } from '../../lib/api'
import { useInviteContext } from '../access/InviteContext'
import { siteConfig } from '../../config/site'
import { defaultGiver, giverOptions } from '../../lib/rsvp'
import type { PublicItem } from '../../types'

const FAILURE: Record<string, string> = {
  conflict: 'Esse presente acabou de ser escolhido por outra pessoa. Que tal escolher outro?',
  rate_limited: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
  invalid: 'Confira os dados e tente novamente.',
  forbidden: 'Este convite não está mais valendo. Abra o link do seu convite de novo.',
  not_going: 'Para escolher presentes, confirme sua presença primeiro.',
  error: 'Algo deu errado do nosso lado. Tente novamente em instantes.',
}

/** crypto.randomUUID só existe em contexto seguro (https/localhost); sem ele, a chave vem de números aleatórios no mesmo formato. */
function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = crypto.getRandomValues(new Uint8Array(1))[0] & 15
    return (c === 'x' ? r : (r & 3) | 8).toString(16)
  })
}

type Props = { item: PublicItem; onSubmitting?: (pending: boolean) => void; /** `giverName`: em nome de quem ficou o presente (só interessa quando há mais de uma pessoa no convite). */ onDone: (giverName: string | null) => void; onConflict: () => void; onCancel: () => void }

export function ReserveForm({ item, onSubmitting, onDone, onConflict, onCancel }: Props) {
  const { code, state, refresh } = useInviteContext()
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const inFlight = useRef(false)
  // uma chave por formulário aberto: reenviar a mesma tentativa (resposta perdida, duplo toque) nunca duplica nem acusa conflito falso
  const [attemptKey] = useState(newKey)
  const options = giverOptions(state.guests)
  const [picked, setPicked] = useState<string | null>(null)
  const guestId = picked && options.some((o) => o.id === picked) ? picked : defaultGiver(state.guests)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (inFlight.current || !guestId) return
    setFailure(null)
    inFlight.current = true
    setPending(true)
    onSubmitting?.(true)
    const result = await reserveItem({ itemId: item.id, code, guestId, website: '', idempotencyKey: attemptKey })
    inFlight.current = false
    setPending(false)
    onSubmitting?.(false)
    if (result.ok) {
      void refresh()
      return onDone(options.length > 1 ? (options.find((o) => o.id === guestId)?.name ?? null) : null)
    }
    setFailure(FAILURE[result.reason] ?? FAILURE.error)
    if (result.reason === 'conflict') onConflict()
    if (result.reason === 'not_going' || result.reason === 'forbidden') void refresh()
  }

  return (
    <Modal onClose={onCancel} labelledBy="reserve-title" className="reserve-modal">
      <h2 id="reserve-title">Quase lá!</h2>
      <p className="reserve-intro">
        Você vai presentear os noivos com <strong>{item.title}</strong>.
      </p>
      <form onSubmit={submit} noValidate className="reserve-form">
        {options.length > 1 && (
          <fieldset className="giver">
            <legend>{siteConfig.rsvp.giverTitle}</legend>
            <div className="giver-chips" role="radiogroup" aria-label={siteConfig.rsvp.giverTitle}>
              {options.map((o) => (
                <label key={o.id} className="giver-chip">
                  <input type="radio" name="giver" value={o.id} checked={o.id === guestId} onChange={() => setPicked(o.id)} />
                  <span>{o.name}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {/* Isca para robôs: invisível e fora da ordem de tabulação. */}
        <div className="hp" aria-hidden="true">
          <label>
            Não preencha
            <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        {failure && (
          <p role="alert" className="form-alert">
            {failure}
          </p>
        )}

        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Voltar
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending || !guestId} data-autofocus>
            {pending ? 'Enviando…' : 'Confirmar presente'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
