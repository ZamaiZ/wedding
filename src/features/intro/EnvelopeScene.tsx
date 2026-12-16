import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { siteConfig } from '../../config/site'
import type { Bus } from './bus'
import { EnvelopeBack, EnvelopeFront } from './Envelope'
import type { Layout } from './layout'
import { Letter } from './Letter'
import { clamp, easeOut, lerp } from './math'
import { RibbonCanvas } from './RibbonCanvas'
import { Scenery } from './Scenery'
import { CAMERA, coc } from './studio'
import { TOTAL, type SceneFn } from './timeline'
import { SealButton } from './WaxSeal'

const EASE_OUT = [0.22, 1, 0.36, 1] as const

/** Só em desenvolvimento: `?t=3.4` congela a abertura nesse instante (para conferir cada quadro). */
function readFrozen(): number | null {
  if (!import.meta.env.DEV) return null
  const v = new URLSearchParams(window.location.search).get('t')
  if (v === null) return null
  const n = Number(v)
  return Number.isFinite(n) ? clamp(n, 0, TOTAL) : null
}

type Phase = 'closed' | 'opening' | 'open'

/** Envelope com lacre de cera sobre a mesa. O toque solta o lacre, desata a fita, abre a aba e a carta sobe e vem para o foco. */
export function EnvelopeScene({
  reduced,
  guest,
  L,
  scene,
  bus,
  onStory,
  onDone,
}: {
  reduced: boolean
  guest: string
  L: Layout
  scene: SceneFn
  bus: Bus
  onStory: () => void
  onDone: () => void
}) {
  const t = siteConfig.intro
  const { a, b } = siteConfig.couple
  const frozen = useMemo(readFrozen, [])
  const [phase, setPhase] = useState<Phase>(reduced || frozen !== null ? 'open' : 'closed')
  const startedAt = useRef<number | null>(null)
  const cam = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const front = useRef<HTMLDivElement>(null)

  // Relógio da cena: um laço de quadros publica o estado; cada camada o aplica direto no DOM.
  useEffect(() => {
    let raf = 0
    let finished = false
    const t0 = performance.now()
    const push = (now: number) => {
      const idle = (now - t0) / 1000
      const still = reduced || frozen !== null
      const time = frozen ?? (reduced ? TOTAL : startedAt.current === null ? 0 : clamp((now - startedAt.current) / 1000, 0, TOTAL))
      const arrive = still ? 1 : easeOut(clamp(idle / 1.2))
      bus.publish({ t: time, idle: frozen !== null ? 4 : idle, arrive, s: scene(time) })
      return { time, arrive }
    }
    const tick = (now: number) => {
      const { time } = push(now)
      if (time >= TOTAL) {
        if (!finished) {
          finished = true
          setPhase('open')
        }
        return
      }
      raf = requestAnimationFrame(tick)
    }
    if (reduced || frozen !== null) push(performance.now())
    else raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [bus, scene, reduced, frozen])

  // Câmera: desce com o palco; o foco da lente desfoca o envelope por uma fórmula só.
  useEffect(
    () =>
      bus.subscribe((f) => {
        const { s, arrive } = f
        const done = f.t >= TOTAL
        if (cam.current) cam.current.style.transform = `translate(0, ${done ? Math.round(s.camY) : s.camY}px)`
        if (stage.current) {
          stage.current.style.opacity = String(arrive)
          stage.current.style.transform = `translate(0, ${((1 - arrive) * 34).toFixed(2)}px) rotate(${s.tilt.toFixed(3)}deg)`
        }
        const blur = coc(CAMERA.zSubject, lerp(CAMERA.arriveFocus, s.focus, arrive)) * L.lens
        const parts = [blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : '', s.envDim < 0.995 ? `brightness(${s.envDim.toFixed(3)})` : '']
        const filter = parts.filter(Boolean).join(' ') || 'none'
        if (back.current) back.current.style.filter = filter
        if (front.current) front.current.style.filter = filter
      }),
    [bus, L.lens],
  )

  // Ao terminar, quem usa o teclado cai direto no botão principal.
  useEffect(() => {
    if (phase !== 'open' || reduced) return
    const active = document.activeElement
    if (active && active !== document.body && !active.classList.contains('seal')) return
    document.querySelector<HTMLElement>('.letter [data-autofocus]')?.focus({ preventScroll: true })
  }, [phase, reduced])

  const open = () => {
    if (startedAt.current !== null || phase !== 'closed') return
    startedAt.current = performance.now()
    setPhase('opening')
  }

  const stageStyle = { left: (L.vw - L.ew) / 2, top: (L.vh - L.eh) / 2, width: L.ew, height: L.eh, '--ew': `${L.ew}px` } as CSSProperties
  return (
    <motion.div
      className={`scene-invite ${phase === 'opening' ? 'is-moving' : ''}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6, ease: EASE_OUT } }}
      transition={{ duration: reduced ? 0 : 0.5 }}
    >
      <div ref={cam} className="cam">
        <div ref={stage} className="stage" style={stageStyle}>
          <div ref={back} className="grp grp-back">
            <EnvelopeBack bus={bus} L={L} />
          </div>
          <Letter bus={bus} L={L} interactive={phase === 'open'} onStory={onStory} onDone={onDone} />
          <div ref={front} className={`grp grp-front ${phase === 'closed' ? 'is-closed' : ''}`} onClick={open}>
            <EnvelopeFront bus={bus} L={L} to={t.to} name={guest || t.guestFallback} />
            <RibbonCanvas bus={bus} L={L} />
            <SealButton bus={bus} L={L} monogram={`${a[0]}&${b[0]}`} disabled={phase !== 'closed'} onOpen={open} idle={phase === 'closed'} />
          </div>
        </div>
      </div>
      <div className="scene-front" aria-hidden="true">
        <Scenery bus={bus} L={L} side="front" />
      </div>
      <p className={`env-hint ${phase === 'closed' ? 'is-shown' : ''}`}>{t.hint}</p>
    </motion.div>
  )
}
