import { animate, motion, useMotionValue } from 'motion/react'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { siteConfig } from '../../config/site'
import { Letter } from './Letter'
import { WaxSeal } from './WaxSeal'

// Tempos e curvas da coreografia (segundos). Tudo da abertura do envelope se ajusta aqui.
const EASE_OUT = [0.22, 1, 0.36, 1] as const
const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const
export const T = { lift: 0.42, slide: 1.0, flapDelay: 0.5, flap: 1.0, rise: 1.2, focus: 1.2, revealDelay: 0.5 }
const LETTER_FOCUS_SCALE = 1.22
const ENV_RATIO = 1.4 // altura / largura do envelope (retrato)
const FLAP = 0.44 // fração da altura ocupada pela aba

const wait = (s: number) => new Promise<void>((r) => window.setTimeout(r, s * 1000))

function useEnvelopeWidth() {
  const calc = () => Math.round(Math.min(window.innerWidth * 0.78, 340, window.innerHeight * 0.42))
  const [ew, setEw] = useState(calc)
  useEffect(() => {
    const on = () => setEw(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return ew
}

type Phase = 'closed' | 'opening' | 'letter'

/** Envelope com lacre de cera. O toque solta o lacre, abre a aba, sobe a carta e o envelope sai de foco. */
export function EnvelopeScene({ reduced, guest, onStory, onDone }: { reduced: boolean; guest: string; onStory: () => void; onDone: () => void }) {
  const t = siteConfig.intro
  const { a, b } = siteConfig.couple
  const ew = useEnvelopeWidth()
  const eh = Math.round(ew * ENV_RATIO)
  const sealSize = Math.round(ew * 0.25)
  const [phase, setPhase] = useState<Phase>('closed')
  const [flapBehind, setFlapBehind] = useState(false)
  const [showLetter, setShowLetter] = useState(false)
  const [docked, setDocked] = useState(false)
  const [gone, setGone] = useState(false)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Valores animados (px, exceto onde indicado).
  const sealX = useMotionValue(0)
  const sealY = useMotionValue(0)
  const sealS = useMotionValue(1)
  const sealR = useMotionValue(0)
  const flapRot = useMotionValue(0)
  const letterY = useMotionValue(0)
  const letterS = useMotionValue(1)
  const envY = useMotionValue(0)
  const envO = useMotionValue(1)
  const twineO = useMotionValue(1)

  // Posições (px, a partir do centro do envelope).
  const tip = { x: 0, y: eh * FLAP - eh / 2 }
  const t1 = { x: ew * 0.28, y: eh * 0.39 } // canto do envelope, como no vídeo de referência
  const t2 = { x: ew * 0.49, y: ew * 0.81 } // canto da carta já em foco
  const monogram = `${a[0]}&${b[0]}`

  const open = useCallback(async () => {
    if (phase !== 'closed') return
    setPhase('opening')
    if (reduced) {
      envO.set(0)
      letterS.set(LETTER_FOCUS_SCALE)
      setGone(true)
      setShowLetter(true)
      setDocked(true)
      setPhase('letter')
      return
    }
    const ok = () => alive.current
    // 1. o lacre se solta
    await Promise.all([
      animate(sealS, 1.15, { duration: T.lift, ease: EASE_OUT }),
      animate(sealY, -9, { duration: T.lift, ease: EASE_OUT }),
      animate(sealR, -7, { duration: T.lift, ease: EASE_OUT }),
      animate(twineO, 0, { duration: T.lift + 0.2 }),
    ])
    if (!ok()) return
    // 2. desliza até o canto do envelope; a aba abre em paralelo
    const slide = Promise.all([
      animate(sealX, t1.x - tip.x, { duration: T.slide, ease: EASE_IN_OUT }),
      animate(sealY, t1.y - tip.y, { duration: T.slide, ease: EASE_IN_OUT }),
      animate(sealR, 9, { duration: T.slide, ease: EASE_IN_OUT }),
      animate(sealS, 1, { duration: T.slide, ease: EASE_IN_OUT }),
    ])
    const flap = (async () => {
      await wait(T.flapDelay)
      if (!ok()) return
      window.setTimeout(() => ok() && setFlapBehind(true), (T.flap / 2) * 1000)
      await animate(flapRot, 180, { duration: T.flap, ease: EASE_IN_OUT })
    })()
    await Promise.all([slide, flap])
    if (!ok()) return
    // 3. a carta sobe
    await animate(letterY, -eh * 0.38, { duration: T.rise, ease: EASE_OUT })
    if (!ok()) return
    // 4. envelope sai de foco, carta vai ao centro, lacre pousa no canto da carta
    setPhase('letter')
    window.setTimeout(() => ok() && setShowLetter(true), T.revealDelay * 1000)
    const drop = window.innerHeight * 0.5 + eh
    const hopTo = { x: t2.x - tip.x, y: t2.y - tip.y }
    const peak = Math.min(sealY.get(), hopTo.y) - 46
    await Promise.all([
      animate(envY, drop, { duration: T.focus, ease: [0.6, 0, 0.3, 1] }),
      animate(envO, 0, { duration: 0.5, delay: T.focus * 0.55 }),
      animate(letterY, 0, { duration: T.focus, ease: EASE_OUT }),
      animate(letterS, LETTER_FOCUS_SCALE, { duration: T.focus, ease: EASE_OUT }),
      animate(sealX, hopTo.x, { duration: T.focus, ease: EASE_OUT }),
      animate(sealY, [sealY.get(), peak, hopTo.y], { duration: T.focus, times: [0, 0.42, 1], ease: EASE_OUT }),
      animate(sealR, 0, { duration: T.focus, ease: EASE_OUT }),
      animate(sealS, [1, 1.22, 1], { duration: T.focus, times: [0, 0.45, 1], ease: EASE_OUT }),
    ])
    if (!ok()) return
    setDocked(true)
    setGone(true)
  }, [phase, reduced, eh, ew]) // eslint-disable-line react-hooks/exhaustive-deps

  const stageStyle = { '--ew': `${ew}px`, width: ew, height: eh } as CSSProperties
  const sealBox: CSSProperties = { width: sealSize, height: sealSize, marginLeft: -sealSize / 2, marginTop: -sealSize / 2 }
  // Posição do lacre dentro da carta (a carta cresce, então o tamanho e o deslocamento são divididos pela escala).
  const dockedStyle: CSSProperties = {
    width: sealSize / LETTER_FOCUS_SCALE,
    height: sealSize / LETTER_FOCUS_SCALE,
    left: `calc(50% + ${t2.x / LETTER_FOCUS_SCALE}px)`,
    top: `calc(50% + ${t2.y / LETTER_FOCUS_SCALE}px)`,
  }

  return (
    <motion.div
      className="scene scene-invite"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, y: reduced ? 0 : -24, scale: reduced ? 1 : 0.97, transition: { duration: 0.6, ease: EASE_OUT } }}
      transition={{ duration: reduced ? 0 : 0.9 }}
    >
      <motion.div className="stage" style={stageStyle} initial={reduced ? false : { y: 34, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2, duration: 1.1, ease: EASE_OUT }}>
        {!gone && (
          <>
            <motion.div className="env-shadow" style={{ y: envY, opacity: envO }} />
            <motion.div className="env-back" style={{ y: envY, opacity: envO }} />
            <motion.div className="env-flap" style={{ y: envY, opacity: envO, rotateX: flapRot, originX: 0.5, originY: 0, transformPerspective: 1100, zIndex: flapBehind ? 2 : 5 }}>
              <span className="flap-out" />
              <span className="flap-in" />
            </motion.div>
          </>
        )}

        <Letter
          y={letterY}
          scale={letterS}
          show={showLetter}
          reduced={reduced}
          onStory={onStory}
          onDone={onDone}
          seal={
            docked && (
              <span className="wax-docked" style={dockedStyle}>
                <WaxSeal size={sealSize / LETTER_FOCUS_SCALE} monogram={monogram} />
              </span>
            )
          }
        />

        {!gone && (
          <>
            <motion.div className="env-front" style={{ y: envY, opacity: envO }} onClick={open}>
              <span className="env-to">
                <small>{t.to}</small>
                <strong>{guest || t.guestFallback}</strong>
              </span>
            </motion.div>
            <motion.i className="twine" style={{ y: envY, opacity: twineO, top: `${FLAP * 100}%` }} />
          </>
        )}

        {!docked && (
          <motion.button
            type="button"
            className="seal"
            aria-label="Abrir convite"
            disabled={phase !== 'closed'}
            onClick={open}
            style={{ ...sealBox, top: `${FLAP * 100}%`, x: sealX, y: sealY, scale: sealS, rotate: sealR }}
          >
            {phase === 'closed' && <span className="seal-ring" aria-hidden="true" />}
            <WaxSeal size={sealSize} monogram={monogram} />
          </motion.button>
        )}
      </motion.div>

      <motion.p className="env-hint" initial={{ opacity: 0 }} animate={{ opacity: phase === 'closed' ? 1 : 0 }} transition={{ delay: phase === 'closed' ? 1.2 : 0, duration: 0.8 }}>
        {t.hint}
      </motion.p>
    </motion.div>
  )
}
