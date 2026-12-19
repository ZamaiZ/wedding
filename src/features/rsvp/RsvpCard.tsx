import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { FaCheck } from 'react-icons/fa6'
import { siteConfig } from '../../config/site'
import { type CompanionDraft, validateCompanions } from '../../lib/rsvp'
import { useInviteContext } from '../access/InviteContext'
import { CompanionFields } from './CompanionFields'
import { RsvpFrame } from './RsvpFrame'
import { useSubmitRsvp } from './useSubmitRsvp'

const EASE = [0.22, 1, 0.36, 1] as const
const t = siteConfig.rsvp

type Step = 'ask' | 'name' | 'companions' | 'review' | 'stamp'
type Initial = { repName: string; companions: CompanionDraft[] }

/** Um passo: entra e sai com um deslize curto, e leva o foco para o título (leitor de tela e teclado). */
function StepShell({ id, title, body, reduced, children }: { id: string; title: string; body?: string; reduced: boolean; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <motion.div
      key={id}
      className="rsvp-step"
      initial={reduced ? false : { opacity: 0, x: 22 }}
      animate={{ opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: -22 }}
      transition={{ duration: reduced ? 0.01 : 0.38, ease: EASE }}
    >
      <h1 ref={heading} tabIndex={-1} className="rsvp-title">
        {title}
      </h1>
      {body && <p className="access-text rsvp-lede">{body}</p>}
      {children}
    </motion.div>
  )
}

/** A altura do cartão acompanha o conteúdo do passo (sem saltos quando o passo troca). */
function AutoHeight({ children, reduced }: { children: ReactNode; reduced: boolean }) {
  const inner = useRef<HTMLDivElement>(null)
  const [h, setH] = useState<number | 'auto'>('auto')
  useLayoutEffect(() => {
    const el = inner.current
    if (!el) return
    const ro = new ResizeObserver(() => setH(el.offsetHeight))
    ro.observe(el)
    setH(el.offsetHeight)
    return () => ro.disconnect()
  }, [])
  return (
    <motion.div className="rsvp-height" animate={{ height: h }} initial={false} transition={{ duration: reduced ? 0 : 0.4, ease: EASE }}>
      <div ref={inner}>{children}</div>
    </motion.div>
  )
}

/**
 * Confirmação de presença: um cartão com passos (você vai? → seu nome, só família → vai levar alguém? → conferir) e o lacre que "carimba" no fim.
 * Quem não vai responde num toque. `initial` traz as pessoas já guardadas (quem recusou e mudou de ideia).
 * `onConfirmed` é chamado depois de o servidor aceitar a resposta; o chamador atualiza o convite.
 */
export function RsvpCard({ onConfirmed, initial }: { onConfirmed: () => void; initial?: Initial }) {
  const { state } = useInviteContext()
  const reduced = useReducedMotion() ?? false
  const { submit, pending } = useSubmitRsvp()
  const copy = state.kind === 'family' ? t.family : t.person

  const [step, setStep] = useState<Step>('ask')
  const [repName, setRepName] = useState(initial?.repName ?? '')
  const [bring, setBring] = useState<boolean | null>(initial && initial.companions.length > 0 ? true : null)
  const [drafts, setDrafts] = useState<CompanionDraft[]>(initial?.companions ?? [])
  const [errors, setErrors] = useState<Record<number, 'name' | 'phone'>>({})
  const [nameError, setNameError] = useState(false)
  const [consent, setConsent] = useState(false)
  const [consentError, setConsentError] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const failureText = (reason: string) => t.failure[reason as keyof typeof t.failure] ?? t.failure.error
  const repLabel = state.kind === 'family' ? repName.trim() : state.label

  async function decline() {
    setFailure(null)
    const r = await submit({ going: false, companions: [] })
    if (!r) return
    if (r.ok) return onConfirmed()
    setFailure(failureText(r.reason))
  }

  function goYes() {
    setFailure(null)
    setStep(state.kind === 'family' ? 'name' : 'companions')
  }

  function afterName() {
    if (repName.trim().length < 2) return setNameError(true)
    setNameError(false)
    setStep('companions')
  }

  function chooseBring(yes: boolean) {
    setBring(yes)
    if (!yes) {
      setDrafts([])
      setErrors({})
      return setStep('review')
    }
    if (drafts.length === 0) setDrafts([{ name: '', phone: '' }])
  }

  function afterCompanions() {
    const check = validateCompanions(drafts, state.kind)
    if (!check.ok) return setErrors(check.errors)
    setErrors({})
    setStep('review')
  }

  async function confirm() {
    const check = validateCompanions(drafts, state.kind)
    if (!check.ok) {
      setStep('companions')
      return setErrors(check.errors)
    }
    if (!consent) return setConsentError(true)
    setConsentError(false)
    setFailure(null)
    const r = await submit({ going: true, consent: true, repName: state.kind === 'family' ? repName.trim() : undefined, companions: check.value })
    if (!r) return
    if (!r.ok) return setFailure(failureText(r.reason))
    setStep('stamp')
    timer.current = window.setTimeout(onConfirmed, reduced ? 600 : 1700)
  }

  const people = [repLabel, ...drafts.map((d) => d.name.trim()).filter(Boolean)]

  return (
    <RsvpFrame stamped={step === 'stamp'} label={t.kicker}>
      <AutoHeight reduced={reduced}>
        <AnimatePresence mode="wait" initial={false}>
          {step === 'ask' && (
            <StepShell key="ask" id="ask" title={copy.askTitle.replace('$nome', state.label)} body={copy.askBody} reduced={reduced}>
              <div className="rsvp-choices">
                <button type="button" className="btn btn-primary" onClick={goYes} disabled={pending}>
                  {copy.yes}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => void decline()} disabled={pending}>
                  {pending ? t.sending : copy.no}
                </button>
              </div>
              {failure && (
                <p role="alert" className="form-alert rsvp-alert">
                  {failure}
                </p>
              )}
            </StepShell>
          )}

          {step === 'name' && (
            <StepShell key="name" id="name" title={t.nameTitle} body={t.nameBody} reduced={reduced}>
              <form
                className="rsvp-form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault()
                  afterName()
                }}
              >
                <label>
                  <span>{t.nameLabel}</span>
                  <input type="text" autoComplete="name" autoCapitalize="words" maxLength={100} value={repName} onChange={(e) => setRepName(e.target.value)} aria-invalid={nameError} aria-describedby={nameError ? 'rsvp-name-err' : undefined} />
                </label>
                {nameError && (
                  <small id="rsvp-name-err" className="field-error" role="alert">
                    {t.nameError}
                  </small>
                )}
                <div className="rsvp-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setStep('ask')}>
                    {t.back}
                  </button>
                  <button type="submit" className="btn btn-primary">
                    {t.continue}
                  </button>
                </div>
              </form>
            </StepShell>
          )}

          {step === 'companions' && (
            <StepShell key="companions" id="companions" title={copy.withTitle} body={copy.withBody} reduced={reduced}>
              <div className="rsvp-choices rsvp-choices-row" role="group" aria-label={copy.withTitle}>
                <button type="button" className={`btn ${bring === true ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={bring === true} onClick={() => chooseBring(true)}>
                  {copy.withYes}
                </button>
                <button type="button" className={`btn ${bring === false ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={bring === false} onClick={() => chooseBring(false)}>
                  {copy.withNo}
                </button>
              </div>
              {bring && (
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}>
                  <CompanionFields kind={state.kind} value={drafts} onChange={setDrafts} errors={errors} />
                  <div className="rsvp-actions">
                    <button type="button" className="btn btn-ghost" onClick={() => setStep(state.kind === 'family' ? 'name' : 'ask')}>
                      {t.back}
                    </button>
                    <button type="button" className="btn btn-primary" onClick={afterCompanions}>
                      {t.continue}
                    </button>
                  </div>
                </motion.div>
              )}
              {!bring && (
                <div className="rsvp-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setStep(state.kind === 'family' ? 'name' : 'ask')}>
                    {t.back}
                  </button>
                </div>
              )}
            </StepShell>
          )}

          {step === 'review' && (
            <StepShell key="review" id="review" title={t.reviewTitle} body={t.reviewBody} reduced={reduced}>
              <ul className="rsvp-summary">
                {people.map((name, i) => (
                  <li key={`${name}-${i}`}>
                    <FaCheck aria-hidden="true" /> {name}
                  </li>
                ))}
              </ul>
              {people.length === 1 && <p className="rsvp-alone">{t.reviewAlone}</p>}
              <label className="consent rsvp-consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={consentError} />
                <span>
                  {t.privacyPre}{' '}
                  <a href="/privacidade" target="_blank" rel="noopener">
                    {t.privacyLink}
                  </a>
                  . {siteConfig.privacyRetentionNote}
                </span>
              </label>
              {consentError && (
                <small className="field-error" role="alert">
                  {t.consentError}
                </small>
              )}
              {failure && (
                <p role="alert" className="form-alert rsvp-alert">
                  {failure}
                </p>
              )}
              <div className="rsvp-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setStep('companions')} disabled={pending}>
                  {t.back}
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void confirm()} disabled={pending}>
                  {pending ? t.sending : t.confirm}
                </button>
              </div>
            </StepShell>
          )}

          {step === 'stamp' && (
            <StepShell key="stamp" id="stamp" title={t.stampTitle} body={t.stampBody} reduced={reduced}>
              <span className="rsvp-check" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.25, duration: 0.7, ease: EASE }} />
                </svg>
              </span>
            </StepShell>
          )}
        </AnimatePresence>
      </AutoHeight>
    </RsvpFrame>
  )}
