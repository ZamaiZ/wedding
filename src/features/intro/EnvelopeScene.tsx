import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { siteConfig } from '../../config/site'
import { BackButton } from './BackButton'
import type { Bus } from './bus'
import { EnvelopeBack, EnvelopeFront } from './Envelope'
import { FramesWarmup } from './FramesScene'
import type { Layout } from './layout'
import { Letter } from './Letter'
import { clamp, easeInOut, easeOut, lerp } from './math'
import { RibbonCanvas } from './RibbonCanvas'
import { CAMERA, coc } from './studio'
import { TOTAL, type SceneFn } from './timeline'
import { SealButton } from './WaxSeal'

const EASE_OUT = [0.22, 1, 0.36, 1] as const

/** Duração (s) do rewind: a abertura de trás para frente, mais ágil que a ida. */
const REWIND_S = 3
/** Pausa (s) desde a montagem: a carta dissolve para a tela (~0,7 s) e fica ~0,4 s parada antes do rewind começar (vindo da lista ou dos quadros). */
const REWIND_PAUSE_S = 1.1
/** Mistura de linear com ease-in-out: o começo e o fim (o lacre assentando) respiram, o meio corre. */
const warp = (u: number) => lerp(u, easeInOut(u), 0.35)

/** Só em desenvolvimento: `?t=3.4` congela a abertura nesse instante (para conferir cada quadro). */
function readFrozen(): number | null {
  if (!import.meta.env.DEV) return null
  const v = new URLSearchParams(window.location.search).get('t')
  if (v === null) return null
  const n = Number(v)
  return Number.isFinite(n) ? clamp(n, 0, TOTAL) : null
}

type Phase = 'closed' | 'opening' | 'open' | 'closing'
type Mode = 'idle' | 'fwd' | 'rev'

/**
 * Envelope com lacre de cera sobre a mesa. O toque solta o lacre, desata a fita, abre a aba e a carta sobe e vem para o foco.
 * "Voltar ao início" toca a mesma coreografia ao contrário: a carta volta ao bolso, a aba fecha, a fita ata e o lacre sela.
 * Com `rewind`, a cena já nasce com a carta pronta e inicia esse retorno sozinha (vindo dos quadros ou da lista).
 */
export function EnvelopeScene({
  reduced,
  guest,
  L,
  scene,
  bus,
  rewind,
  onStory,
  onDone,
}: {
  reduced: boolean
  guest: string
  L: Layout
  scene: SceneFn
  bus: Bus
  rewind: boolean
  onStory: () => void
  onDone: () => void
}) {
  const t = siteConfig.intro
  const { a, b } = siteConfig.couple
  const frozen = useMemo(readFrozen, [])
  // Parada em 0 (envelope fechado) ou em TOTAL (carta pronta). Em movimento reduzido não há deslocamento: só os dois extremos.
  const startT = frozen ?? (rewind ? (reduced ? 0 : TOTAL) : reduced ? TOTAL : 0)
  const [phase, setPhase] = useState<Phase>(startT >= TOTAL ? 'open' : 'closed')
  const clock = useRef({ mode: 'idle' as Mode, t: startT, tau: 0 })
  const kick = useRef<() => void>(() => {})
  const prevPhase = useRef(phase)
  const cam = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLDivElement>(null)
  const front = useRef<HTMLDivElement>(null)

  // Relógio da cena: um laço de quadros avança `t` (para frente ao abrir, para trás ao voltar), publica o estado e cada camada o aplica no DOM.
  useEffect(() => {
    const c = clock.current
    const still = reduced || frozen !== null
    const born = performance.now()
    let last = born
    let raf = 0
    const publish = (now: number) => {
      const idle = (now - born) / 1000
      const arrive = still || rewind ? 1 : easeOut(clamp(idle / 1.2))
      bus.publish({ t: c.t, idle: frozen !== null ? 4 : idle, arrive, s: scene(c.t) })
    }
    const tick = (now: number) => {
      raf = 0
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (c.mode === 'fwd') {
        c.t = Math.min(TOTAL, c.t + dt)
        if (c.t >= TOTAL) {
          c.mode = 'idle'
          setPhase('open')
        }
      } else if (c.mode === 'rev') {
        c.tau = Math.min(1, c.tau + dt / REWIND_S)
        c.t = TOTAL * (1 - warp(c.tau))
        if (c.tau >= 1) {
          c.t = 0
          c.mode = 'idle'
          setPhase('closed')
        }
      }
      publish(now)
      // parada com a carta pronta não precisa de laço; fechada, o laço segue (a fita e o anel do lacre respiram)
      if (!still && (c.mode !== 'idle' || c.t < TOTAL)) raf = requestAnimationFrame(tick)
    }
    kick.current = () => {
      if (raf) return
      last = performance.now()
      raf = requestAnimationFrame(tick)
    }
    publish(performance.now())
    if (!still && (c.mode !== 'idle' || c.t < TOTAL)) kick.current()
    return () => cancelAnimationFrame(raf)
  }, [bus, scene, reduced, frozen, rewind])

  const open = () => {
    const c = clock.current
    if (phase !== 'closed' || c.mode !== 'idle') return
    if (reduced) {
      c.t = TOTAL
      setPhase('open')
    } else {
      c.mode = 'fwd'
      setPhase('opening')
    }
    kick.current()
  }

  const close = () => {
    const c = clock.current
    if (phase !== 'open' || c.mode !== 'idle') return
    if (reduced) {
      c.t = 0
      setPhase('closed')
    } else {
      c.mode = 'rev'
      c.tau = 0
      setPhase('closing')
    }
    kick.current()
  }

  // Vindo dos quadros ou da lista: a carta aparece pronta, uma pausa, e o rewind começa.
  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    if (!rewind || reduced) return
    const id = window.setTimeout(() => closeRef.current(), REWIND_PAUSE_S * 1000)
    return () => window.clearTimeout(id)
  }, [rewind, reduced])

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

  // Foco para quem usa o teclado: carta pronta → botão principal; envelope selado de novo → o lacre, para reabrir.
  useEffect(() => {
    const before = prevPhase.current
    prevPhase.current = phase
    const active = document.activeElement
    const free = !active || active === document.body || active.classList.contains('seal') || active.classList.contains('back-intro')
    if (phase === 'open' && !reduced && free) document.querySelector<HTMLElement>('.letter [data-autofocus]')?.focus({ preventScroll: true })
    if (phase === 'closed' && (before === 'closing' || (rewind && reduced))) document.querySelector<HTMLElement>('.seal')?.focus({ preventScroll: true })
  }, [phase, reduced, rewind])

  const moving = phase === 'opening' || phase === 'closing'
  const stageStyle = { left: (L.vw - L.ew) / 2, top: (L.vh - L.eh) / 2, width: L.ew, height: L.eh, '--ew': `${L.ew}px` } as CSSProperties
  return (
    <motion.div
      className={`scene-invite ${moving ? 'is-moving' : ''}`}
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
      {phase === 'open' && !reduced && !rewind && <FramesWarmup />}
      {phase === 'open' && <BackButton className="is-floating" onClick={close} />}
      <p className={`env-hint ${phase === 'closed' ? 'is-shown' : ''}`}>{t.hint}</p>
    </motion.div>
  )
}

