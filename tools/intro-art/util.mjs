// Ferramentas comuns da arte da abertura: sorteio com semente, ruído, desfoque e leitura/gravação de imagens.
import sharp from 'sharp'

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const TAU = Math.PI * 2
export const f2 = (n) => Math.round(n * 100) / 100

/** Sorteio com semente (mulberry32): a mesma semente sempre gera a mesma imagem. */
export function rng(seed) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  next.range = (a0, b0) => a0 + (b0 - a0) * next()
  next.int = (a0, b0) => Math.floor(a0 + (b0 - a0 + 1) * next())
  next.pick = (arr) => arr[Math.floor(next() * arr.length)]
  next.sign = () => (next() < 0.5 ? -1 : 1)
  next.gauss = () => (next() + next() + next() + next() - 2) / 0.58
  return next
}

/** Ruído de valor suave; com `px`/`py` inteiros fica periódico (para texturas que se repetem sem emenda). */
export function valueNoise(seed) {
  const h = (ix, iy) => {
    let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed | 0, 2246822519)) | 0
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  const wrap = (i, p) => (p ? ((i % p) + p) % p : i)
  return (x, y, px = 0, py = 0) => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = fade(x - x0)
    const fy = fade(y - y0)
    const a = h(wrap(x0, px), wrap(y0, py))
    const b = h(wrap(x0 + 1, px), wrap(y0, py))
    const c = h(wrap(x0, px), wrap(y0 + 1, py))
    const d = h(wrap(x0 + 1, px), wrap(y0 + 1, py))
    return lerp(lerp(a, b, fx), lerp(c, d, fx), fy)
  }
}

/** Ruído fractal (várias oitavas). */
export function fbm(noise, x, y, octaves = 5, px = 0, py = 0, gain = 0.5) {
  let sum = 0
  let amp = 1
  let norm = 0
  let freq = 1
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x * freq, y * freq, px * freq, py * freq)
    norm += amp
    amp *= gain
    freq *= 2
  }
  return sum / norm
}

/** Larguras das 3 passadas de caixa que aproximam um gaussiano de desvio `sigma`. */
function boxSizes(sigma, n = 3) {
  const w = Math.sqrt((12 * sigma * sigma) / n + 1)
  let wl = Math.floor(w)
  if (wl % 2 === 0) wl--
  const wu = wl + 2
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4))
  return Array.from({ length: n }, (_, i) => (i < m ? wl : wu))
}

function boxPass(src, dst, w, h, stride, r, horizontal, wrap) {
  const len = horizontal ? w : h
  const lines = horizontal ? h : w
  const step = horizontal ? 1 : w
  const lineStep = horizontal ? w : 1
  const inv = 1 / (2 * r + 1)
  for (let line = 0; line < lines; line++) {
    const base = line * lineStep
    for (let c = 0; c < stride; c++) {
      let acc = 0
      const at = (i) => {
        if (wrap) i = ((i % len) + len) % len
        else if (i < 0 || i >= len) return 0
        return src[(base + i * step) * stride + c]
      }
      for (let i = -r; i <= r; i++) acc += at(i)
      for (let i = 0; i < len; i++) {
        dst[(base + i * step) * stride + c] = acc * inv
        acc += at(i + r + 1) - at(i - r)
      }
    }
  }
}

/** Desfoque gaussiano (3 passadas de caixa) de um buffer Float32 intercalado; fora da imagem conta como vazio (ou dá a volta, se `wrap`). */
export function blurF32(src, w, h, stride, sigma, wrap = false) {
  if (sigma < 0.3) return Float32Array.from(src)
  let a = Float32Array.from(src)
  let b = new Float32Array(src.length)
  for (const bw of boxSizes(sigma)) {
    const r = (bw - 1) / 2
    boxPass(a, b, w, h, stride, r, true, wrap)
    boxPass(b, a, w, h, stride, r, false, wrap)
  }
  return a
}

/** Rasteriza um SVG na resolução pedida e devolve RGBA premultiplicado em Float32 (0–1). */
export async function rasterize(svg, w, h) {
  const { data } = await sharp(Buffer.from(svg), { density: 72 }).resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const out = new Float32Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const a = data[i * 4 + 3] / 255
    out[i * 4] = (data[i * 4] / 255) * a
    out[i * 4 + 1] = (data[i * 4 + 1] / 255) * a
    out[i * 4 + 2] = (data[i * 4 + 2] / 255) * a
    out[i * 4 + 3] = a
  }
  return out
}

/** Grava RGBA premultiplicado (Float32) como WebP com transparência. */
export async function saveWebp(px, w, h, file, { quality = 80, alphaQuality = 90, opaque = false, scale = 1 } = {}) {
  const buf = Buffer.alloc(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3]
    const k = a > 0.0005 ? 1 / a : 0
    buf[i * 4] = Math.round(clamp(px[i * 4] * k) * 255)
    buf[i * 4 + 1] = Math.round(clamp(px[i * 4 + 1] * k) * 255)
    buf[i * 4 + 2] = Math.round(clamp(px[i * 4 + 2] * k) * 255)
    buf[i * 4 + 3] = opaque ? 255 : Math.round(clamp(a) * 255)
  }
  let img = sharp(buf, { raw: { width: w, height: h, channels: 4 } })
  if (scale !== 1) img = img.resize(Math.round(w * scale), Math.round(h * scale), { kernel: 'lanczos3' })
  if (opaque) img = img.removeAlpha()
  const info = await img.webp({ quality, alphaQuality, effort: 6, smartSubsample: true, smartDeblock: true }).toFile(file)
  return info.size
}

/** Também grava um PNG de conferência (fundo xadrez claro sob a transparência) para olhar o resultado. */
export async function savePreview(px, w, h, file, bg = [0.78, 0.74, 0.68]) {
  const buf = Buffer.alloc(w * h * 3)
  for (let i = 0; i < w * h; i++) {
    const a = px[i * 4 + 3]
    for (let c = 0; c < 3; c++) buf[i * 3 + c] = Math.round(clamp(px[i * 4 + c] + bg[c] * (1 - a)) * 255)
  }
  await sharp(buf, { raw: { width: w, height: h, channels: 3 } }).png().toFile(file)
}

/** Composição "A sobre B" de dois buffers RGBA premultiplicados do mesmo tamanho (A por cima). */
export function over(a, b) {
  const out = new Float32Array(a.length)
  for (let i = 0; i < a.length; i += 4) {
    const k = 1 - a[i + 3]
    out[i] = a[i] + b[i] * k
    out[i + 1] = a[i + 1] + b[i + 1] * k
    out[i + 2] = a[i + 2] + b[i + 2] * k
    out[i + 3] = a[i + 3] + b[i + 3] * k
  }
  return out
}

/** Desloca um RGBA premultiplicado (sem dar a volta). */
export function shift(src, w, h, dx, dy) {
  const out = new Float32Array(src.length)
  const ix = Math.round(dx)
  const iy = Math.round(dy)
  for (let y = 0; y < h; y++) {
    const sy = y - iy
    if (sy < 0 || sy >= h) continue
    for (let x = 0; x < w; x++) {
      const sx = x - ix
      if (sx < 0 || sx >= w) continue
      const si = (sy * w + sx) * 4
      const di = (y * w + x) * 4
      out[di] = src[si]
      out[di + 1] = src[si + 1]
      out[di + 2] = src[si + 2]
      out[di + 3] = src[si + 3]
    }
  }
  return out
}

/** Sombra projetada sobre a mesa: a silhueta (alfa) deslocada, desfocada e tingida com a cor de sombra do estúdio. */
export function castShadow(px, w, h, { dx, dy, sigma, opacity, rgb }) {
  const a = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) a[i] = px[i * 4 + 3]
  const moved = new Float32Array(w * h)
  const ix = Math.round(dx)
  const iy = Math.round(dy)
  for (let y = 0; y < h; y++) {
    const sy = y - iy
    if (sy < 0 || sy >= h) continue
    for (let x = 0; x < w; x++) {
      const sx = x - ix
      if (sx >= 0 && sx < w) moved[y * w + x] = a[sy * w + sx]
    }
  }
  const blurred = blurF32(moved, w, h, 1, sigma)
  const out = new Float32Array(w * h * 4)
  for (let i = 0; i < w * h; i++) {
    const al = clamp(blurred[i] * opacity)
    out[i * 4] = (rgb[0] / 255) * al
    out[i * 4 + 1] = (rgb[1] / 255) * al
    out[i * 4 + 2] = (rgb[2] / 255) * al
    out[i * 4 + 3] = al
  }
  return out
}

export const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
export const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)))
export const rgbStr = (c) => `rgb(${c[0]},${c[1]},${c[2]})`

/** Desfoque de lente: cada ponto vira um disco de raio r (o bokeh de uma objetiva). RGBA pré-multiplicado; fora da imagem é transparente. */
export function blurDisc(src, w, h, r) {
  if (r < 0.75) return src
  const R = Math.ceil(r)
  const out = new Float32Array(src.length)
  const rowLen = (w + 1) * 4
  const P = new Float64Array(rowLen * h)
  for (let y = 0; y < h; y++) {
    let a0 = 0
    let a1 = 0
    let a2 = 0
    let a3 = 0
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      a0 += src[i]
      a1 += src[i + 1]
      a2 += src[i + 2]
      a3 += src[i + 3]
      const j = y * rowLen + (x + 1) * 4
      P[j] = a0
      P[j + 1] = a1
      P[j + 2] = a2
      P[j + 3] = a3
    }
  }
  const half = []
  let area = 0
  for (let dy = -R; dy <= R; dy++) {
    const v = r * r - dy * dy
    const k = v >= 0 ? Math.floor(Math.sqrt(v)) : -1
    half.push(k)
    if (k >= 0) area += 2 * k + 1
  }
  const inv = 1 / area
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s0 = 0
      let s1 = 0
      let s2 = 0
      let s3 = 0
      for (let dy = -R; dy <= R; dy++) {
        const yy = y + dy
        const k = half[dy + R]
        if (yy < 0 || yy >= h || k < 0) continue
        const x0 = Math.max(0, x - k)
        const x1 = Math.min(w, x + k + 1)
        const a = yy * rowLen + x1 * 4
        const b = yy * rowLen + x0 * 4
        s0 += P[a] - P[b]
        s1 += P[a + 1] - P[b + 1]
        s2 += P[a + 2] - P[b + 2]
        s3 += P[a + 3] - P[b + 3]
      }
      const o = (y * w + x) * 4
      out[o] = s0 * inv
      out[o + 1] = s1 * inv
      out[o + 2] = s2 * inv
      out[o + 3] = s3 * inv
    }
  }
  return out
}

/** Reduz por média de blocos f×f (RGBA pré-multiplicado). Devolve { px, w, h }. */
export function downscaleF32(src, w, h, f) {
  if (f <= 1) return { px: src, w, h }
  const nw = Math.floor(w / f)
  const nh = Math.floor(h / f)
  const out = new Float32Array(nw * nh * 4)
  const k = 1 / (f * f)
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      let s0 = 0
      let s1 = 0
      let s2 = 0
      let s3 = 0
      for (let dy = 0; dy < f; dy++) {
        for (let dx = 0; dx < f; dx++) {
          const i = ((y * f + dy) * w + (x * f + dx)) * 4
          s0 += src[i]
          s1 += src[i + 1]
          s2 += src[i + 2]
          s3 += src[i + 3]
        }
      }
      const o = (y * nw + x) * 4
      out[o] = s0 * k
      out[o + 1] = s1 * k
      out[o + 2] = s2 * k
      out[o + 3] = s3 * k
    }
  }
  return { px: out, w: nw, h: nh }
}
