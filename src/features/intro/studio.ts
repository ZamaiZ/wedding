// O "estúdio" da abertura: câmera, luz e sombra num só lugar. Tudo que aparece na cena (e o script que gera as imagens)
// lê as mesmas constantes de studio.json, então nenhum elemento tem luz, sombra ou desfoque próprios.
import cfg from './studio.json'

export type Vec3 = { x: number; y: number; z: number }

const rad = (d: number) => (d * Math.PI) / 180
const el = rad(cfg.light.elevation)
const az = rad(cfg.light.azimuth)

/** Direção da superfície para a luz-chave (x à direita, y para baixo, z para a câmera). Vem do alto à esquerda. */
const L: Vec3 = { x: Math.cos(az) * Math.cos(el), y: Math.sin(az) * Math.cos(el), z: Math.sin(el) }

export const CAMERA = cfg.camera
export const HEIGHTS = cfg.heights
export const LIGHT = {
  L,
  azimuthRad: az,
  /** Deslocamento da sombra (px horizontais e verticais) por px de altura: para baixo e para a direita. */
  shadow: { x: -L.x / L.z, y: -L.y / L.z },
  shadowRgb: cfg.light.shadowRgb,
  key: cfg.light.key,
  fill: cfg.light.fill,
  bounce: cfg.light.bounce,
}

/** Desfoque (px) de um plano em profundidade `z` quando a câmera foca em `focus` (círculo de confusão de lente fina). */
export const coc = (z: number, focus: number) => (CAMERA.A * Math.abs(z - focus)) / z

/** Quantos px vale uma "unidade de altura" (≈ 1 mm de um envelope de 16 cm). */
export const unitPx = (ew: number) => ew / cfg.unitDivisor

/** Brilho (≈ 0,5–1,1) de uma face com normal `n`: ambiente (preenchimento + rebatida) mais a luz-chave. 1 = voltada para a câmera. */
export function faceLight(n: Vec3): number {
  const amb = cfg.light.ambient
  const key = cfg.light.keyWeight
  const lit = Math.max(0, n.x * L.x + n.y * L.y + n.z * L.z)
  return (amb + key * lit) / (amb + key * L.z)
}

export type ShadowLayer = { dx: number; dy: number; scale: number; opacity: number }

/** Três camadas de sombra (contato, média, ambiente) para um objeto a `heightUnits` acima da mesa. */
export function shadowLayers(heightUnits: number, unit: number): [ShadowLayer, ShadowLayer, ShadowLayer] {
  const H = heightUnits * unit
  const s = LIGHT.shadow
  return [
    { dx: s.x * H * 0.3, dy: s.y * H * 0.3, scale: 1, opacity: 0.36 * Math.exp(-H / 20) },
    { dx: s.x * H * 0.75, dy: s.y * H * 0.75, scale: 1 + H * 0.0012, opacity: 0.2 * (0.6 + 0.4 * Math.min(1, H / 26)) },
    { dx: s.x * H * 1.15, dy: s.y * H * 1.15, scale: 1 + H * 0.0035, opacity: 0.09 + 0.17 * Math.min(1, H / 70) },
  ]
}
