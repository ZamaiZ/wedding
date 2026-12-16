// Utilidades numéricas da abertura: interpolação, curvas de easing e ruído suave sem ciclo repetido.

export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export type Ease = (t: number) => number
export const linear: Ease = (t) => t

/** Mesma curva do CSS `cubic-bezier(x1, y1, x2, y2)`. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): Ease {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-5) return sy(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 24; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-5) break
      if (e > 0) hi = t
      else lo = t
      t = (lo + hi) / 2
    }
    return sy(t)
  }
}

export const easeOut = cubicBezier(0.22, 1, 0.36, 1)
export const easeInOut = cubicBezier(0.65, 0, 0.35, 1)

/** Progresso (0..1, com easing) de `t` dentro da janela [a, b]. Antes de `a` vale 0; depois de `b`, 1. */
export const seg = (t: number, a: number, b: number, ease: Ease = linear) => ease(clamp((t - a) / (b - a)))

/** Gerador pseudoaleatório com semente (mulberry32): o mesmo número sempre dá a mesma sequência. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Cor `rgb()` de um papel de cor base `c` com brilho `k` (1 = como está). */
export const rgb = (c: number[], k = 1, a = 1) =>
  `rgba(${Math.min(255, Math.round(c[0] * k))},${Math.min(255, Math.round(c[1] * k))},${Math.min(255, Math.round(c[2] * k))},${a})`

/** Ruído suave em -1..1, somando senos de frequências incomensuráveis: nunca repete o mesmo ciclo. */
export const drift = (t: number, seed = 0) =>
  (Math.sin(t * 0.37 + seed) + 0.6 * Math.sin(t * 0.91 + seed * 1.7 + 1.3) + 0.8 * Math.sin(t * 0.173 + seed * 2.3 + 4.1)) / 2.4
