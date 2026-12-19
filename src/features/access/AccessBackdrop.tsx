import type { CSSProperties } from 'react'

/** Plantas dos cantos: as mesmas da abertura (arquivos leves), cada uma com o canto de onde entra e o ritmo do balanço. */
const PLANTS = [
  { id: 'gyps', src: '/img/intro/plant-gyps-a.webp', cls: 'p-gyps', depth: 10 },
  { id: 'plumes', src: '/img/intro/plant-plumes.webp', cls: 'p-plumes', depth: 6 },
  { id: 'wheat', src: '/img/intro/plant-wheat-b.webp', cls: 'p-wheat', depth: 16 },
  { id: 'euc', src: '/img/intro/plant-euc-b.webp', cls: 'p-euc', depth: 14 },
] as const

/** Mesa de reboco com luz de janela, plantas e vinheta: o mesmo cenário da abertura, sem canvas. */
export function AccessBackdrop() {
  return (
    <div className="access-bg" aria-hidden="true">
      <div className="access-surface">
        <i className="access-gobo">
          <b />
        </i>
      </div>
      {PLANTS.map((p, i) => (
        <div key={p.id} className={`access-plant ${p.cls}`} style={{ '--d': `${0.25 + i * 0.18}s`, '--depth': p.depth } as CSSProperties}>
          <img src={p.src} alt="" draggable={false} decoding="async" />
        </div>
      ))}
      <div className="access-vignette" />
    </div>
  )
}
