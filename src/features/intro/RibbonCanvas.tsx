import { useEffect, useRef } from 'react'
import { useFrame, type Bus } from './bus'
import type { Layout } from './layout'
import { buildRibbon, paintRibbon } from './ribbon'

/** A partir daqui a fita já pousou: a forma só depende de `untie` (o balanço das pontas some junto com a folga). */
const SETTLED = 0.65
/** Balanço lento das pontas com a fita ainda amarrada: 30 repinturas por segundo bastam. */
const IDLE_FPS = 30

/** Fita de cetim em canvas: cobre o palco e uma margem (a fita desce para fora do envelope). Só repinta quando a forma mudou. */
export function RibbonCanvas({ bus, L }: { bus: Bus; L: Layout }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const painted = useRef('')
  const padX = Math.round(L.ew * 0.2)
  const padTop = Math.round(L.eh * 0.1)
  const padBottom = Math.round(L.eh * 0.3)
  const width = L.ew + 2 * padX
  const height = L.eh + padTop + padBottom
  const dpr = Math.min(window.devicePixelRatio || 1, 2)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    c.width = Math.round(width * dpr)
    c.height = Math.round(height * dpr)
    painted.current = '' // redimensionar apaga o desenho: o próximo quadro pinta de novo
  }, [width, height, dpr])

  useFrame(
    bus,
    (f) => {
      const c = ref.current
      const ctx = c?.getContext('2d')
      if (!c || !ctx) return
      if (c.width !== Math.round(width * dpr)) return
      const u = f.s.untie
      const key = u >= SETTLED ? u.toFixed(5) : `${u.toFixed(5)}|${Math.floor(f.idle * IDLE_FPS)}`
      if (key === painted.current) return
      painted.current = key
      paintRibbon(ctx, L, buildRibbon(L, u, f.idle), { dpr, ox: padX, oy: padTop, width, height })
    },
    [L, width, height, dpr],
  )

  return <canvas ref={ref} className="ribbon" style={{ left: -padX, top: -padTop, width, height }} aria-hidden="true" />
}
