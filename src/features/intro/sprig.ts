// Gera, de forma determinística, um ramo seco desenhado em traço fino (tipo gypsophila/trigo) para o fundo e a carta.
export type Sprig = { paths: string[]; blooms: { x: number; y: number; r: number }[] }

function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type P = { x: number; y: number }
const quad = (a: P, c: P, b: P, t: number): P => ({
  x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
  y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
})
const f = (n: number) => n.toFixed(1)

/** Ramo que nasce embaixo (viewBox 0 0 200 400) e se curva para cima, com galhos laterais e flores miúdas. */
export function buildSprig(seed: number, twigs = 11): Sprig {
  const r = rng(seed)
  const paths: string[] = []
  const blooms: Sprig['blooms'] = []
  const base: P = { x: 100 + (r() - 0.5) * 20, y: 398 }
  const tip: P = { x: 100 + (r() - 0.5) * 70, y: 18 + r() * 24 }
  const ctrl: P = { x: base.x + (tip.x - base.x) * 0.25 + (r() - 0.5) * 90, y: 230 }
  paths.push(`M${f(base.x)} ${f(base.y)} Q${f(ctrl.x)} ${f(ctrl.y)} ${f(tip.x)} ${f(tip.y)}`)

  const bloom = (p: P, size: number) => blooms.push({ x: p.x, y: p.y, r: size })

  for (let i = 0; i < twigs; i++) {
    const t = 0.2 + (i / twigs) * 0.78
    const from = quad(base, ctrl, tip, t)
    const side = i % 2 === 0 ? -1 : 1
    const len = (46 - t * 26) * (0.7 + r() * 0.6)
    const ang = (-90 + side * (32 + r() * 26)) * (Math.PI / 180)
    const to: P = { x: from.x + Math.cos(ang) * len, y: from.y + Math.sin(ang) * len }
    const c: P = { x: from.x + Math.cos(ang) * len * 0.35 - side * 4, y: from.y + Math.sin(ang) * len * 0.7 }
    paths.push(`M${f(from.x)} ${f(from.y)} Q${f(c.x)} ${f(c.y)} ${f(to.x)} ${f(to.y)}`)
    bloom(to, 2.2 + r() * 1.6)
    // galhinhos finos terminados em flor
    for (let k = 0; k < 2; k++) {
      const tt = 0.45 + k * 0.4
      const q = quad(from, c, to, tt)
      const a2 = ang + side * (0.45 + r() * 0.35) * (k ? -1 : 1)
      const l2 = len * (0.28 + r() * 0.14)
      const e: P = { x: q.x + Math.cos(a2) * l2, y: q.y + Math.sin(a2) * l2 }
      paths.push(`M${f(q.x)} ${f(q.y)} L${f(e.x)} ${f(e.y)}`)
      bloom(e, 1.5 + r() * 1.1)
    }
  }
  bloom(tip, 3)
  return { paths, blooms }
}
