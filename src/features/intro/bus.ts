import { useEffect } from 'react'
import type { SceneState } from './timeline'

/** Um quadro da abertura: tempo da coreografia (t), tempo livre desde a montagem (idle), chegada (0..1) e o estado da cena. */
export type Frame = { t: number; idle: number; arrive: number; s: SceneState }

/**
 * Canal de quadros: o relógio publica o estado da cena e cada camada (envelope, fita, carta, fundo) o aplica direto no DOM,
 * sem re-render do React por quadro. Quem assina recebe de imediato o último quadro, então a ordem de montagem não importa.
 */
export type Bus = {
  frame: Frame | null
  subscribe: (fn: (f: Frame) => void) => () => void
  publish: (f: Frame) => void
}

export function createBus(): Bus {
  const subs = new Set<(f: Frame) => void>()
  const bus: Bus = {
    frame: null,
    subscribe(fn) {
      subs.add(fn)
      if (bus.frame) fn(bus.frame)
      return () => {
        subs.delete(fn)
      }
    },
    publish(f) {
      bus.frame = f
      subs.forEach((fn) => fn(f))
    },
  }
  return bus
}

/** Assina o canal enquanto o componente existe. `fn` é lido de novo quando `deps` mudam. */
export function useFrame(bus: Bus, fn: (f: Frame) => void, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => bus.subscribe(fn), [bus, ...deps])
}
