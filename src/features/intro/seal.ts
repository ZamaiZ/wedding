// Lacre de cera "assado" uma vez em canvas: mapa de altura (aro elevado, disco rebaixado, monograma em relevo) → normais → luz da chave.
// Assado em 2× a resolução da tela: o navegador reduz 2:1 ao exibir, o que dá o serrilhado suave e o contorno nítido.
import { clamp, rng, smoothstep } from './math'
import { LIGHT } from './studio'

function boxBlur(src: Float32Array, n: number, r: number): Float32Array {
  if (r < 1) return src
  const tmp = new Float32Array(n * n)
  const out = new Float32Array(n * n)
  const w = 2 * r + 1
  for (let y = 0; y < n; y++) {
    let acc = 0
    for (let x = -r; x <= r; x++) acc += src[y * n + clamp(x, 0, n - 1)]
    for (let x = 0; x < n; x++) {
      tmp[y * n + x] = acc / w
      acc += src[y * n + Math.min(n - 1, x + r + 1)] - src[y * n + Math.max(0, x - r)]
    }
  }
  for (let x = 0; x < n; x++) {
    let acc = 0
    for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, n - 1) * n + x]
    for (let y = 0; y < n; y++) {
      out[y * n + x] = acc / w
      acc += tmp[Math.min(n - 1, y + r + 1) * n + x] - tmp[Math.max(0, y - r) * n + x]
    }
  }
  return out
}

/** Ruído de valor com interpolação suave: só a ondulação larga da cera, nada de granulação. */
function valueNoise(seed: number) {
  const r = rng(seed)
  const g = new Float32Array(64 * 64)
  for (let i = 0; i < g.length; i++) g[i] = r()
  const at = (x: number, y: number) => g[((y & 63) << 6) | (x & 63)]
  return (x: number, y: number) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const fx = x - xi
    const fy = y - yi
    const sx = fx * fx * (3 - 2 * fx)
    const sy = fy * fy * (3 - 2 * fy)
    const a = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx
    const b = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx
    return a + (b - a) * sy
  }
}

/** Máscara (0..1) do monograma, em negrito suave, centrada e dimensionada para caber dentro do disco. */
function monogramMask(n: number, text: string): Float32Array {
  const mask = new Float32Array(n * n)
  if (!text) return mask
  const c = document.createElement('canvas')
  c.width = n
  c.height = n
  const x = c.getContext('2d')!
  x.fillStyle = '#000'
  x.fillRect(0, 0, n, n)
  const family = '"Great Vibes", cursive'
  x.font = `${n * 0.4}px ${family}`
  const w = x.measureText(text).width || n * 0.5
  const size = Math.min(n * 0.4 * ((n * 0.54) / w), n * 0.46)
  x.font = `${size}px ${family}`
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillStyle = '#fff'
  x.strokeStyle = '#fff'
  x.lineJoin = 'round'
  x.lineWidth = n * 0.011 // engrossa os fios finos da letra cursiva para o relevo ler bem
  const cy = n * 0.54
  x.strokeText(text, n / 2, cy)
  x.fillText(text, n / 2, cy)
  const d = x.getImageData(0, 0, n, n).data
  for (let i = 0; i < n * n; i++) mask[i] = d[i * 4] / 255
  return mask
}

/** Pixels RGBA do lacre (N×N) a partir da máscara do monograma. Sem DOM: roda no worker. */
export function sealPixels(N: number, raw: Float32Array): Uint8ClampedArray<ArrayBuffer> {
  const half = N / 2

  // relevo do monograma: pegada nítida + topo arredondado
  const crisp = boxBlur(raw, N, Math.max(1, Math.round(N * 0.0035)))
  const round = boxBlur(boxBlur(raw, N, Math.max(2, Math.round(N * 0.011))), N, Math.max(1, Math.round(N * 0.006)))

  // mapa de altura
  const rnd = rng(11)
  const ph = Array.from({ length: 6 }, () => rnd() * Math.PI * 2)
  const edgeR = (th: number) =>
    0.9 * (1 + 0.022 * Math.sin(3 * th + ph[0]) + 0.015 * Math.sin(5 * th + ph[1]) + 0.01 * Math.sin(8 * th + ph[2]) + 0.006 * Math.sin(13 * th + ph[3]))
  const lump = valueNoise(5)
  const h = new Float32Array(N * N)
  const T = new Float32Array(N * N) // posição radial normalizada pela borda (1 = borda)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const nx = (x + 0.5 - half) / half
      const ny = (y + 0.5 - half) / half
      const t = Math.hypot(nx, ny) / edgeR(Math.atan2(ny, nx))
      T[y * N + x] = t
      const outer = smoothstep(1.0, 0.915, t) // queda arredondada da borda externa
      const rim = Math.exp(-(((t - 0.865) / 0.05) ** 2)) // aro elevado
      // disco central, mais baixo que o aro e levemente côncavo (a cera escorre para o centro): reflexo largo e liso
      const dish = 1 - Math.min(1, t / 0.74)
      const disc = (0.3 - 0.045 * dish * dish) * smoothstep(0.81, 0.73, t)
      let v = (disc + 0.55 * rim) * outer
      const i = y * N + x
      const letters = (0.55 * smoothstep(0.3, 0.7, crisp[i]) + 0.45 * round[i]) * 0.3
      v += letters * smoothstep(0.74, 0.66, t)
      v -= 0.07 * Math.exp(-(((t - 0.745) / 0.009) ** 2)) // filete fundo na base do aro
      // ondulação bem larga (2–3 ondas pelo lacre todo): a cera é lisa, sem granulação
      v += ((lump((x * 2.4) / N, (y * 2.4) / N) - 0.5) * 0.05 + (lump((x * 5.5) / N + 9, (y * 5.5) / N + 3) - 0.5) * 0.012) * outer
      h[i] = v
    }
  }
  const hb = boxBlur(h, N, Math.max(2, Math.round(N * 0.03)))
  const hw = boxBlur(h, N, Math.max(3, Math.round(N * 0.075))) // oclusão larga: o disco escurece junto ao aro alto

  const S = N * 0.07 // altura máxima do relevo em pixels
  const Lv = LIGHT.L
  const hx = Lv.x
  const hy = Lv.y
  const hz = Lv.z + 1
  const hl = Math.hypot(hx, hy, hz)
  const amb = 0.42
  const key = 0.64
  const wrap = 0.26
  const flat = amb + key * ((Lv.z + wrap) / (1 + wrap))
  const lxy = Math.hypot(Lv.x, Lv.y) || 1
  const data = new Uint8ClampedArray(N * N * 4)
  const base = [237, 223, 198]
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      const t = T[i]
      const dx = (h[y * N + Math.min(N - 1, x + 1)] - h[y * N + Math.max(0, x - 1)]) * 0.5 * S
      const dy = (h[Math.min(N - 1, y + 1) * N + x] - h[Math.max(0, y - 1) * N + x]) * 0.5 * S
      const il = 1 / Math.hypot(dx, dy, 1)
      const nx = -dx * il
      const ny = -dy * il
      const nz = il
      // difusa com luz "enrolada" (cera deixa a luz entrar um pouco: terminador macio) + oclusão nas dobras
      const nl = nx * Lv.x + ny * Lv.y + nz * Lv.z
      const diff = (amb + key * Math.max(0, (nl + wrap) / (1 + wrap))) / flat
      const ao = clamp(1 - 2.4 * (hb[i] - h[i]) - 1.1 * Math.max(0, hw[i] - h[i]), 0.42, 1.08)
      const k = clamp(diff * ao, 0.28, 1.2)
      // brilho: ponto especular estreito + lóbulo largo + reflexo suave do "softbox" nas bordas voltadas para a chave
      const nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl)
      const facing = Math.max(0, (nx * Lv.x + ny * Lv.y) / lxy)
      const spec = Math.pow(nh, 70) * 0.85 + Math.pow(nh, 14) * 0.16 + facing * facing * (1 - nz) * 0.22
      const iri = 0.5 + 0.5 * Math.sin(((x + y) / N) * 6.3 + 0.6)
      const edge = 1 - 0.16 * smoothstep(0.955, 1.0, t)
      const o = i * 4
      data[o] = clamp(base[0] * Math.pow(k, 1.0) * edge + spec * 255 + 3 * iri, 0, 255)
      data[o + 1] = clamp(base[1] * Math.pow(k, 1.14) * edge + spec * 250 - 1, 0, 255)
      data[o + 2] = clamp(base[2] * Math.pow(k, 1.34) * edge + spec * 240 + 3 * (1 - iri), 0, 255)
      data[o + 3] = clamp((1 - t) * (half * 0.9) + 0.5, 0, 1) * 255
    }
  }
  return data
}

let worker: Worker | null = null
let seq = 0
const waiting = new Map<number, (d: Uint8ClampedArray<ArrayBuffer>) => void>()
/** Lacres já assados: voltar ao início não refaz a conta. */
const baked = new Map<string, Promise<Uint8ClampedArray<ArrayBuffer>>>()

function compute(N: number, mask: Float32Array): Promise<Uint8ClampedArray<ArrayBuffer>> {
  if (typeof Worker === 'undefined') return Promise.resolve(sealPixels(N, mask))
  if (!worker) {
    worker = new Worker(new URL('./seal.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<{ id: number; data: Uint8ClampedArray<ArrayBuffer> }>) => {
      waiting.get(e.data.id)?.(e.data.data)
      waiting.delete(e.data.id)
    }
  }
  const id = ++seq
  return new Promise((done) => {
    waiting.set(id, done)
    worker!.postMessage({ id, N, mask })
  })
}

/** Desenha o lacre (cera pérola, monograma em relevo) em `canvas`; `px` é o tamanho na tela em pixels de dispositivo. */
export async function bakeSeal(canvas: HTMLCanvasElement, px: number, monogram: string) {
  const N = Math.round(clamp(px * 2, 128, 640) / 2) * 2
  const key = `${N}|${monogram}`
  let job = baked.get(key)
  if (!job) {
    job = compute(N, monogramMask(N, monogram))
    baked.set(key, job)
  }
  const data = await job
  canvas.width = N
  canvas.height = N
  canvas.getContext('2d')?.putImageData(new ImageData(data, N, N), 0, 0)
}
