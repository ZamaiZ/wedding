import { describe, expect, it } from 'vitest'
import { computeLayout, nextSize } from '../../src/features/intro/layout'
import { sealPixels } from '../../src/features/intro/seal'
import { makeScene } from '../../src/features/intro/timeline'

describe('nextSize', () => {
  const prev = { w: 392, h: 700 }

  it('no toque, ignora a barra do navegador (só a altura muda pouco)', () => {
    expect(nextSize(prev, { w: 392, h: 780 }, true)).toBe(prev)
  })

  it('aceita giro de tela e mudanças grandes de altura', () => {
    expect(nextSize(prev, { w: 700, h: 392 }, true)).toEqual({ w: 700, h: 392 })
    expect(nextSize(prev, { w: 392, h: 420 }, true)).toEqual({ w: 392, h: 420 })
  })

  it('com mouse, segue qualquer redimensionamento', () => {
    expect(nextSize(prev, { w: 392, h: 720 }, false)).toEqual({ w: 392, h: 720 })
  })

  it('tamanho igual mantém a mesma referência', () => {
    expect(nextSize(prev, { w: 392, h: 700 }, false)).toBe(prev)
  })
})

describe('sealPixels', () => {
  it('devolve um disco opaco no centro e transparente nos cantos', () => {
    const n = 128
    const px = sealPixels(n, new Float32Array(n * n))
    expect(px.length).toBe(n * n * 4)
    expect(px[(n / 2 * n + n / 2) * 4 + 3]).toBe(255)
    expect(px[3]).toBe(0)
  })
})

describe('escrita da carta', () => {
  const scene = makeScene(computeLayout(390, 844))

  it('começa com a carta parada e termina em 6,2 s', () => {
    expect(scene(4.9).reveal).toBe(0)
    expect(scene(6.2).reveal).toBe(1)
  })

  it('avança em ritmo uniforme', () => {
    expect(scene(5.55).reveal).toBeCloseTo(0.5, 5)
  })
})
