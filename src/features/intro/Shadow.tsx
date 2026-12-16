import { useLayoutEffect, useRef } from 'react'
import { useFrame, type Bus, type Frame } from './bus'
import type { Layout } from './layout'
import { LIGHT, shadowLayers } from './studio'

export type ShadowPose = { x: number; y: number; rot: number; scale: number; h: number }

/** Deslocamento da forma para fora do canvas: só a sombra dela entra na imagem (o mesmo truque do pintor da fita). */
const OFF = 4000

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2)
  ctx.moveTo(x + k, y)
  ctx.arcTo(x + w, y, x + w, y + h, k)
  ctx.arcTo(x + w, y + h, x, y + h, k)
  ctx.arcTo(x, y + h, x, y, k)
  ctx.arcTo(x, y, x + w, y, k)
  ctx.closePath()
}

/** Margem em volta da forma, em px de tela: cobre o desfoque (3σ) para a sombra não ser cortada. */
const padOf = (sigma: number) => Math.ceil(sigma * 3.2) + 2

/**
 * Desenha uma vez a forma desfocada, igual a `filter: blur(σ)` sobre um retângulo (ou círculo) cheio.
 * Quanto maior o desfoque, menor a resolução: um desfoque largo não perde nada e a imagem fica barata de compor.
 */
function bakeShadow(c: HTMLCanvasElement, w: number, h: number, radius: number | string, sigma: number, dpr: number) {
  const pad = padOf(sigma)
  const res = dpr / (sigma >= 12 ? 4 : sigma >= 6 ? 2 : 1)
  c.width = Math.max(1, Math.ceil((w + 2 * pad) * res))
  c.height = Math.max(1, Math.ceil((h + 2 * pad) * res))
  const ctx = c.getContext('2d')
  if (!ctx) return
  const r = typeof radius === 'number' ? radius : (parseFloat(radius) / 100) * Math.min(w, h)
  ctx.setTransform(res, 0, 0, res, 0, 0)
  ctx.shadowColor = `rgb(${LIGHT.shadowRgb})`
  ctx.shadowBlur = 2 * sigma * res // o desfoque do canvas é em px do dispositivo e vale 2σ
  ctx.shadowOffsetX = OFF * res
  ctx.beginPath()
  roundRect(ctx, pad - OFF, pad, w, h, r)
  ctx.fillStyle = '#000'
  ctx.fill()
}

/**
 * Sombra fotográfica de um objeto retangular ou redondo: três camadas (contato, média, ambiente) de desfoque fixo.
 * Cada camada é uma imagem desfocada uma só vez (por tamanho de tela); a cada quadro só `transform` e `opacity` mudam
 * com a altura do objeto, então a placa de vídeo nunca refaz o desfoque.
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
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const key = sigma.join(',')

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    sigma.forEach((s, i) => bakeShadow(el.children[i] as HTMLCanvasElement, w, h, radius, s, dpr))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, radius, key, dpr])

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
      {sigma.map((s, i) => {
        const pad = padOf(s)
        return <canvas key={i} style={{ left: -pad, top: -pad, width: w + 2 * pad, height: h + 2 * pad }} />
      })}
    </div>
  )
}
