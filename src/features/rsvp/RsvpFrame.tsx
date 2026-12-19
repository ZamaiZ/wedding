import { motion, useReducedMotion } from 'motion/react'
import type { ReactNode } from 'react'
import { siteConfig } from '../../config/site'
import { AccessBackdrop } from '../access/AccessBackdrop'
import { WaxSeal } from '../intro/WaxSeal'
import '../access/access.css'
import './rsvp.css'

const EASE = [0.22, 1, 0.36, 1] as const
const monogram = `${siteConfig.couple.a[0]}&${siteConfig.couple.b[0]}`

/** Moldura da confirmação: mesa de reboco, cartão de papel com cantos e lacre, e o rodapé dos noivos. `stamped` faz o lacre cair de novo, como um carimbo. */
export function RsvpFrame({ stamped = false, children, label }: { stamped?: boolean; children: ReactNode; label: string }) {
  const reduced = useReducedMotion() ?? false
  return (
    <main className="access rsvp" aria-label={label}>
      <AccessBackdrop />
      <div className="access-tilt rsvp-tilt">
        <motion.section
          className="access-card rsvp-card"
          initial={reduced ? false : { opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <i className="access-corner c-tl" aria-hidden="true" />
          <i className="access-corner c-tr" aria-hidden="true" />
          <i className="access-corner c-bl" aria-hidden="true" />
          <i className="access-corner c-br" aria-hidden="true" />
          <span className="access-sheen" aria-hidden="true" />

          <motion.div
            className="access-seal"
            key={stamped ? 'stamped' : 'seal'}
            initial={reduced ? false : stamped ? { scale: 1.5, y: -30, rotate: -10, opacity: 0.4 } : { opacity: 0, y: -40, scale: 1.4, rotate: -14 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: stamped ? 13 : 17, mass: 0.9, delay: stamped ? 0 : 0.35 }}
          >
            <span className="access-ring" aria-hidden="true" />
            <WaxSeal size={88} monogram={monogram} />
          </motion.div>

          <p className="access-kicker rsvp-kicker">{siteConfig.rsvp.kicker}</p>
          {children}
          <p className="access-foot rsvp-foot">
            {siteConfig.couple.a} &amp; {siteConfig.couple.b} <span aria-hidden="true">·</span> {siteConfig.dateLabel}
          </p>
        </motion.section>
      </div>
    </main>
  )
}
