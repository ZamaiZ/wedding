import { motion } from 'motion/react'
import { useId } from 'react'

// Geometria do quadro (unidades do viewBox). O ornamento é todo SVG; a foto fica por baixo do vidro.
const W = 360
const H = 448
const M = 36 // largura da moldura
const MAT = 15 // passe-partout
const TOP = 72 // espaço acima para o remate e o cordão
const VB = `0 ${-TOP} ${W} ${H + TOP}`
const PHOTO = { x: M + MAT, y: M + MAT, w: W - 2 * (M + MAT), h: H - 2 * (M + MAT) }
/** Largura da foto na tela: o pré-carregamento usa o mesmo valor para baixar o mesmo arquivo. */
export const PHOTO_SIZES = '(max-width: 600px) 80vw, 380px'
const pct = (n: number, total: number) => `${((n / total) * 100).toFixed(3)}%`

const MITER = {
  top: `0,0 ${W},0 ${W - M},${M} ${M},${M}`,
  right: `${W},0 ${W},${H} ${W - M},${H - M} ${W - M},${M}`,
  bottom: `${W},${H} 0,${H} ${M},${H - M} ${W - M},${H - M}`,
  left: `0,${H} 0,0 ${M},${M} ${M},${H - M}`,
}

/** Rosácea e volutas de um canto, desenhadas em 0..70 (canto superior esquerdo). */
function Corner({ fill, stroke, hi }: { fill: string; stroke: string; hi: string }) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30)
  return (
    <g>
      {/* volutas ao longo das duas bandas */}
      <path d="M40 18c10-10 24-8 27 2s-8 15-14 9c-5-5 1-11 6-8" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M40 18c10-10 24-8 27 2s-8 15-14 9c-5-5 1-11 6-8" fill="none" stroke={hi} strokeWidth="0.8" strokeLinecap="round" transform="translate(-0.5 -0.5)" />
      <path d="M18 40c-10 10-8 24 2 27s15-8 9-14c-5-5-11 1-8 6" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M18 40c-10 10-8 24 2 27s15-8 9-14c-5-5-11 1-8 6" fill="none" stroke={hi} strokeWidth="0.8" strokeLinecap="round" transform="translate(-0.5 -0.5)" />
      {/* folhas de acanto */}
      <path d="M44 9c8 1 14 5 16 11-8 0-14-3-16-11z" fill={fill} stroke={stroke} strokeWidth="0.7" />
      <path d="M9 44c1 8 5 14 11 16 0-8-3-14-11-16z" fill={fill} stroke={stroke} strokeWidth="0.7" />
      <path d="M30 30c6 2 10 7 10 13-6-1-10-6-10-13z" fill={fill} stroke={stroke} strokeWidth="0.6" transform="rotate(-45 30 30) translate(8 -2)" />
      {/* rosácea */}
      <circle cx="19" cy="19" r="17" fill={fill} stroke={stroke} strokeWidth="1" />
      {petals.map((a) => (
        <path key={a} d="M0-14c4 3 5 8 0 12-5-4-4-9 0-12z" transform={`translate(19 19) rotate(${a})`} fill={hi} fillOpacity="0.55" stroke={stroke} strokeWidth="0.55" />
      ))}
      <circle cx="19" cy="19" r="6.4" fill={fill} stroke={stroke} strokeWidth="0.9" />
      <circle cx="19" cy="19" r="2.4" fill={stroke} />
      <circle cx="18.2" cy="18.2" r="0.9" fill={hi} />
    </g>
  )
}

/**
 * Quadro entalhado feito no app: moldura dourada fosca com chanfros, fio de pérolas e folhagem,
 * rosáceas nos cantos, remate em concha, passe-partout, vidro com reflexo e plaqueta com o nome.
 */
export function OrnateFrame({ src, srcSet, alt, label, shine = true }: { src: string; srcSet?: string; alt: string; label: string; shine?: boolean }) {
  const id = useId().replace(/:/g, '')
  const g = (n: string) => `url(#${id}-${n})`
  const plaqueW = Math.max(92, label.length * 9.5 + 34)

  return (
    <div className="oframe" style={{ aspectRatio: `${W} / ${H + TOP}` }}>
      <svg className="oframe-svg" viewBox={VB} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f2e8c9" />
            <stop offset="0.5" stopColor="#d8c797" />
            <stop offset="1" stopColor="#b69e68" />
          </linearGradient>
          <linearGradient id={`${id}-left`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#e6d9b3" />
            <stop offset="0.55" stopColor="#c9b583" />
            <stop offset="1" stopColor="#a58d5a" />
          </linearGradient>
          <linearGradient id={`${id}-right`} x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#a78f5c" />
            <stop offset="0.5" stopColor="#bba575" />
            <stop offset="1" stopColor="#8a7446" />
          </linearGradient>
          <linearGradient id={`${id}-bottom`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#8c7648" />
            <stop offset="0.6" stopColor="#a58e5d" />
            <stop offset="1" stopColor="#c3ad7c" />
          </linearGradient>
          <radialGradient id={`${id}-orn`} cx="0.35" cy="0.3" r="0.9">
            <stop offset="0" stopColor="#f6edcf" />
            <stop offset="0.5" stopColor="#d3bf8d" />
            <stop offset="1" stopColor="#9c8450" />
          </radialGradient>
          <linearGradient id={`${id}-brass`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#efe2b8" />
            <stop offset="1" stopColor="#bfa56c" />
          </linearGradient>
          <pattern id={`${id}-leaf`} width="13" height="9" patternUnits="userSpaceOnUse">
            <path d="M6.5 0.6c3.2 1.6 3.2 6.2 0 7.8-3.2-1.6-3.2-6.2 0-7.8z" fill="#f1e6c4" fillOpacity="0.55" stroke="#7a6636" strokeOpacity="0.7" strokeWidth="0.5" />
          </pattern>
          <pattern id={`${id}-leafv`} width="9" height="13" patternUnits="userSpaceOnUse">
            <path d="M0.6 6.5c1.6-3.2 6.2-3.2 7.8 0-1.6 3.2-6.2 3.2-7.8 0z" fill="#f1e6c4" fillOpacity="0.55" stroke="#7a6636" strokeOpacity="0.7" strokeWidth="0.5" />
          </pattern>
          <clipPath id={`${id}-clip-top`}><polygon points={MITER.top} /></clipPath>
          <clipPath id={`${id}-clip-right`}><polygon points={MITER.right} /></clipPath>
          <clipPath id={`${id}-clip-bottom`}><polygon points={MITER.bottom} /></clipPath>
          <clipPath id={`${id}-clip-left`}><polygon points={MITER.left} /></clipPath>
          <filter id={`${id}-shadow`} x="-10%" y="-10%" width="120%" height="125%">
            <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#2b2a28" floodOpacity="0.32" />
          </filter>
        </defs>

        {/* cordão e prego */}
        <path d={`M${W / 2 - 46} -4 L${W / 2} ${-TOP + 8} L${W / 2 + 46} -4`} fill="none" stroke="#6f5d36" strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx={W / 2} cy={-TOP + 8} r="5" fill={g('orn')} stroke="#5d4c28" strokeWidth="0.9" />
        <circle cx={W / 2 - 1.2} cy={-TOP + 6.8} r="1.4" fill="#fff" fillOpacity="0.7" />

        <g filter={g('shadow')}>
          {/* bandas da moldura */}
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <g key={side}>
              <polygon points={MITER[side]} fill={g(side)} />
              <g clipPath={`url(#${id}-clip-${side})`}>
                {/* friso de folhas no meio da banda */}
                {side === 'top' && <rect x="0" y="11" width={W} height="14" fill={g('leaf')} />}
                {side === 'bottom' && <rect x="0" y={H - 25} width={W} height="14" fill={g('leaf')} />}
                {/* fio de pérolas e frisos */}
                {side === 'top' && <PearlLine x1={0} y1={7} x2={W} y2={7} />}
                {side === 'bottom' && <PearlLine x1={0} y1={H - 7} x2={W} y2={H - 7} />}
                {side === 'left' && <PearlLine x1={7} y1={0} x2={7} y2={H} />}
                {side === 'right' && <PearlLine x1={W - 7} y1={0} x2={W - 7} y2={H} />}
              </g>
            </g>
          ))}
          {/* folhas também nas bandas laterais (padrão girado) */}
          <g clipPath={`url(#${id}-clip-left)`}>
            <rect x="11" y="0" width="14" height={H} fill={g('leafv')} />
          </g>
          <g clipPath={`url(#${id}-clip-right)`}>
            <rect x={W - 25} y="0" width="14" height={H} fill={g('leafv')} />
          </g>
          {/* arestas: luz em cima e à esquerda, sombra embaixo e à direita */}
          <path d={`M0 ${H} V0 H${W}`} fill="none" stroke="#fff7dc" strokeOpacity="0.85" strokeWidth="1.4" />
          <path d={`M${W} 0 V${H} H0`} fill="none" stroke="#5c4b27" strokeOpacity="0.55" strokeWidth="1.4" />
          <rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} fill="none" stroke="#5c4b27" strokeOpacity="0.8" strokeWidth="1.6" />
          <rect x={M + 1.4} y={M + 1.4} width={W - 2 * M - 2.8} height={H - 2 * M - 2.8} fill="none" stroke="#f3e8c8" strokeOpacity="0.6" strokeWidth="0.8" />
        </g>

        {/* passe-partout */}
        <rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} fill="#f2ede2" />
        <rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} fill="none" stroke="#000" strokeOpacity="0.06" strokeWidth="6" />
        <rect x={PHOTO.x - 1} y={PHOTO.y - 1} width={PHOTO.w + 2} height={PHOTO.h + 2} fill="none" stroke="#fffdf6" strokeWidth="2" />
        <rect x={PHOTO.x - 2.2} y={PHOTO.y - 2.2} width={PHOTO.w + 4.4} height={PHOTO.h + 4.4} fill="none" stroke="#8c8372" strokeOpacity="0.45" strokeWidth="0.8" />

        {/* cantoneiras */}
        <g><Corner fill={g('orn')} stroke="#6f5d36" hi="#fbf2d4" /></g>
        <g transform={`translate(${W} 0) scale(-1 1)`}><Corner fill={g('orn')} stroke="#6f5d36" hi="#fbf2d4" /></g>
        <g transform={`translate(0 ${H}) scale(1 -1)`}><Corner fill={g('orn')} stroke="#6f5d36" hi="#fbf2d4" /></g>
        <g transform={`translate(${W} ${H}) scale(-1 -1)`}><Corner fill={g('orn')} stroke="#6f5d36" hi="#fbf2d4" /></g>

        {/* remate em concha */}
        <g transform={`translate(${W / 2} 6)`}>
          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
            <path key={k} d="M0 2C-11-10-11-28 0-34 11-28 11-10 0 2z" transform={`rotate(${k * 19}) scale(${1 - Math.abs(k) * 0.035})`} fill={g('orn')} stroke="#6f5d36" strokeWidth="0.8" />
          ))}
          {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
            <path key={`r${k}`} d="M0 0C-1-12-1-22 0-30" fill="none" stroke="#7a6636" strokeOpacity="0.65" strokeWidth="0.7" transform={`rotate(${k * 19})`} />
          ))}
          <path d="M-26 6c-12-2-20-9-22-16 8 0 14 4 18 10M26 6c12-2 20-9 22-16-8 0-14 4-18 10" fill="none" stroke="#6f5d36" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="0" cy="4" r="10" fill={g('orn')} stroke="#6f5d36" strokeWidth="1" />
          <circle cx="0" cy="4" r="4" fill="none" stroke="#6f5d36" strokeWidth="0.8" />
          <circle cx="-1.6" cy="2.4" r="1.2" fill="#fff" fillOpacity="0.8" />
        </g>
        {/* e um pingente na base */}
        <path d={`M${W / 2 - 12} ${H} q12 14 24 0`} fill={g('orn')} stroke="#6f5d36" strokeWidth="0.9" />

        {/* plaqueta com o nome */}
        <g transform={`translate(${W / 2} ${H - M / 2})`}>
          <rect x={-plaqueW / 2} y="-11" width={plaqueW} height="22" rx="2" fill={g('brass')} stroke="#6f5d36" strokeWidth="0.9" />
          <rect x={-plaqueW / 2 + 2} y="-9" width={plaqueW - 4} height="18" rx="1" fill="none" stroke="#fff6d8" strokeOpacity="0.7" strokeWidth="0.6" />
          <text x="0" y="4.6" textAnchor="middle" fontFamily="var(--font-display)" fontSize="12.5" letterSpacing="2.4" fill="#4a3d1f">
            {label.toUpperCase()}
          </text>
        </g>
      </svg>

      <div
        className="oframe-photo"
        style={{ left: pct(PHOTO.x, W), top: pct(PHOTO.y + TOP, H + TOP), width: pct(PHOTO.w, W), height: pct(PHOTO.h, H + TOP) }}
      >
        <img src={src} srcSet={srcSet} sizes={PHOTO_SIZES} alt={alt} decoding="async" draggable={false} />
        <span className="oframe-grain" />
        {shine && <motion.span className="oframe-glare" initial={{ x: '-130%' }} animate={{ x: '130%' }} transition={{ delay: 1.1, duration: 1.8, ease: [0.4, 0, 0.2, 1] }} />}
      </div>
    </div>
  )
}

function PearlLine({ x1, y1, x2, y2 }: { x1: number; y1: number; x2: number; y2: number }) {
  return (
    <>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#6b5a31" strokeOpacity="0.55" strokeWidth="3.2" strokeDasharray="0.1 5.6" strokeLinecap="round" transform="translate(0.7 0.8)" />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f7edcd" strokeWidth="3" strokeDasharray="0.1 5.6" strokeLinecap="round" />
    </>
  )
}
