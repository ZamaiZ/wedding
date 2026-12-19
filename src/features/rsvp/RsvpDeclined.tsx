import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { siteConfig } from '../../config/site'
import { RsvpFrame } from './RsvpFrame'

const EASE = [0.22, 1, 0.36, 1] as const
const t = siteConfig.rsvp.declined

/** Quem respondeu "não vou": uma despedida gentil e a porta aberta para mudar de ideia. */
export function RsvpDeclined({ onChangeMind }: { onChangeMind: () => void }) {
  const reduced = useReducedMotion() ?? false
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <RsvpFrame label={t.title}>
      <motion.div className="rsvp-step" initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduced ? 0 : 0.5, duration: 0.7, ease: EASE }}>
        <h1 ref={heading} tabIndex={-1} className="rsvp-title">
          {t.title}
        </h1>
        <p className="access-text rsvp-lede">{t.body}</p>
        <div className="rsvp-choices">
          <button type="button" className="btn btn-primary" onClick={onChangeMind}>
            {t.change}
          </button>
        </div>
      </motion.div>
    </RsvpFrame>
  )
}
