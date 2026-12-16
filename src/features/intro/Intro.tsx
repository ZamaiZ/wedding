import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { siteConfig } from '../../config/site'
import { Backdrop } from './Backdrop'
import { EnvelopeScene } from './EnvelopeScene'
import { FramesScene } from './FramesScene'
import './intro.css'

type Step = 'invite' | 'frames'
const IMAGES = ['/img/frame-davi-640.webp', '/img/frame-nicoly-640.webp', '/img/frame-casal-640.webp']

/** Nome do convidado vindo do link (?para=Maria). Só texto: aparado, sem espaços repetidos e limitado a 40 caracteres. */
export function readGuest(search: string): string {
  const raw = new URLSearchParams(search).get('para') ?? ''
  return raw.replace(/\s+/g, ' ').trim().slice(0, 40)
}

/** Abertura animada: envelope → carta → quadros → lista. "Pular" sempre visível. */
export function Intro({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion() ?? false
  const [step, setStep] = useState<Step>('invite')
  const [guest] = useState(() => readGuest(window.location.search))
  const t = siteConfig.intro

  // Aquece as fotos enquanto o convidado ainda está no envelope.
  useEffect(() => {
    IMAGES.forEach((src) => {
      const img = new Image()
      img.src = src
    })
  }, [])

  return (
    <motion.div className="intro linen" role="region" aria-label="Convite" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.8 } }}>
      <Backdrop reduced={reduced} />
      <button type="button" className="skip" onClick={onDone}>
        {t.skip}
      </button>
      <AnimatePresence mode="wait">
        {step === 'invite' && <EnvelopeScene key="invite" reduced={reduced} guest={guest} onStory={() => setStep('frames')} onDone={onDone} />}
        {step === 'frames' && <FramesScene key="frames" reduced={reduced} onDone={onDone} />}
      </AnimatePresence>
    </motion.div>
  )
}
