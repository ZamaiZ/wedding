import { useRef } from 'react'
import { useFrame, type Bus } from './bus'
import type { Layout } from './layout'
import { Scenery } from './Scenery'

/**
 * Cenário: a mesa onde o envelope está (reboco greige, poça de luz e sombra de janela) e as plantas do plano da mesa e do fundo.
 * A mesa e a luz de janela acompanham o envelope quando a câmera desce (são o mesmo plano), por isso a mesa é mais alta que a tela;
 * a vinheta, presa à lente, fica parada.
 */
export function Backdrop({ bus, L, camMax }: { bus: Bus; L: Layout; camMax: number }) {
  const surface = useRef<HTMLDivElement>(null)
  useFrame(
    bus,
    (f) => {
      if (surface.current) surface.current.style.transform = `translate3d(0, ${f.s.camY}px, 0)`
    },
    [],
  )
  const pool = Math.round(camMax + L.vh * 0.42)
  const radius = Math.round(L.vh * 0.62)
  return (
    <div className="backdrop" aria-hidden="true">
      <div
        ref={surface}
        className="surface"
        style={{
          top: -camMax,
          height: L.vh + camMax,
          backgroundImage: `radial-gradient(75% ${radius}px at 40% ${pool}px, rgba(255,251,242,0.8), rgba(255,251,242,0) 74%), url(/img/intro/surface.webp)`,
        }}
      >
        <i className="gobo">
          <b />
        </i>
      </div>
      <Scenery bus={bus} L={L} side="back" />
      <div className="vignette" />
    </div>
  )
}
