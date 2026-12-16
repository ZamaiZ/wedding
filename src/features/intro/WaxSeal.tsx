import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type Bus, type Frame } from './bus'
import type { Layout } from './layout'
import { Shadow } from './Shadow'
import { bakeSeal } from './seal'

/** Assa o lacre uma vez sem o monograma (para já aparecer) e de novo quando a fonte do monograma estiver pronta. */
function useBakedSeal(canvas: RefObject<HTMLCanvasElement | null>, size: number, monogram: string) {
  useEffect(() => {
    const c = canvas.current
    if (!c) return
    let alive = true
    const px = size * Math.min(window.devicePixelRatio || 1, 3)
    const fontReady = !document.fonts?.check || document.fonts.check('48px "Great Vibes"', monogram)
    bakeSeal(c, px, fontReady ? monogram : '') // sem a fonte, mostra o disco liso em vez de letras trocadas
    if (fontReady) return
    const ready = Promise.race([document.fonts.load('400 48px "Great Vibes"', monogram), new Promise((r) => window.setTimeout(r, 2200))])
    void ready.then(() => {
      if (alive && canvas.current) bakeSeal(canvas.current, px, monogram)
    })
    return () => {
      alive = false
    }
  }, [canvas, size, monogram])
}

/** Lacre de cera pérola decorativo (por exemplo, no aviso de agradecimento). */
export function WaxSeal({ size, monogram }: { size: number; monogram: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useBakedSeal(canvas, size, monogram)
  return <canvas ref={canvas} className="wax" style={{ width: size, height: size, display: 'block' }} aria-hidden="true" />
}

/** O lacre da abertura: por cima do envelope, faz sombra própria e é o botão que abre o convite. */
export function SealButton({
  bus,
  L,
  monogram,
  disabled,
  onOpen,
  idle,
}: {
  bus: Bus
  L: Layout
  monogram: string
  disabled: boolean
  onOpen: () => void
  /** mostra o anel pulsante que chama o toque */
  idle: boolean
}) {
  const btn = useRef<HTMLButtonElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const D = L.sealD
  useBakedSeal(canvas, D, monogram)

  useFrame(
    bus,
    (f) => {
      const b = btn.current
      if (!b) return
      const s = f.s.seal
      // em repouso o lacre cai em pixels inteiros (relevo nítido); em voo, em posições livres
      const rest = f.t <= 0 || f.t >= 1.75
      const x = rest ? Math.round(s.x - D / 2) : s.x - D / 2
      const y = rest ? Math.round(s.y - D / 2) : s.y - D / 2
      b.style.transform = `translate(${x}px, ${y}px) rotate(${s.rot}deg) scale(${s.scale})`
    },
    [D],
  )

  const pose = useMemo(
    () => (f: Frame) => {
      const s = f.s.seal
      return { x: s.x, y: s.y, rot: s.rot, scale: s.scale, h: s.h }
    },
    [],
  )

  return (
    <>
      <Shadow bus={bus} L={L} w={D * 0.94} h={D * 0.94} radius="50%" sigma={[D * 0.025, D * 0.06, D * 0.14]} pose={pose} />
      <button
        ref={btn}
        type="button"
        className="seal"
        aria-label="Abrir convite"
        aria-hidden={disabled || undefined}
        disabled={disabled}
        onClick={onOpen}
        style={{ width: D, height: D }}
      >
        {idle && <span className="seal-ring" aria-hidden="true" />}
        <canvas ref={canvas} className="wax" style={{ width: D, height: D }} aria-hidden="true" />
      </button>
    </>
  )
}
