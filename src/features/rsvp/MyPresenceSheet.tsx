import { useMemo, useState, type FormEvent } from 'react'
import { FaXmark } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { siteConfig } from '../../config/site'
import { validateCompanions, type CompanionDraft } from '../../lib/rsvp'
import { maskPhone } from '../../lib/phone'
import { useInviteContext } from '../access/InviteContext'
import { CompanionFields } from './CompanionFields'
import { GiftsDecision } from './GiftsDecision'
import { useSubmitRsvp } from './useSubmitRsvp'
import './rsvp.css'

const t = siteConfig.rsvp
const FAILURE: Record<string, string> = { ...t.failure }

/** "Minha presença": folha para quem já confirmou ajustar as pessoas, ver os presentes ou desistir. */
export function MyPresenceSheet({ onClose }: { onClose: () => void }) {
  const { state, refresh } = useInviteContext()
  const { submit, pending } = useSubmitRsvp()
  const rep = state.guests.find((g) => g.isRep)
  const [repName, setRepName] = useState(rep?.name ?? '')
  const [drafts, setDrafts] = useState<CompanionDraft[]>(() =>
    state.guests.filter((g) => !g.isRep).map((g) => ({ id: g.id, name: g.name, phone: g.phone ? maskPhone(g.phone.slice(2)) : '' })),
  )
  const [errors, setErrors] = useState<Record<number, 'name' | 'phone'>>({})
  const [repError, setRepError] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [decision, setDecision] = useState<number | null>(null)

  const multi = state.guests.length > 1
  // Quem sai da lista de acompanhantes e tinha dado presentes: os presentes passam para o representante.
  const removedWithGifts = useMemo(() => {
    const kept = new Set(drafts.map((d) => d.id).filter(Boolean))
    const gone = state.guests.filter((g) => !g.isRep && !kept.has(g.id))
    return gone.filter((g) => state.gifts.some((x) => x.guestId === g.id)).map((g) => g.name)
  }, [drafts, state.guests, state.gifts])

  async function save(e: FormEvent) {
    e.preventDefault()
    setMessage(null)
    const name = repName.replace(/\s+/g, ' ').trim()
    const repBad = state.kind === 'family' && (name.length < 2 || name.length > 100)
    const check = validateCompanions(drafts, state.kind)
    setRepError(repBad)
    setErrors(check.ok ? {} : check.errors)
    if (repBad || !check.ok) return
    const r = await submit({ going: true, consent: true, repName: state.kind === 'family' ? name : undefined, companions: check.value })
    if (!r) return
    if (r.ok) {
      await refresh()
      setMessage({ tone: 'ok', text: t.sheet.saved })
      return
    }
    setMessage({ tone: 'error', text: FAILURE[r.reason] ?? t.failure.error })
  }

  async function decline(releaseGifts?: boolean) {
    setMessage(null)
    const r = await submit({ going: false, companions: [], ...(releaseGifts === undefined ? {} : { releaseGifts }) })
    if (!r) return
    if (r.ok) {
      setDecision(null)
      await refresh() // a tela vira a de recusa e esta folha sai junto
      return
    }
    if (r.reason === 'gifts_decision') {
      setDecision(r.count) // estado velho: o servidor sabe de presentes que a tela não sabia
      return
    }
    setDecision(null)
    setMessage({ tone: 'error', text: FAILURE[r.reason] ?? t.failure.error })
  }

  const onNotGoing = () => (state.gifts.length > 0 ? setDecision(state.gifts.length) : void decline())

  return (
    <>
      <Modal onClose={onClose} labelledBy="sheet-title" className="presence-sheet" closeOnBackdrop={!pending}>
        <button type="button" className="modal-close" aria-label={t.sheet.close} onClick={onClose}>
          <FaXmark aria-hidden="true" />
        </button>
        <h2 id="sheet-title">{t.sheet.title}</h2>
        <p className="sheet-lede">{t.sheet.body}</p>

        <form className="rsvp-form sheet-form" onSubmit={save} noValidate>
          <h3 className="sheet-sub">{t.sheet.peopleTitle}</h3>
          {state.kind === 'family' ? (
            <label>
              <span>{t.sheet.repLabel}</span>
              <input type="text" autoComplete="off" autoCapitalize="words" maxLength={100} value={repName} onChange={(e) => setRepName(e.target.value)} aria-invalid={repError} />
              {repError && (
                <small className="field-error" role="alert">
                  {t.nameError}
                </small>
              )}
            </label>
          ) : (
            <p className="sheet-rep">{rep?.name ?? state.label}</p>
          )}
          <CompanionFields kind={state.kind} value={drafts} onChange={setDrafts} errors={errors} />
          {removedWithGifts.length > 0 && <p className="sheet-warn">{t.sheet.removeWarn.replace('$nomes', removedWithGifts.join(', ')).replace('$rep', rep?.name ?? state.label)}</p>}
          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? t.sheet.saving : t.sheet.save}
          </button>
          <p className={message ? `sheet-msg is-${message.tone}` : 'sheet-msg'} role="status">
            {message?.text}
          </p>
        </form>

        <section className="sheet-gifts" aria-labelledby="sheet-gifts-title">
          <h3 id="sheet-gifts-title" className="sheet-sub">
            {t.sheet.giftsTitle}
          </h3>
          {state.gifts.length === 0 ? (
            <p className="sheet-empty">{t.sheet.giftsNone}</p>
          ) : (
            <ul>
              {state.gifts.map((g) => (
                <li key={g.reservationId}>
                  <span>{g.title}</span>
                  {multi && <em>{t.sheet.giftBy.replace('$nome', g.guestName)}</em>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <button type="button" className="btn btn-link sheet-out" disabled={pending} onClick={onNotGoing}>
          {t.sheet.notGoing}
        </button>
      </Modal>
      {decision !== null && <GiftsDecision count={decision} pending={pending} onKeep={() => void decline(false)} onRelease={() => void decline(true)} onCancel={() => setDecision(null)} />}
    </>
  )
}
