import { useEffect, useMemo, useState } from 'react'
import { clamp } from './math'
import scenery from './scenery.json'
import { unitPx } from './studio'

export type Layout = {
  /** retrato (celular) ou paisagem (computador): o envelope e o convite seguem o formato da tela. */
  mode: 'portrait' | 'landscape'
  vw: number
  vh: number
  /** envelope (px) */
  ew: number
  eh: number
  /** profundidade do corte em V da frente */
  V: number
  /** comprimento da aba (da dobradiça à ponta) */
  F: number
  /** convite no tamanho em foco */
  fw: number
  fh: number
  /** escala do convite dentro do bolso (ele é desenhado em foco e só reduzido) */
  s0: number
  /** topo do convite no bolso, em coordenadas do palco */
  cardTop0: number
  sealD: number
  /** centro de repouso do lacre, em coordenadas do palco */
  sealRest: { x: number; y: number }
  safeTop: number
  unit: number
  /** régua do cenário (px): as plantas e o desfoque de estúdio se medem nela, então o cenário cresce e encolhe com a tela */
  scale: number
  /** quantos px de tela vale 1 px de desfoque de estúdio (as imagens do cenário foram desfocadas na escala de referência) */
  lens: number
  /** altura útil mínima para o conteúdo da carta sem rolagem (abaixo disso o modo é compacto) */
  compact: boolean
}

const even = (n: number) => Math.round(n / 2) * 2

/** Tudo que depende do tamanho da tela: envelope, aba, convite e lacre. Coordenadas do palco: origem no canto superior esquerdo do envelope. */
export function computeLayout(vw: number, vh: number): Layout {
  const portrait = vw / vh < 1.05
  const safeTop = 64

  let ew: number
  let eh: number
  if (portrait) {
    const R = 1.36
    const maxH = Math.min(vw * 0.9 * R, vh * 0.62, vh - 170)
    ew = even(Math.min(maxH / R, 560))
    eh = even(ew * R)
  } else {
    const R = 1 / 1.5
    eh = even(Math.min(vh * 0.56, vw * 0.78 * R, 640))
    ew = even(eh / R)
  }
  const V = Math.round(eh * (portrait ? 0.44 : 0.56))
  const F = V + Math.round(eh * 0.014)

  let fw: number
  let fh: number
  if (portrait) {
    fw = Math.min(vw * 0.92, 520)
    fh = Math.min(fw * 1.65, vh * 0.78)
    if (fh < fw * 1.3) fw = fh / 1.3
  } else {
    fh = Math.min(vh * 0.78, 760)
    fw = fh * 1.42
    if (fw > vw * 0.86) {
      fw = vw * 0.86
      fh = fw / 1.42
    }
  }
  fw = even(fw)
  fh = even(fh)
  const s0 = Math.min((0.93 * ew) / fw, (0.9 * eh) / fh)
  const cardTop0 = Math.min(eh * 0.06, eh * 0.965 - fh * s0)
  const sealD = even(clamp(ew * 0.21, 64, 124))
  const sealRest = portrait ? { x: ew * 0.72, y: eh * 0.83 } : { x: ew * 0.75, y: eh * 0.8 }
  const scale = 0.85 * Math.sqrt(vw * vh)

  return {
    mode: portrait ? 'portrait' : 'landscape',
    vw,
    vh,
    ew,
    eh,
    V,
    F,
    fw,
    fh,
    s0,
    cardTop0,
    sealD,
    sealRest,
    safeTop,
    unit: unitPx(ew),
    scale,
    lens: scale / scenery.refScale,
    compact: fh < 470,
  }
}

const read = () => ({ w: Math.round(window.innerWidth / 4) * 4, h: Math.round(window.innerHeight / 4) * 4 })

type Size = { w: number; h: number }
/** Até quanto a altura pode mudar (px), só ela e em tela de toque, sem refazer o layout: é a barra do navegador indo e voltando. */
const BAR_PX = 140

/** Decide o tamanho a usar após um redimensionamento; devolve `prev` quando não vale refazer sombras, lacre e SVG. */
export function nextSize(prev: Size, next: Size, touch: boolean): Size {
  if (next.w !== prev.w) return next
  const dh = Math.abs(next.h - prev.h)
  return dh === 0 || (touch && dh < BAR_PX) ? prev : next
}

/** Layout da abertura, recalculado ao girar ou redimensionar a tela. */
export function useIntroLayout(): Layout {
  const [size, setSize] = useState(read)
  useEffect(() => {
    const touch = window.matchMedia('(pointer: coarse)').matches
    const on = () => setSize((s) => nextSize(s, read(), touch))
    window.addEventListener('resize', on)
    window.addEventListener('orientationchange', on)
    return () => {
      window.removeEventListener('resize', on)
      window.removeEventListener('orientationchange', on)
    }
  }, [])
  return useMemo(() => computeLayout(size.w, size.h), [size.w, size.h])
}
