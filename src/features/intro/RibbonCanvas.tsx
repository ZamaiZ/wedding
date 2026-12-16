import { useEffect, useRef } from 'react'
import { useFrame, type Bus } from './bus'
import type { Layout } from './layout'
import { buildRibbon, paintRibbon } from './ribbon'

/** Fita de cetim em canvas: cobre o palco e uma margem (a fita desce para fora do envelope). */
export function RibbonCanvas({ bus, L }: { bus: Bus; L: Layout }) {
  const ref = useRef<HTMLCanvasElement>(null)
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
  }, [width, height, dpr])

  useFrame(
    bus,
    (f) => {
      const c = ref.current
      const ctx = c?.getContext('2d')
      if (!c || !ctx) return
      if (c.width !== Math.round(width * dpr)) return
      paintRibbon(ctx, L, buildRibbon(L, f.s.untie, f.idle), { dpr, ox: padX, oy: padTop, width, height })
    },
    [L, width, height, dpr],
  )

  return <canvas ref={ref} className="ribbon" style={{ left: -padX, top: -padTop, width, height }} aria-hidden="true" />
}
