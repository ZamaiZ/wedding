// Geometria e pintura da fita de cetim do lacre: faixa com nó e duas pontas que desata, torce, dobra e desce até a mesa.
import type { Layout } from './layout'
import { clamp, easeInOut, lerp, smoothstep } from './math'
import { HEIGHTS, LIGHT } from './studio'

export type RPoint = { x: number; y: number; w: number; back: boolean }
/** startNotch / endNotch: profundidade (0..1) do corte em "rabo de andorinha" na ponta inicial / final da tira. */
export type Strip = { pts: RPoint[]; startNotch: number; endNotch: number }
export type Knot = { x: number; y: number; r: number; alpha: number }
export type RibbonShape = { strips: Strip[]; knot: Knot }

const N = 47 // pontos da faixa (ímpar: o do meio é o nó)
const M = 18 // pontos de cada ponta
const RAD = Math.PI / 180

export const ribbonWidth = (L: Layout) => clamp(L.ew * 0.032, 8, 15)

/** Forma da fita para o progresso `u` (0 = esticada e amarrada, 1 = pousada na mesa) e o tempo `time` (balanço em repouso). */
export function buildRibbon(L: Layout, u: number, time: number): RibbonShape {
  const w0 = ribbonWidth(L)

  const band: RPoint[] = []
  for (let i = 0; i < N; i++) {
    const s = -1 + (2 * i) / (N - 1)
    // esticada na frente do envelope, na altura do lacre, de borda a borda
    const tx = L.ew / 2 + (s * L.ew) / 2
    const ty = L.V + 0.5 * Math.sin(s * 5)
    // pousada na mesa, logo abaixo do envelope, em S suave
    const rx = L.ew * (0.5 + 0.4 * s + 0.018 * Math.sin(s * 7))
    const ry = L.eh * (1.07 + 0.045 * Math.sin(2.6 * s + 0.4) + 0.012 * s)
    // o nó solta primeiro e a onda corre do centro até as pontas
    const p = clamp((u - 0.35 * Math.abs(s)) / 0.65)
    const e = easeInOut(p)
    const bow = Math.sin(Math.PI * e)
    const x = lerp(tx, rx, e) + bow * L.ew * 0.035 * Math.sin(2 * Math.PI * (1.2 * s + 0.9 * p))
    const y = lerp(ty, ry, e) - bow * L.eh * 0.04 * (1 - Math.abs(s) * 0.45)
    // torção: a largura cai quase a zero na dobra e a face de trás (mais escura) aparece
    const phiRest = Math.PI * 0.9 * smoothstep(0.5, 0.9, s) - Math.PI * 0.5 * smoothstep(-0.6, -0.95, s)
    const phi = phiRest * e + 1.3 * Math.PI * bow * Math.sin(2.4 * s + 5 * p)
    const c = Math.cos(phi)
    band.push({ x, y, w: w0 * (0.3 + 0.7 * Math.abs(c)), back: c < 0 })
  }
  const k = band[(N - 1) / 2]

  const notch = smoothstep(0.3, 0.5, u) // os cortes em V só aparecem quando as pontas da faixa já se soltaram da borda
  const tails: Strip[] = [-1, 1].map((side) => {
    const len = L.eh * 0.21
    const ec = easeInOut(clamp((u - 0.04) / 0.6))
    const pts: RPoint[] = []
    let x = k.x
    let y = k.y
    for (let j = 0; j < M; j++) {
      const tau = j / (M - 1)
      if (j > 0) {
        const sway = 3 * RAD * Math.sin(time * 1.6 + side * 1.1 + tau * 2) * tau * (1 - ec)
        const a = side * lerp(11, 64, ec) * RAD * (0.8 + 0.45 * tau) + sway
        x += (Math.sin(a) * len) / (M - 1)
        y += (Math.cos(a) * len) / (M - 1)
      }
      const phi = side * 0.7 * Math.sin(Math.PI * ec) * (0.4 + tau)
      const c = Math.cos(phi)
      pts.push({ x, y, w: w0 * 0.95 * (0.4 + 0.6 * Math.abs(c)), back: c < 0 })
    }
    return { pts, startNotch: 0, endNotch: 1 }
  })

  return {
    strips: [{ pts: band, startNotch: notch, endNotch: notch }, ...tails],
    knot: { x: k.x, y: k.y, r: w0 * 1.05, alpha: 1 - smoothstep(0.04, 0.32, u) },
  }
}

type P = { x: number; y: number }
const FRONT = [243, 237, 224]
const BACK = [214, 205, 187]
const tone = (c: number[], k: number) =>
  `rgb(${Math.min(255, Math.round(c[0] * k))},${Math.min(255, Math.round(c[1] * k))},${Math.min(255, Math.round(c[2] * k))})`

function edges(pts: RPoint[]) {
  const n = pts.length
  const left: P[] = []
  const right: P[] = []
  const ang: number[] = []
  const tan: P[] = []
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(n - 1, i + 1)]
    let tx = b.x - a.x
    let ty = b.y - a.y
    const m = Math.hypot(tx, ty) || 1
    tx /= m
    ty /= m
    const h = pts[i].w / 2
    left.push({ x: pts[i].x - ty * h, y: pts[i].y + tx * h })
    right.push({ x: pts[i].x + ty * h, y: pts[i].y - tx * h })
    ang.push(Math.atan2(ty, tx))
    tan.push({ x: tx, y: ty })
  }
  return { left, right, ang, tan }
}

function poly(ctx: CanvasRenderingContext2D, pts: P[]) {
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.closePath()
}

/** Ponto a `frac` da largura (0 = esquerda, 1 = direita) no ponto `i`. */
const across = (e: ReturnType<typeof edges>, i: number, frac: number): P => ({
  x: e.left[i].x + (e.right[i].x - e.left[i].x) * frac,
  y: e.left[i].y + (e.right[i].y - e.left[i].y) * frac,
})

export type PaintOpts = { dpr: number; ox: number; oy: number; width: number; height: number }

/** Pinta a fita no canvas. `ox`/`oy` levam as coordenadas do palco para o canvas; `dpr` é a densidade de pixels. */
export function paintRibbon(ctx: CanvasRenderingContext2D, L: Layout, { strips, knot }: RibbonShape, { dpr, ox, oy, width, height }: PaintOpts) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.translate(ox, oy)

  const sh = LIGHT.shadow
  const H = (HEIGHTS.ribbon + 0.9) * L.unit
  const OFF = 4000
  const az = LIGHT.azimuthRad

  for (const strip of strips) {
    const pts = strip.pts
    const n = pts.length
    const e = edges(pts)

    // sombra desta tira (cai sobre a mesa, o envelope e as tiras de baixo): contato curto + penumbra larga
    for (const [blur, alpha, mul] of [
      [2.2, 0.46, 0.5],
      [7, 0.2, 1.5],
    ] as const) {
      ctx.save()
      ctx.shadowColor = `rgba(${LIGHT.shadowRgb}, ${alpha})`
      ctx.shadowBlur = blur * dpr
      ctx.shadowOffsetX = (OFF + sh.x * H * mul) * dpr
      ctx.shadowOffsetY = sh.y * H * mul * dpr
      ctx.translate(-OFF, 0)
      ctx.beginPath()
      poly(ctx, [...e.left, ...[...e.right].reverse()])
      ctx.fillStyle = '#000'
      ctx.fill()
      ctx.restore()
    }

    for (let i = 0; i < n - 1; i++) {
      const p = pts[i]
      const q = pts[i + 1]
      const side = Math.abs(Math.sin(e.ang[i] - az)) // 1 = tira perpendicular à luz: brilho de cetim
      const shade = (p.back ? 0.95 : 1) * (0.86 + 0.14 * side)
      const base = tone(p.back ? BACK : FRONT, shade)

      // corpo (com o corte em V nas pontas)
      const quad: P[] = [e.left[i], e.left[i + 1], e.right[i + 1], e.right[i]]
      if (i === n - 2 && strip.endNotch > 0.01) {
        const t = e.tan[n - 1]
        quad.splice(2, 0, { x: q.x - t.x * q.w * 0.9 * strip.endNotch, y: q.y - t.y * q.w * 0.9 * strip.endNotch })
      }
      if (i === 0 && strip.startNotch > 0.01) {
        const t = e.tan[0]
        quad.push({ x: p.x + t.x * p.w * 0.9 * strip.startNotch, y: p.y + t.y * p.w * 0.9 * strip.startNotch })
      }
      ctx.beginPath()
      poly(ctx, quad)
      ctx.fillStyle = base
      ctx.strokeStyle = base
      ctx.lineWidth = 0.8
      ctx.fill()
      ctx.stroke()

      // faixa central mais clara (a trama do cetim reflete mais no meio)
      ctx.beginPath()
      poly(ctx, [across(e, i, 0.25), across(e, i + 1, 0.25), across(e, i + 1, 0.75), across(e, i, 0.75)])
      ctx.fillStyle = `rgba(255,255,255,${(0.1 + 0.16 * side).toFixed(3)})`
      ctx.fill()

      // brilho especular fino
      const spec = Math.pow(side, 6) * (p.back ? 0.3 : 0.6)
      if (spec > 0.02) {
        ctx.beginPath()
        poly(ctx, [across(e, i, 0.4), across(e, i + 1, 0.4), across(e, i + 1, 0.6), across(e, i, 0.6)])
        ctx.fillStyle = `rgba(255,255,255,${spec.toFixed(3)})`
        ctx.fill()
      }
    }

    // ourelas e pontos de costura
    ctx.lineJoin = 'round'
    for (const edge of [e.left, e.right]) {
      ctx.beginPath()
      ctx.moveTo(edge[0].x, edge[0].y)
      for (let i = 1; i < n; i++) ctx.lineTo(edge[i].x, edge[i].y)
      ctx.strokeStyle = 'rgba(110,92,64,0.32)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
    ctx.setLineDash([2.2, 2.6])
    for (const frac of [0.16, 0.84]) {
      ctx.beginPath()
      const a = across(e, 0, frac)
      ctx.moveTo(a.x, a.y)
      for (let i = 1; i < n; i++) {
        const b = across(e, i, frac)
        ctx.lineTo(b.x, b.y)
      }
      ctx.strokeStyle = 'rgba(176,150,100,0.55)'
      ctx.lineWidth = 0.6
      ctx.stroke()
    }
    ctx.setLineDash([])
  }

  // nó, escondido sob o lacre enquanto ele está no lugar
  if (knot.alpha > 0.01) {
    const g = ctx.createRadialGradient(knot.x - knot.r * 0.3, knot.y - knot.r * 0.35, 0, knot.x, knot.y, knot.r * 1.4)
    g.addColorStop(0, tone(FRONT, 1.02))
    g.addColorStop(1, tone(BACK, 0.9))
    ctx.globalAlpha = knot.alpha
    ctx.beginPath()
    ctx.ellipse(knot.x, knot.y, knot.r, knot.r * 0.78, 0.2, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(110,92,64,0.35)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    ctx.globalAlpha = 1
  }
}
