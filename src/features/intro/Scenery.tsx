import { useRef } from 'react'
import { useFrame, type Bus } from './bus'
import type { Layout } from './layout'
import { clamp } from './math'
import data from './scenery.json'
import { CAMERA } from './studio'
import { TOTAL } from './timeline'

type Anchor = 'tl' | 'tr' | 'bl' | 'br'
type Place = { anchor: Anchor; x: number; y: number; w: number }
type Layer = { id: string; z: number; focusShift: boolean; asset: { w: number; h: number }; place: { landscape: Place; portrait: Place } }

const LAYERS = (data as { layers: Layer[] }).layers
/** Plano da mesa e fundo (z ≥ 1): ficam sob o envelope. */
const BACK = LAYERS.filter((l) => l.z >= 1)
/** Primeiro plano (z < 1): fica sobre a cena, perto da lente. */
const FRONT = LAYERS.filter((l) => l.z < 1)

const url = (name: string) => `/img/intro/${name}.webp`
const filesOf = (l: Layer) => (l.focusShift ? [`${l.id}-a`, `${l.id}-b`] : [l.id])

/** Todas as imagens do cenário (mesa, luz de janela e plantas), para aquecer o cache enquanto o convidado ainda está no envelope. */
export const SCENERY_FILES = ['surface', 'gobo', ...BACK.flatMap(filesOf)].map(url)

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** Quanto da subida da câmera a camada acompanha: perto da lente anda um pouco mais, longe um pouco menos (a paralaxe é só um aceno, a profundidade vem do foco). */
const follow = (z: number) => 0.85 + 0.15 / z

/** Posição e tamanho (px de tela) de uma camada: o canto de ancoragem e a largura são medidos na régua do cenário. */
function box(l: Layer, L: Layout) {
  const p = l.place[L.mode]
  const width = Math.round(p.w * L.scale)
  const height = Math.round((width * l.asset.h) / l.asset.w)
  const dx = Math.round(p.x * L.scale)
  const dy = Math.round(p.y * L.scale)
  return {
    left: p.anchor.endsWith('l') ? dx : L.vw - width - dx,
    top: p.anchor.startsWith('t') ? dy : L.vh - height - dy,
    width,
    height,
  }
}

/**
 * Plantas do cenário. Cada uma vive numa profundidade `z` e foi desfocada por código com a mesma fórmula de lente do estúdio,
 * em duas versões (foco no envelope e foco na carta); aqui só se faz a troca por cruzamento enquanto o foco passa de um para o outro.
 */
export function Scenery({ bus, L, side }: { bus: Bus; L: Layout; side: 'back' | 'front' }) {
  const layers = side === 'back' ? BACK : FRONT
  const els = useRef<(HTMLDivElement | null)[]>([])
  useFrame(
    bus,
    (f) => {
      const p = clamp((1 - f.s.focus) / (1 - CAMERA.zCard))
      const intoB = smooth(0, 0.6, p)
      const outA = 1 - smooth(0.4, 1, p)
      // o primeiro plano some antes do texto da carta entrar: nada desfocado pode ficar na frente da leitura
      const clear = side === 'front' ? 1 - smooth(0, 0.7, p) : 1
      layers.forEach((l, i) => {
        const el = els.current[i]
        if (!el) return
        const y = f.s.camY * follow(l.z)
        el.style.transform = `translate3d(0, ${f.t >= TOTAL ? Math.round(y) : y.toFixed(2)}px, 0)`
        const [a, b] = Array.from(el.children) as HTMLElement[]
        a.style.opacity = (f.arrive * clear * (l.focusShift ? outA : 1)).toFixed(3)
        if (b) b.style.opacity = (f.arrive * clear * intoB).toFixed(3)
      })
    },
    [layers, L, side],
  )

  return (
    <>
      {layers.map((l, i) => (
        <div
          key={l.id}
          ref={(el) => {
            els.current[i] = el
          }}
          className="plant"
          style={box(l, L)}
        >
          {filesOf(l).map((name) => (
            <img
              key={name}
              src={url(name)}
              alt=""
              draggable={false}
              decoding="async"
              style={{ opacity: 0 }}
              onLoad={(e) => {
                const img = e.currentTarget
                img.parentElement?.classList.add('is-ready')
                // decodifica já: a variante em foco (opacidade 0) só apareceria no meio da abertura e decodificar ali dá um tranco
                void img.decode?.().catch(() => {})
              }}
            />
          ))}
        </div>
      ))}
    </>
  )
}
