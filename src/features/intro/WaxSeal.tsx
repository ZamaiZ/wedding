import { useId } from 'react'

// Contorno orgânico da poça de cera (determinístico): raio base + ondas de frequências diferentes.
function blobPath(cx: number, cy: number, r: number) {
  const pts: [number, number][] = []
  const N = 56
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const rr = r + 2.6 * Math.sin(3 * a + 1) + 1.9 * Math.sin(5 * a + 2.2) + 1.2 * Math.sin(9 * a + 0.4) + 0.7 * Math.sin(14 * a)
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr])
  }
  const mid = (p: [number, number], q: [number, number]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  let d = ''
  for (let i = 0; i < N; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % N]
    const m = mid(p, q)
    d += i === 0 ? `M${mid(pts[N - 1], p).map((n) => n.toFixed(2)).join(' ')}` : ''
    d += ` Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}`
  }
  return d + 'Z'
}

const BLOB = blobPath(60, 60, 50)
const BLOB_INNER = blobPath(60, 60, 46)

/** Lacre de cera pérola em relevo, com o monograma gravado. Puramente decorativo. */
export function WaxSeal({ size, monogram }: { size: number; monogram: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className="wax" width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}-w`} cx="0.36" cy="0.28" r="0.95">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#f5f0e6" />
          <stop offset="0.75" stopColor="#ddd3bf" />
          <stop offset="1" stopColor="#bfb39a" />
        </radialGradient>
        <radialGradient id={`${id}-d`} cx="0.62" cy="0.7" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#efe8da" />
          <stop offset="1" stopColor="#d2c7b0" />
        </radialGradient>
        <filter id={`${id}-rough`} x="-12%" y="-12%" width="124%" height="124%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id={`${id}-relief`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="b" />
          <feSpecularLighting in="b" surfaceScale="3.2" specularConstant="0.9" specularExponent="22" lightingColor="#ffffff" result="s">
            <feDistantLight azimuth="225" elevation="52" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="sp" />
          <feMerge>
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="sp" />
          </feMerge>
        </filter>
        <filter id={`${id}-drop`} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3.2" stdDeviation="3.2" floodColor="#2b2a28" floodOpacity="0.38" />
        </filter>
      </defs>

      <g filter={`url(#${id}-drop)`}>
        <path d={BLOB} fill={`url(#${id}-w)`} filter={`url(#${id}-rough)`} />
      </g>
      {/* aro elevado */}
      <path d={BLOB_INNER} fill="none" stroke="#a89c84" strokeOpacity="0.35" strokeWidth="1.2" filter={`url(#${id}-rough)`} transform="translate(0.6 0.8)" />
      <circle cx="60" cy="60" r="35" fill={`url(#${id}-d)`} />
      <circle cx="60" cy="60" r="35" fill="none" stroke="#8f836b" strokeOpacity="0.55" strokeWidth="1.1" transform="translate(0.7 0.9)" />
      <circle cx="60" cy="60" r="35" fill="none" stroke="#ffffff" strokeOpacity="0.9" strokeWidth="1.1" transform="translate(-0.8 -0.9)" />
      <circle cx="60" cy="60" r="29.5" fill="none" stroke="#8f836b" strokeOpacity="0.35" strokeWidth="0.7" strokeDasharray="0.1 2.4" strokeLinecap="round" />

      {/* monograma em relevo */}
      <g filter={`url(#${id}-relief)`}>
        <text x="60" y="70" textAnchor="middle" fontFamily="var(--font-script)" fontSize="34" fill="#e7dfcf" stroke="#9b8f77" strokeWidth="0.35">
          {monogram}
        </text>
      </g>
    </svg>
  )
}
