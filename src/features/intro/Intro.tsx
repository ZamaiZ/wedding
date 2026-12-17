import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { siteConfig } from '../../config/site'
import { Backdrop } from './Backdrop'
import { createBus } from './bus'
import { EnvelopeScene } from './EnvelopeScene'
import { FramesScene } from './FramesScene'
import { useIntroLayout } from './layout'
import { SCENERY_FILES } from './Scenery'
import { LIGHT } from './studio'
import { makeScene } from './timeline'
import './intro.css'

type Step = 'invite' | 'frames'
const IMAGES = ['/img/frame-davi-640.webp', '/img/frame-nicoly-640.webp', '/img/frame-casal-640.webp']

/** Nome do convidado vindo de um link antigo (?para=Maria). Só texto: aparado, sem espaços repetidos e limitado a 60 caracteres. */
export function readGuest(search: string): string {
  const raw = new URLSearchParams(search).get('para') ?? ''
  return raw.replace(/\s+/g, ' ').trim().slice(0, 60)
}

/** Abertura animada: envelope → carta → quadros → lista. "Pular" sempre visível. `guest` é o texto do convite ("Para: …"). */
export function Intro({ onDone, guest = '', replay = false }: { onDone: () => void; guest?: string; replay?: boolean }) {
  const systemReduced = useReducedMotion() ?? false
  // Só em desenvolvimento: `?reduced=1` força o movimento reduzido para conferir esse caminho.
  const reduced = systemReduced || (import.meta.env.DEV && new URLSearchParams(window.location.search).get('reduced') === '1')
  const [step, setStep] = useState<Step>('invite')
  // Voltando (da lista ou dos quadros): a carta aparece pronta e a abertura toca ao contrário até o lacre.
  const [rewind, setRewind] = useState(replay)
  const t = siteConfig.intro
  const L = useIntroLayout()
  const scene = useMemo(() => makeScene(L), [L])
  const bus = useMemo(createBus, [])

  // Aquece as fotos (e o resto do cenário) enquanto o convidado ainda está no envelope.
  useEffect(() => {
    ;[...IMAGES, ...SCENERY_FILES].forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }, [])

  return (
    <motion.div
      className={`intro linen ${reduced ? 'is-reduced' : ''}`}
      role="region"
      aria-label="Convite"
      style={{ '--shadow-rgb': LIGHT.shadowRgb } as CSSProperties}
      initial={{ opacity: replay ? 0 : 1 }}
      animate={{ opacity: 1, transition: { duration: 0.7 } }}
      exit={{ opacity: 0, transition: { duration: 0.8 } }}
    >
      <Backdrop bus={bus} L={L} camMax={scene.camMax} />
      <button type="button" className="skip" onClick={onDone}>
        {t.skip}
      </button>
      <AnimatePresence mode="wait">
        {step === 'invite' && <EnvelopeScene key="invite" reduced={reduced} guest={guest} L={L} scene={scene} bus={bus} rewind={rewind} onStory={() => setStep('frames')} onDone={onDone} />}
        {step === 'frames' && (
          <FramesScene
            key="frames"
            reduced={reduced}
            onDone={onDone}
            onBack={() => {
              setRewind(true)
              setStep('invite')
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  )
}
