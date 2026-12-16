import { useRef } from 'react'
import { useFrame, type Bus, type Frame } from './bus'
import type { Layout } from './layout'
import { shadowLayers } from './studio'

export type ShadowPose = { x: number; y: number; rot: number; scale: number; h: number }

/**
 * Sombra fotográfica de um objeto retangular ou redondo: três camadas (contato, média, ambiente) de desfoque fixo.
 * Só `transform` e `opacity` mudam com a altura do objeto, então nada é repintado a cada quadro.
 */
export function Shadow({
  bus,
  L,
  w,
  h,
  radius,
  sigma,
  pose,
  className,
}: {
  bus: Bus
  L: Layout
  w: number
  h: number
  radius: number | string
  sigma: [number, number, number]
  pose: (f: Frame) => ShadowPose | null
  className?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  useFrame(
    bus,
    (f) => {
      const el = root.current
      if (!el) return
      const p = pose(f)
      if (!p) {
        el.style.display = 'none'
        return
      }
      el.style.display = ''
      el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg) scale(${p.scale})`
      const layers = shadowLayers(p.h, L.unit)
      for (let i = 0; i < 3; i++) {
        const c = el.children[i] as HTMLElement
        c.style.transform = `translate(${layers[i].dx / p.scale}px, ${layers[i].dy / p.scale}px) scale(${layers[i].scale})`
        c.style.opacity = String(layers[i].opacity)
      }
    },
    [L, pose],
  )
  return (
    <div ref={root} className={`shadow ${className ?? ''}`} style={{ width: w, height: h, left: -w / 2, top: -h / 2 }} aria-hidden="true">
      {sigma.map((s, i) => (
        <i key={i} style={{ borderRadius: radius, filter: `blur(${s}px)` }} />
      ))}
    </div>
  )
}
