import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { siteConfig } from '../../config/site'
import { BackButton } from './BackButton'
import { OrnateFrame } from './OrnateFrame'

const EASE = [0.22, 1, 0.36, 1] as const
export const FRAME_HOLD_MS = 3800

type Step = 'davi' | 'nicoly' | 'casal'
const ORDER: Step[] = ['davi', 'nicoly', 'casal']

export const photo = (name: string) => ({
  src: `/img/frame-${name}-1080.webp`,
  srcSet: `/img/frame-${name}-640.webp 640w, /img/frame-${name}-1080.webp 1080w`,
})

/**
 * Desenha os três quadros quase invisíveis enquanto a carta está parada: a placa de vídeo compila os efeitos (moldura, grão,
 * reflexo) e as fotos são decodificadas antes, e não no instante em que o primeiro quadro aparece (travava até 0,5 s).
 */
export function FramesWarmup() {
  const { a, b } = siteConfig.couple
  const [done, setDone] = useState(false)
  useEffect(() => {
    const id = window.setTimeout(() => setDone(true), 4000)
    return () => window.clearTimeout(id)
  }, [])
  if (done) return null
  return (
    <div className="scene frames-warmup" aria-hidden="true" inert>
      {ORDER.map((name) => (
        <OrnateFrame key={name} {...photo(name)} alt="" label={name === 'davi' ? a : name === 'nicoly' ? b : `${a} & ${b}`} />
      ))}
    </div>
  )
}

/** Os quadros se penduram um de cada vez (Davi, Nicoly) e por fim o dos dois juntos, com o convite para a lista. */
export function FramesScene({ reduced, onDone, onBack }: { reduced: boolean; onDone: () => void; onBack: () => void }) {
  const t = siteConfig.intro
  const { a, b } = siteConfig.couple
  const [step, setStep] = useState<Step>(reduced ? 'casal' : 'davi')
  const last = step === 'casal'

  useEffect(() => {
    if (reduced || last) return
    const id = window.setTimeout(() => setStep(ORDER[ORDER.indexOf(step) + 1]), FRAME_HOLD_MS)
    return () => window.clearTimeout(id)
  }, [step, last, reduced])

  const advance = () => setStep(ORDER[Math.min(ORDER.indexOf(step) + 1, ORDER.length - 1)])

  const data = {
    davi: { ...photo('davi'), alt: `${a} criança, de terno bege`, label: a, line: t.framesDavi },
    nicoly: { ...photo('nicoly'), alt: `${b} criança, de vestido de festa`, label: b, line: t.framesNicoly },
    casal: { ...photo('casal'), alt: `${a} e ${b} crianças, de mãos dadas na festa`, label: `${a} & ${b}`, line: t.framesCoupleKicker },
  }[step]

  return (
    <motion.div className="scene scene-frames" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.8 }}>
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          className="frame-slot"
          initial={reduced ? false : { opacity: 0, y: -50 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0, y: -26, transition: { duration: 0.55, ease: [0.5, 0, 0.75, 0] } }}
          transition={{ duration: 1, ease: EASE }}
        >
          <motion.p className="frame-line" initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.9, ease: EASE }}>
            {data.line}
          </motion.p>
          {/* pêndulo: o quadro balança no prego e assenta */}
          <motion.div
            className="swing"
            initial={reduced ? false : { rotate: 7 }}
            animate={{ rotate: reduced ? 0 : [7, -4.5, 2.6, -1.4, 0.6, 0] }}
            transition={{ duration: 3, ease: 'easeInOut', times: [0, 0.2, 0.42, 0.62, 0.82, 1] }}
          >
            <OrnateFrame src={data.src} srcSet={data.srcSet} alt={data.alt} label={data.label} shine={!reduced} />
          </motion.div>
          {last && (
            <div className="frame-final">
              <motion.span className="when" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.9 }}>
                {siteConfig.dateLabel}
              </motion.span>
              <motion.p className="frame-note" initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.9, ease: EASE }}>
                {t.framesNote}
              </motion.p>
              <motion.button type="button" className="btn btn-primary" onClick={onDone} initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.8, ease: EASE }} data-autofocus>
                {t.cta}
              </motion.button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      <BackButton className="is-floating" onClick={onBack} />

      {!last && (
        <button type="button" className="next" onClick={advance}>
          {t.next}
        </button>
      )}
    </motion.div>
  )
}
