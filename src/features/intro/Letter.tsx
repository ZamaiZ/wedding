import { motion, type MotionValue } from 'motion/react'
import { useMemo, type ReactNode } from 'react'
import { siteConfig } from '../../config/site'
import { SprigArt } from './Backdrop'
import { buildSprig } from './sprig'

const EASE = [0.22, 1, 0.36, 1] as const
const container = { hidden: {}, show: { transition: { staggerChildren: 0.13, delayChildren: 0.15 } } }
const item = {
  hidden: { opacity: 0, y: 12, filter: 'blur(3px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.9, ease: EASE } },
}

/** Carta do convite: papel com borda recortada (scallop), conteúdo que entra em sequência e dois botões. */
export function Letter({
  y,
  scale,
  show,
  reduced,
  onStory,
  onDone,
  seal,
}: {
  y: MotionValue<number>
  scale: MotionValue<number>
  show: boolean
  reduced: boolean
  onStory: () => void
  onDone: () => void
  seal: ReactNode
}) {
  const t = siteConfig.intro
  const { a, b } = siteConfig.couple
  const sprig = useMemo(() => buildSprig(41, 9), [])

  return (
    <motion.div className="letter" style={{ y, scale }}>
      <div className="letter-shadow">
        <div className="letter-paper">
          <span className="letter-frame" />
          <SprigArt sprig={sprig} className="letter-sprig" stroke="var(--gold)" delay={show ? 0.5 : 99} duration={2.8} />
          <motion.div className="letter-content" variants={container} initial={reduced ? 'show' : 'hidden'} animate={show ? 'show' : 'hidden'}>
            <motion.span variants={item} className="monogram">
              {a[0]}&amp;{b[0]}
            </motion.span>
            <motion.span variants={item} className="kicker">
              {t.letterKicker}
            </motion.span>
            <motion.h1 variants={item} className="names">
              {a} <i>&amp;</i> {b}
            </motion.h1>
            <motion.span variants={item} className="flourish" aria-hidden="true">
              <svg viewBox="0 0 120 10" width="120" height="10" fill="none" stroke="currentColor" strokeWidth="0.8">
                <path d="M2 5h42M76 5h42" />
                <path d="M60 1l4 4-4 4-4-4z" fill="currentColor" stroke="none" />
                <circle cx="48" cy="5" r="1.2" fill="currentColor" stroke="none" />
                <circle cx="72" cy="5" r="1.2" fill="currentColor" stroke="none" />
              </svg>
            </motion.span>
            <motion.span variants={item} className="date">
              {siteConfig.dateLabel}
            </motion.span>
            <motion.p variants={item} className="note">
              {t.letterNote}
            </motion.p>
            <motion.div variants={item} className="letter-actions">
              <button type="button" className="lbtn lbtn-solid" onClick={onStory} tabIndex={show ? 0 : -1}>
                {t.story}
              </button>
              <button type="button" className="lbtn lbtn-line" onClick={onDone} tabIndex={show ? 0 : -1} data-autofocus>
                {t.list}
              </button>
            </motion.div>
          </motion.div>
        </div>
      </div>
      {seal}
    </motion.div>
  )
}
