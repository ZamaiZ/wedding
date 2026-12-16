import { useMemo, useRef, type CSSProperties } from 'react'
import { siteConfig } from '../../config/site'
import { useFrame, type Bus, type Frame } from './bus'
import type { Layout } from './layout'
import { Shadow } from './Shadow'

/** Retângulo com borda recortada em ondas (bordas convexas), como papel de convite com tesoura serrilhada. */
function scallopRect(w: number, h: number, depth: number, pitch: number) {
  const a = depth
  const nx = Math.max(4, Math.round((w - 2 * a) / pitch))
  const ny = Math.max(4, Math.round((h - 2 * a) / pitch))
  const px = (w - 2 * a) / nx
  const py = (h - 2 * a) / ny
  const c = 1.9 * a
  const f = (v: number) => v.toFixed(2)
  let d = `M${f(a)} ${f(a)}`
  for (let i = 0; i < nx; i++) d += `Q${f(a + px * (i + 0.5))} ${f(a - c)} ${f(a + px * (i + 1))} ${f(a)}`
  for (let i = 0; i < ny; i++) d += `Q${f(w - a + c)} ${f(a + py * (i + 0.5))} ${f(w - a)} ${f(a + py * (i + 1))}`
  for (let i = 0; i < nx; i++) d += `Q${f(w - a - px * (i + 0.5))} ${f(h - a + c)} ${f(w - a - px * (i + 1))} ${f(h - a)}`
  for (let i = 0; i < ny; i++) d += `Q${f(a - c)} ${f(h - a - py * (i + 0.5))} ${f(a)} ${f(h - a - py * (i + 1))}`
  return d + 'Z'
}

const at = (a: number) => ({ '--a': a }) as CSSProperties

/** Carta do convite: papel de algodão com borda recortada, desenhada no tamanho final (só é reduzida dentro do bolso) e conteúdo que entra em sequência. */
export function Letter({ bus, L, interactive, onStory, onDone }: { bus: Bus; L: Layout; interactive: boolean; onStory: () => void; onDone: () => void }) {
  const t = siteConfig.intro
  const { a, b } = siteConfig.couple
  const card = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)

  const depth = Math.max(2.5, L.fw * 0.007)
  const edge = useMemo(() => scallopRect(L.fw, L.fh, depth, Math.min(20, Math.max(12, L.fw * 0.03))), [L.fw, L.fh, depth])
  const pose = useMemo(
    () => (f: Frame) => {
      const c = f.s.card
      return { x: c.x, y: c.y, rot: c.rot, scale: c.scale, h: c.h }
    },
    [],
  )
  const rows = L.mode === 'portrait' ? 150 : L.compact ? 76 : 100
  const unit = Math.min(L.fw / 100, L.fh / rows)

  useFrame(
    bus,
    (f) => {
      const el = card.current
      const ly = layer.current
      if (!el || !ly) return
      const c = f.s.card
      el.style.transform = `translate(${c.x}px, ${c.y}px) rotate(${c.rot}deg) scale(${c.scale})`
      el.style.filter = c.blur > 0.15 ? `blur(${c.blur.toFixed(2)}px)` : 'none'
      el.style.setProperty('--rv', f.s.reveal.toFixed(4))
      ly.style.zIndex = c.top ? '4' : '2'
    },
    [L],
  )

  const style = { width: L.fw, height: L.fh, left: -L.fw / 2, top: -L.fh / 2, '--s': `${unit.toFixed(3)}px` } as CSSProperties
  return (
    <div ref={layer} className="card-layer">
      <Shadow bus={bus} L={L} w={L.fw} h={L.fh} radius={3} sigma={[L.fw * 0.005, L.fw * 0.018, L.fw * 0.045]} pose={pose} />
      <div ref={card} className={`letter ${L.mode === 'landscape' ? 'is-wide' : ''} ${L.compact ? 'is-compact' : ''} ${interactive ? 'is-live' : ''}`} style={style}>
        <div className="card-paper" style={{ clipPath: `path('${edge}')` }}>
          <svg className="card-edge" width={L.fw} height={L.fh} viewBox={`0 0 ${L.fw} ${L.fh}`} aria-hidden="true">
            <path d={edge} transform="translate(0.7 0.9)" fill="none" stroke="rgba(100,80,52,0.32)" strokeWidth="2" />
            <path d={edge} transform="translate(-0.3 -0.4)" fill="none" stroke="rgba(255,255,255,0.95)" strokeWidth="2" />
          </svg>
          <span className="card-frame" />
          <div className="card-content">
            <div className="card-head">
              <span className="monogram">
                {a[0]}&amp;{b[0]}
              </span>
              <span className="kicker rv" style={at(0)}>
                {t.letterKicker}
              </span>
            </div>
            <div className="card-body">
              <h1 className="names rv" style={at(0.1)}>
                {a} <i>&amp;</i> {b}
              </h1>
              <span className="flourish rv" style={at(0.22)} aria-hidden="true">
                <svg viewBox="0 0 120 10" width="120" height="10" fill="none" stroke="currentColor" strokeWidth="0.8">
                  <path d="M2 5h42M76 5h42" />
                  <path d="M60 1l4 4-4 4-4-4z" fill="currentColor" stroke="none" />
                  <circle cx="48" cy="5" r="1.2" fill="currentColor" stroke="none" />
                  <circle cx="72" cy="5" r="1.2" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="date rv" style={at(0.32)}>
                {siteConfig.dateLabel}
              </span>
              <p className="note rv" style={at(0.42)}>
                {t.letterNote}
              </p>
            </div>
            <div className="card-actions rv" style={at(0.54)}>
              <button type="button" className="lbtn lbtn-solid" onClick={onStory} tabIndex={interactive ? 0 : -1}>
                {t.story}
              </button>
              <button type="button" className="lbtn lbtn-line" onClick={onDone} tabIndex={interactive ? 0 : -1} data-autofocus>
                {t.list}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
