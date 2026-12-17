import { useEffect, useId, useMemo, useRef, type Ref } from 'react'
import { useFrame, type Bus } from './bus'
import { flapPose, flapShadowPoints } from './flap'
import type { Layout } from './layout'
import { clamp, rgb } from './math'
import { Shadow } from './Shadow'
import { HEIGHTS, LIGHT } from './studio'

const PAPER_A = [253, 251, 246]
const PAPER_B = [243, 239, 230]
const PAPER_C = [230, 225, 213]
const LINER = [232, 220, 198]
const SHADOW = `rgb(${LIGHT.shadowRgb})`
const shade = (k: number) => (k < 1 ? `rgba(${LIGHT.shadowRgb},${((1 - k) * 1.1).toFixed(3)})` : `rgba(255,255,255,${((k - 1) * 1.2).toFixed(3)})`)

/** Renda do forro e fibra do papel: imagens sem emenda geradas por código (tools/build-intro-art.mjs), repetidas num lado de `size` px. */
function Tile({ id, src, size, patRef }: { id: string; src: string; size: number; patRef?: Ref<SVGPatternElement> }) {
  return (
    <pattern id={id} ref={patRef} width={size} height={size} patternUnits="userSpaceOnUse">
      <image href={src} width={size} height={size} />
    </pattern>
  )
}

/** Profundidade da borda recortada (ondas) na base do envelope. */
const scallopDepth = (L: Layout) => Math.max(2.5, L.ew * 0.0075)

/** Borda de baixo em ondas pequenas, da direita para a esquerda (só os segmentos `Q`, depois de um ponto em x = ew, y = eh − profundidade). */
function bottomEdge(L: Layout) {
  const { ew, eh } = L
  const a = scallopDepth(L)
  const n = Math.max(6, Math.round(ew / Math.max(16, ew * 0.04)))
  const pp = ew / n
  let d = ''
  for (let i = n; i > 0; i--) {
    const x0 = i * pp
    const x1 = (i - 1) * pp
    d += `Q${((x0 + x1) / 2).toFixed(2)} ${(eh + a * 0.9).toFixed(2)} ${x1.toFixed(2)} ${eh - a}`
  }
  return d
}

/** Contorno da frente do envelope: tudo abaixo das linhas do V, com a borda de baixo em ondas pequenas. */
function frontPath(L: Layout) {
  const { ew, eh, V } = L
  return `M0 0L${ew / 2} ${V}L${ew} 0L${ew} ${eh - scallopDepth(L)}${bottomEdge(L)}Z`
}

/** Parte de trás do envelope: sombra na mesa, forro do bolso e a aba já aberta (acima do envelope, ponta para cima). */
export function EnvelopeBack({ bus, L }: { bus: Bus; L: Layout }) {
  const uid = useId().replace(/:/g, '')
  const flapG = useRef<SVGGElement>(null)
  const shG = useRef<SVGGElement>(null)
  const fp = useRef<SVGPathElement>(null)
  const fl = useRef<SVGPathElement>(null)
  const fo = useRef<SVGPathElement>(null)
  const fe = useRef<SVGPathElement>(null)
  const flapPat = useRef<SVGPatternElement>(null)
  const lastDeg = useRef(NaN) // ângulo da aba que está desenhado: parada, nada é reescrito (cada escrita refaz os desfoques do SVG)
  const s1 = useRef<SVGPolygonElement>(null)
  const s2 = useRef<SVGPolygonElement>(null)
  const envPose = useMemo(() => () => ({ x: L.ew / 2, y: L.eh / 2, rot: 0, scale: 1, h: HEIGHTS.envelope }), [L])
  const a = scallopDepth(L)
  const laceSize = Math.round(L.ew * 0.4)

  useEffect(() => {
    lastDeg.current = NaN
  }, [L])

  useFrame(
    bus,
    (f) => {
      const deg = f.s.flapDeg
      const open = deg > 90
      const g = flapG.current
      const sg = shG.current
      if (!g || !sg) return
      g.style.display = open ? '' : 'none'
      sg.style.display = open ? '' : 'none'
      if (!open || deg === lastDeg.current) return
      lastDeg.current = deg
      const p = flapPose(L, deg)
      fp.current?.setAttribute('d', p.d)
      fl.current?.setAttribute('d', p.d)
      fo.current?.setAttribute('d', p.d)
      fe.current?.setAttribute('d', p.d)
      // o forro da aba é a continuação do forro do bolso: a renda se achata com a aba (espelhada na dobradiça) em vez de ficar parada na tela
      flapPat.current?.setAttribute('patternTransform', `scale(1 ${(-Math.max(0.03, -p.tipY / L.F)).toFixed(3)})`)
      fo.current?.setAttribute('fill', shade(clamp(p.light, 0.55, 1.05)))
      const pts = flapShadowPoints(L, p)
      s1.current?.setAttribute('points', pts)
      s2.current?.setAttribute('points', pts)
      const air = clamp(p.lift / (L.F * 0.6), 0, 1)
      s1.current?.setAttribute('fill-opacity', String(0.3 - 0.1 * air))
      s2.current?.setAttribute('fill-opacity', String(0.12 + 0.2 * air))
    },
    [L],
  )

  return (
    <>
      <Shadow bus={bus} L={L} w={L.ew} h={L.eh} radius={2} sigma={[L.ew * 0.005, L.ew * 0.02, L.ew * 0.05]} pose={envPose} />
      <svg className="env-svg" width={L.ew} height={L.eh} viewBox={`0 0 ${L.ew} ${L.eh}`} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}l`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={rgb(LINER, 0.93)} />
            <stop offset="1" stopColor={rgb(LINER, 1.02)} />
          </linearGradient>
          <filter id={`${uid}s1`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation={L.ew * 0.004} />
          </filter>
          <filter id={`${uid}s2`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation={L.ew * 0.018} />
          </filter>
          <Tile id={`${uid}lc`} src="/img/intro/lace.webp" size={laceSize} />
          <Tile id={`${uid}lf`} src="/img/intro/lace.webp" size={laceSize} patRef={flapPat} />
        </defs>
        <g ref={shG} style={{ display: 'none' }}>
          <polygon ref={s2} fill={SHADOW} filter={`url(#${uid}s2)`} />
          <polygon ref={s1} fill={SHADOW} filter={`url(#${uid}s1)`} />
        </g>
        <rect width={L.ew} height={L.eh - a} fill={`url(#${uid}l)`} />
        <rect width={L.ew} height={L.eh - a} fill={`url(#${uid}lc)`} />
        <g ref={flapG} style={{ display: 'none' }}>
          <path ref={fp} fill={rgb(LINER)} />
          <path ref={fl} fill={`url(#${uid}lf)`} />
          <path ref={fo} />
          <path ref={fe} fill="none" stroke="rgba(120,100,70,0.35)" strokeWidth="0.8" strokeLinejoin="round" />
        </g>
      </svg>
    </>
  )
}

/** Frente do envelope: papel com corte em V, sombra da aba, aba fechada e o endereçamento. */
export function EnvelopeFront({ bus, L, to, name }: { bus: Bus; L: Layout; to: string; name: string }) {
  const uid = useId().replace(/:/g, '')
  const front = useMemo(() => frontPath(L), [L])
  const win = `M0 0L${L.ew} 0L${L.ew / 2} ${L.V}Z`
  const a = scallopDepth(L)
  const flapG = useRef<SVGGElement>(null)
  const shG = useRef<SVGGElement>(null)
  const fp = useRef<SVGPathElement>(null)
  const fq = useRef<SVGPathElement>(null)
  const fo = useRef<SVGPathElement>(null)
  const fe = useRef<SVGPathElement>(null)
  const s1 = useRef<SVGPolygonElement>(null)
  const s2 = useRef<SVGPolygonElement>(null)
  const paperSize = Math.round(L.ew * 0.78)
  const lastDeg = useRef(NaN)

  useEffect(() => {
    lastDeg.current = NaN
  }, [L])

  useFrame(
    bus,
    (f) => {
      const deg = f.s.flapDeg
      const show = deg < 90
      const g = flapG.current
      const sg = shG.current
      if (!g || !sg) return
      g.style.display = show ? '' : 'none'
      sg.style.display = show ? '' : 'none'
      if (!show || deg === lastDeg.current) return
      lastDeg.current = deg
      const p = flapPose(L, deg)
      fp.current?.setAttribute('d', p.d)
      fq.current?.setAttribute('d', p.d)
      fo.current?.setAttribute('d', p.d)
      fe.current?.setAttribute('d', p.d)
      fo.current?.setAttribute('fill', shade(p.light))
      const pts = flapShadowPoints(L, p)
      s1.current?.setAttribute('points', pts)
      s2.current?.setAttribute('points', pts)
      const air = clamp(p.lift / (L.F * 0.6), 0, 1)
      s1.current?.setAttribute('fill-opacity', String(0.34 - 0.12 * air))
      s2.current?.setAttribute('fill-opacity', String(0.1 + 0.2 * air))
    },
    [L],
  )

  const lit = 'rgba(255,255,255,0.9)'
  return (
    <>
      <svg className="env-svg" width={L.ew} height={L.eh} viewBox={`0 0 ${L.ew} ${L.eh}`} aria-hidden="true">
        <defs>
          <linearGradient id={`${uid}g`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={L.ew * 0.55} y2={L.eh}>
            <stop offset="0" stopColor={rgb(PAPER_A)} />
            <stop offset="0.55" stopColor={rgb(PAPER_B)} />
            <stop offset="1" stopColor={rgb(PAPER_C)} />
          </linearGradient>
          <filter id={`${uid}mb`} x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="3.5" />
          </filter>
          <filter id={`${uid}f1`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation={L.ew * 0.004} />
          </filter>
          <filter id={`${uid}f2`} x="-30%" y="-60%" width="160%" height="220%">
            <feGaussianBlur stdDeviation={L.ew * 0.018} />
          </filter>
          <Tile id={`${uid}pp`} src="/img/intro/paper.webp" size={paperSize} />
          <clipPath id={`${uid}w`}>
            <path d={win} />
          </clipPath>
          <clipPath id={`${uid}p`}>
            <path d={front} />
          </clipPath>
        </defs>
        {/* oclusão suave na boca do bolso: escurece de leve a carta junto às bordas do V */}
        <g clipPath={`url(#${uid}w)`}>
          <path d={`M0 0L${L.ew / 2} ${L.V}L${L.ew} 0`} fill="none" stroke={SHADOW} strokeOpacity="0.32" strokeWidth="9" filter={`url(#${uid}mb)`} />
        </g>
        <path d={front} fill={`url(#${uid}g)`} />
        <path d={front} fill={`url(#${uid}pp)`} opacity="0.6" />
        {/* luz de contorno: o filete claro cai nas bordas voltadas para a chave; as opostas ficam escuras */}
        <path d={`M0.5 0.5L0.5 ${L.eh - a}`} stroke={lit} strokeWidth="1" fill="none" />
        <path d={`M${L.ew / 2} ${L.V - 0.6}L${L.ew} -0.6`} stroke="rgba(255,255,255,0.95)" strokeWidth="1.1" fill="none" />
        <path d={`M0 -0.4L${L.ew / 2} ${L.V - 0.4}`} stroke="rgba(255,255,255,0.35)" strokeWidth="1" fill="none" />
        <path d={`M${L.ew - 0.5} 0L${L.ew - 0.5} ${L.eh - a}`} stroke="rgba(100,82,56,0.22)" strokeWidth="1" fill="none" />
        <path d={`M${L.ew} ${L.eh - a}${bottomEdge(L)}`} stroke="rgba(100,82,56,0.24)" strokeWidth="0.9" fill="none" />
        <g clipPath={`url(#${uid}p)`}>
          <g ref={shG} style={{ display: 'none' }}>
            <polygon ref={s2} fill={SHADOW} filter={`url(#${uid}f2)`} />
            <polygon ref={s1} fill={SHADOW} filter={`url(#${uid}f1)`} />
          </g>
        </g>
        <g ref={flapG}>
          <path ref={fp} fill={`url(#${uid}g)`} />
          <path ref={fq} fill={`url(#${uid}pp)`} opacity="0.6" />
          <path ref={fo} />
          <path ref={fe} fill="none" stroke="rgba(120,100,70,0.3)" strokeWidth="0.8" strokeLinejoin="round" />
        </g>
      </svg>
      <div className={`env-to ${name.length > 36 ? 'is-long' : name.length > 20 ? 'is-mid' : ''}`}>
        <small>{to}</small>
        <strong>{name}</strong>
      </div>
    </>
  )
}
