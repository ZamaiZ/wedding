import type { Layout } from './layout'
import { cubicBezier, easeInOut, easeOut, lerp, seg } from './math'
import { CAMERA, HEIGHTS, coc } from './studio'

/** Janelas de tempo (s) de cada gesto, contadas a partir do toque no lacre. Tudo da coreografia se ajusta aqui. */
export const TL = {
  press: [0, 0.5], // o lacre se solta
  untie: [0.25, 2.0], // a fita desata, dobra e desce
  seal: [0.5, 1.7], // o lacre desliza até o canto do envelope
  pan1: [1.0, 2.3], // a câmera desce para a aba caber na tela
  flap: [1.1, 2.4], // a aba abre (0 → 180°)
  rise: [2.2, 3.6], // a carta sobe do bolso (a câmera acompanha)
  forward: [3.5, 4.9], // a carta vem à frente e cresce até o foco
  focus: [3.7, 5.0], // o foco da câmera passa do envelope para a carta
  tilt: [0.7, 3.2], // o envelope se endireita sobre a mesa
  reveal: [4.9, 6.2], // o conteúdo se escreve em cascata, com a carta já parada
} as const
export const TOTAL = 6.3

const flapEase = cubicBezier(0.45, 0, 0.25, 1)
const riseEase = cubicBezier(0.5, 0, 0.2, 1)
const forwardEase = cubicBezier(0.3, 0, 0.1, 1)

type Pt = { x: number; y: number }
const bezier = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
  return { x: w[0] * a.x + w[1] * b.x + w[2] * c.x + w[3] * d.x, y: w[0] * a.y + w[1] * b.y + w[2] * c.y + w[3] * d.y }
}

export type SceneState = {
  /** deslocamento vertical da câmera (px): o palco inteiro desce para acompanhar a aba e a carta */
  camY: number
  /** inclinação do envelope sobre a mesa (graus) */
  tilt: number
  seal: { x: number; y: number; rot: number; scale: number; h: number }
  /** 0..1: o lacre erguido (as pontas da fita afrouxam) */
  press: number
  /** 0..1: progresso da fita desatando */
  untie: number
  flapDeg: number
  card: { x: number; y: number; scale: number; rot: number; h: number; blur: number; top: boolean }
  /** distância de foco da câmera (1 = plano do envelope) */
  focus: number
  envBlur: number
  envDim: number
  reveal: number
}

export type SceneFn = ((t: number) => SceneState) & { camMax: number }

/** Pré-calcula as poses-chave para um layout e devolve a função `t → estado` de toda a abertura. */
export function makeScene(L: Layout): SceneFn {
  const baseTop = (L.vh - L.eh) / 2 // topo do palco com a câmera parada

  // Carta: no bolso → fora do bolso (acima da dobradiça) → em foco no centro da tela.
  const ch0 = L.fh * L.s0
  const P0: Pt = { x: L.ew / 2, y: L.cardTop0 + ch0 / 2 }
  const sR = Math.min(1, L.s0 * 1.2)
  const hR = L.fh * sR
  const gap = L.eh * 0.035
  const yScreenR = L.safeTop + 14 + hR / 2
  const stageTopR = yScreenR + hR / 2 + gap
  const PR: Pt = { x: L.ew / 2, y: -(hR / 2 + gap) }

  // Câmera: palco centralizado com a aba aberta; depois sobe com a carta; por fim deixa uma faixa do envelope (com o lacre) sob a carta.
  const camY1 = L.F / 2
  const camYR = stageTopR - baseTop
  const cardBottomF = L.vh / 2 + L.fh / 2
  const stageTopF = Math.round(cardBottomF + (L.vh - cardBottomF) / 2 - L.sealRest.y)
  const camYF = stageTopF - baseTop
  const PF: Pt = { x: L.ew / 2, y: L.vh / 2 - stageTopF }

  // Lacre: da ponta da aba ao canto inferior direito.
  const S0: Pt = { x: L.ew / 2, y: L.V }
  const S1: Pt = L.sealRest
  const c1: Pt = { x: S0.x + L.ew * 0.16, y: S0.y + L.eh * 0.03 }
  const c2: Pt = { x: S1.x + L.ew * 0.03, y: S1.y - L.eh * 0.2 }

  const fn = (t: number): SceneState => {
    const lift = seg(t, TL.press[0], TL.press[1], easeOut)
    const tau = seg(t, TL.seal[0], TL.seal[1], easeInOut)
    const p = bezier(S0, c1, c2, S1, tau)
    const settle = Math.sin(tau * Math.PI * 4) * (1 - tau) * (1 - tau) * 2.4
    const seal = {
      x: p.x,
      y: p.y - 9 * lift * (1 - tau),
      // o lacre quase não gira: a luz do relevo está assada na imagem e deve continuar vindo do alto à esquerda
      rot: -4 * lift * (1 - tau) + settle * 0.6,
      scale: 1 + 0.12 * lift * (1 - tau) + 0.04 * Math.sin(Math.PI * seg(t, 1.45, 1.75)),
      h: HEIGHTS.seal + (HEIGHTS.sealLifted - HEIGHTS.seal) * lift * (1 - seg(t, 1.35, 1.75)),
    }

    const rise = seg(t, TL.rise[0], TL.rise[1], riseEase)
    const fwd = seg(t, TL.forward[0], TL.forward[1], forwardEase)
    const pan1 = seg(t, TL.pan1[0], TL.pan1[1], easeInOut)

    const camY = lerp(lerp(lerp(0, camY1, pan1), camYR, rise), camYF, fwd)
    const cx = lerp(lerp(P0.x, PR.x, rise), PF.x, fwd)
    const cy = lerp(lerp(P0.y, PR.y, rise), PF.y, fwd)
    const cs = lerp(lerp(L.s0, sR, rise), 1, fwd)
    const crot = lerp(lerp(-0.4, 0.3, rise) + 1.1 * Math.sin(Math.PI * rise), 0, fwd)
    const ch = lerp(lerp(HEIGHTS.cardPocket, HEIGHTS.cardRise, rise), HEIGHTS.cardFocus, fwd)

    // Foco: a câmera acompanha a carta com um leve atraso, e o resto da cena se desfoca pela mesma fórmula.
    const fk = seg(t, TL.focus[0], TL.focus[1], easeInOut)
    const focus = lerp(CAMERA.zSubject, CAMERA.zCard, fk)
    const zCard = lerp(CAMERA.zSubject, CAMERA.zCard, seg(t, TL.forward[0], TL.forward[1], easeOut))

    return {
      camY,
      tilt: lerp(-1.1, 0, seg(t, TL.tilt[0], TL.tilt[1], easeInOut)),
      seal,
      press: lift,
      untie: seg(t, TL.untie[0], TL.untie[1]),
      flapDeg: 180 * flapEase(seg(t, TL.flap[0], TL.flap[1])),
      card: { x: cx, y: cy, scale: cs, rot: crot, h: ch, blur: coc(zCard, focus) * L.lens, top: rise >= 0.985 },
      focus,
      envBlur: coc(CAMERA.zSubject, focus) * L.lens,
      envDim: 1 - 0.1 * fk,
      reveal: seg(t, TL.reveal[0], TL.reveal[1]),
    }
  }
  return Object.assign(fn, { camMax: Math.max(camY1, camYR, camYF, 0) })
}
