import type { Layout } from './layout'
import { LIGHT, faceLight } from './studio'

/** Distância da câmera em larguras de envelope (perspectiva suave: a aba que sobe parece maior ao se aproximar). */
const CAM_DIST = 4.2

export type FlapPose = {
  /** SVG path do contorno da aba na tela (coordenadas do palco), com a ponta arredondada */
  d: string
  /** ponta (tela) */
  tipX: number
  tipY: number
  /** altura da ponta acima do papel, em px */
  lift: number
  /** projeção da ponta no plano (sem perspectiva), para a sombra */
  groundTipY: number
  /** mostra a face de fora (papel) ou a de dentro (forro) */
  inner: boolean
  /** brilho (≈0,6–1,1) da face visível */
  light: number
}

/** Aba em V girando sobre a dobradiça do topo: ponta em y = F·cosθ com perspectiva, face e brilho pela normal. */
export function flapPose(L: Layout, deg: number): FlapPose {
  const th = (deg * Math.PI) / 180
  const cos = Math.cos(th)
  const sin = Math.sin(th)
  const D = CAM_DIST * L.ew
  const cy = L.eh * 0.5
  const lift = L.F * sin
  const sc = D / (D - lift)
  const tipY = cy + (L.F * cos - cy) * sc
  const tipX = L.ew / 2
  const inner = deg > 90
  const n = inner ? { x: 0, y: sin, z: -cos } : { x: 0, y: -sin, z: cos }
  const light = faceLight(n)

  // ponta arredondada: curva quadrática entre dois pontos a `r` px da ponta, um em cada aresta
  const r = Math.min(9, L.ew * 0.02)
  const toward = (ax: number, ay: number) => {
    const dx = ax - tipX
    const dy = ay - tipY
    const m = Math.hypot(dx, dy) || 1
    const k = Math.min(r, m * 0.45) / m
    return [tipX + dx * k, tipY + dy * k]
  }
  const [lx, ly] = toward(0, 0)
  const [rx, ry] = toward(L.ew, 0)
  const f = (v: number) => v.toFixed(2)
  const d = `M0 0L${f(L.ew)} 0L${f(rx)} ${f(ry)}Q${f(tipX)} ${f(tipY)} ${f(lx)} ${f(ly)}Z`

  return { d, tipX, tipY, lift, groundTipY: L.F * cos, inner, light }
}

/** Triângulo da sombra da aba (sobre a mesa ou o papel): base na dobradiça, ponta deslocada pela altura (e pela espessura do papel). */
export function flapShadowPoints(L: Layout, pose: FlapPose): string {
  const t = L.unit * 0.9
  const sx = LIGHT.shadow.x
  const sy = LIGHT.shadow.y
  const k = pose.lift + t
  const f = (v: number) => v.toFixed(2)
  return `${f(sx * t)},${f(sy * t)} ${f(L.ew + sx * t)},${f(sy * t)} ${f(L.ew / 2 + sx * k)},${f(pose.groundTipY + sy * k)}`
}
