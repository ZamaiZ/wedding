import { motion, useReducedMotion, type Variants } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { siteConfig } from '../../config/site'
import { WaxSeal } from '../intro/WaxSeal'
import { AccessBackdrop } from './AccessBackdrop'
import './access.css'

const EASE = [0.22, 1, 0.36, 1] as const
const monogram = `${siteConfig.couple.a[0]}&${siteConfig.couple.b[0]}`

type Reason = 'none' | 'invalid' | 'offline'

const lines: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE } },
}

/**
 * Página de acesso: o site só abre com um link de convite válido.
 * Aparece sem link (`none`), com link que não existe (`invalid`) ou sem conexão (`offline`, com "Tentar de novo").
 */
export function AccessPage({ reason, onRetry }: { reason: Reason; onRetry?: () => void }) {
  const t = siteConfig.access
  const reduced = useReducedMotion() ?? false
  const root = useRef<HTMLElement>(null)

  // Paralaxe fina só com mouse: o cartão inclina um pouco e as plantas se deslocam. Só variáveis CSS (a transição fica no CSS).
  useEffect(() => {
    const el = root.current
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return
    let raf = 0
    const set = (x: number, y: number) => {
      el.style.setProperty('--px', x.toFixed(3))
      el.style.setProperty('--py', y.toFixed(3))
    }
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1))
    }
    const onLeave = () => {
      cancelAnimationFrame(raf)
      set(0, 0)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
    }
  }, [reduced])

  const title = reason === 'invalid' ? t.invalidTitle : reason === 'offline' ? t.offlineTitle : t.title
  const body = reason === 'invalid' ? t.invalidBody : reason === 'offline' ? t.offlineBody : t.body
  const note = reason === 'none' ? t.note : null

  const hidden = reduced ? false : 'hidden'
  return (
    <main className="access" ref={root} data-reason={reason}>
      <AccessBackdrop />

      <motion.div className="access-tilt" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}>
        <motion.section
          className="access-card"
          aria-labelledby="access-title"
          initial={reduced ? false : { opacity: 0, y: 34 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 1.15, ease: EASE }}
        >
          <i className="access-corner c-tl" aria-hidden="true" />
          <i className="access-corner c-tr" aria-hidden="true" />
          <i className="access-corner c-bl" aria-hidden="true" />
          <i className="access-corner c-br" aria-hidden="true" />
          <span className="access-sheen" aria-hidden="true" />

          <motion.div
            className="access-seal"
            initial={reduced ? false : { opacity: 0, y: -52, scale: 1.45, rotate: -16 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            transition={{ delay: 0.95, type: 'spring', stiffness: 230, damping: 17, mass: 0.9 }}
          >
            <span className="access-burst" aria-hidden="true" />
            <span className="access-ring" aria-hidden="true" />
            <WaxSeal size={88} monogram={monogram} />
          </motion.div>

          <motion.div className="access-body" initial={hidden} animate="show" transition={{ delayChildren: 1.35, staggerChildren: 0.13 }} aria-live="polite">
            <motion.p className="access-kicker" variants={lines}>
              {t.kicker}
            </motion.p>
            <motion.h1 id="access-title" variants={lines}>
              {title}
            </motion.h1>
            <motion.span className="access-flourish" variants={lines} aria-hidden="true">
              <svg viewBox="0 0 120 10" width="120" height="10" fill="none" stroke="currentColor" strokeWidth="0.8">
                <motion.path d="M2 5h42M76 5h42" initial={reduced ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 1.6, duration: 1.1, ease: EASE }} />
                <motion.path
                  d="M60 1l4 4-4 4-4-4z"
                  fill="currentColor"
                  stroke="none"
                  initial={reduced ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  style={{ transformOrigin: '60px 5px' }}
                  transition={{ delay: 1.75, duration: 0.7, ease: EASE }}
                />
              </svg>
            </motion.span>
            <motion.p className="access-text" variants={lines}>
              {body}
            </motion.p>
            {note && (
              <motion.p className="access-note" variants={lines}>
                {note}
              </motion.p>
            )}
            {reason === 'offline' && onRetry && (
              <motion.button type="button" className="btn btn-primary access-retry" variants={lines} onClick={onRetry} data-autofocus>
                {t.retry}
              </motion.button>
            )}
            <motion.p className="access-foot" variants={lines}>
              {siteConfig.couple.a} &amp; {siteConfig.couple.b} <span aria-hidden="true">·</span> {siteConfig.dateLabel}
            </motion.p>
          </motion.div>
        </motion.section>
      </motion.div>
    </main>
  )
}

/** Enquanto o convite é conferido: só o linho e, se demorar, o lacre respirando. Respostas rápidas não piscam nada. */
export function AccessChecking() {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setLate(true), 350)
    return () => window.clearTimeout(id)
  }, [])
  return (
    <main className="access access-checking" role="status" aria-label={siteConfig.access.checking}>
      {late && (
        <div className="access-wait">
          <span className="access-ring" aria-hidden="true" />
          <WaxSeal size={72} monogram={monogram} />
        </div>
      )}
    </main>
  )
}
