// Texturas do cenário geradas por código: mesa, luz de janela (gobo), grão, renda e papel.
import { TAU, blurF32, clamp, f2, fbm, hex, lerp, rasterize, rng, smoothstep, valueNoise } from './util.mjs'

/** Mesa de gesso greige: nuvens largas, marcas finas de desempenadeira e grão de reboco, de luminosidade quase uniforme (a poça de luz é um gradiente posto por px na página). Opaca. */
export function surface(W, H, studio) {
  const px = new Float32Array(W * H * 4)
  const noise = valueNoise(11)
  const fineNoise = valueNoise(12)
  const dither = rng(5)
  const lit = hex('#f1e8d8')
  const mid = hex('#dcd1be')
  const shade = hex('#bdb19d')
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W
      const v = y / H
      const cloud = fbm(noise, u * 3.1, v * 2.1, 5) - 0.5
      // marcas de desempenadeira: faixas longas e fracas; e um grão fino de reboco
      const trowel = fbm(fineNoise, x * 0.006 + y * 0.002, y * 0.03 - x * 0.004, 3) - 0.5
      const plaster = fbm(fineNoise, x * 0.18, y * 0.18, 2) - 0.5
      const lum = 0.8 + 0.07 * cloud + 0.05 * trowel + 0.03 * plaster
      const t1 = smoothstep(0.5, 0.86, lum)
      const t2 = smoothstep(0.86, 1.12, lum)
      const i = (y * W + x) * 4
      for (let c = 0; c < 3; c++) {
        const base = lerp(lerp(shade[c], mid[c], t1), lit[c], t2)
        px[i + c] = clamp((base + (dither() - 0.5) * 1.6) / 255)
      }
      px[i + 3] = 1
    }
  }
  return px
}

/** Luz de janela: barras dos montantes e sombras difusas de folhas, na cor de sombra do estúdio, em RGBA. */
export async function gobo(W, H, studio) {
  const rgb = studio.light.shadowRgb.split(',').map((v) => Number(v.trim()))
  const r = rng(77)
  // montantes da janela: duas famílias de barras (a janela fica fora da cena, então as bordas são bem macias)
  let bars = ''
  const bar = (x0, y0, x1, y1, w) => `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#000" stroke-width="${w}"/>`
  for (const o of [-180, 520]) bars += bar(o, -80, o + 1500, 1300, 58) // "\" quase diagonal
  bars += bar(760, -100, 40, 980, 40) // "/" mais curta
  // galho com folhas, fora da janela, lançando sombra no canto superior direito
  let leaves = ''
  const bx = (t) => W * (1.08 - 0.55 * t)
  const by = (t) => H * (-0.04 + 0.42 * t * t + 0.1 * t)
  leaves += `<path d="M${W * 1.08} ${-H * 0.04} Q ${W * 0.85} ${H * 0.06} ${W * 0.52} ${H * 0.34}" stroke="#000" stroke-width="7" fill="none"/>`
  for (let i = 0; i < 70; i++) {
    const t = r()
    const x = bx(t) + r.gauss() * 20
    const y = by(t) + r.gauss() * 20
    const ang = (r.range(-70, 70) + 40) * (Math.PI / 180) + (r() < 0.5 ? 0 : Math.PI)
    const len = r.range(70, 130) * (1 - t * 0.35)
    leaves += `<ellipse cx="${f2(x)}" cy="${f2(y)}" rx="${f2(len * 0.5)}" ry="${f2(len * 0.2)}" transform="rotate(${f2((ang * 180) / Math.PI)} ${f2(x)} ${f2(y)})" fill="#000"/>`
  }
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${inner}</svg>`
  const barsPx = blurF32(await rasterize(svg(bars), W, H), W, H, 4, 11)
  const leafPx = blurF32(await rasterize(svg(leaves), W, H), W, H, 4, 15)
  const out = new Float32Array(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    const a = clamp(barsPx[i * 4 + 3] * 0.085 + leafPx[i * 4 + 3] * 0.12)
    out[i * 4] = (rgb[0] / 255) * a
    out[i * 4 + 1] = (rgb[1] / 255) * a
    out[i * 4 + 2] = (rgb[2] / 255) * a
    out[i * 4 + 3] = a
  }
  return out
}

/** Grão de filme: ruído claro/escuro que se repete sem emenda, para unificar a imagem. */
export function grain(S = 256) {
  const r = rng(91)
  const white = new Float32Array(S * S)
  for (let i = 0; i < white.length; i++) white[i] = r.gauss() * 0.6
  const soft = blurF32(white, S, S, 1, 0.8, true)
  const px = new Float32Array(S * S * 4)
  for (let i = 0; i < S * S; i++) {
    const g = clamp(white[i] * 0.62 + soft[i] * 1.7, -1, 1)
    const a = Math.abs(g) * 0.2
    const c = g >= 0 ? 1 : 0.16
    px[i * 4] = c * a
    px[i * 4 + 1] = c * a * 0.97
    px[i * 4 + 2] = c * a * 0.92
    px[i * 4 + 3] = a
  }
  return px
}

/** Renda do forro: anéis com rosetas, flores nos cantos e pontos, em fios claros com relevo; repete sem emenda (512). */
export async function lace(S = 512) {
  const cells = 4
  const U = S / cells
  const thread = '#fffbf1'
  const dark = '#8a7656'
  const motif = (cx, cy) => {
    let g = ''
    const ring = (r, w) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke-width="${w}"/>`
    g += ring(U * 0.36, 2.6) + ring(U * 0.29, 1.4)
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 360
      g += `<ellipse cx="${cx}" cy="${cy - U * 0.15}" rx="${U * 0.05}" ry="${U * 0.12}" transform="rotate(${a} ${cx} ${cy})" fill="none" stroke-width="1.6"/>`
    }
    g += `<circle cx="${cx}" cy="${cy}" r="${U * 0.045}" fill="currentColor" stroke="none"/>`
    // pétalas de ligação até as flores dos cantos
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x0 = cx + sx * U * 0.26
      const y0 = cy + sy * U * 0.26
      const x1 = cx + sx * U * 0.5
      const y1 = cy + sy * U * 0.5
      g += `<path d="M${x0} ${y0} Q ${cx + sx * U * 0.43} ${cy + sy * U * 0.3} ${x1} ${y1}" fill="none" stroke-width="1.8"/>`
      g += `<path d="M${x0} ${y0} Q ${cx + sx * U * 0.3} ${cy + sy * U * 0.43} ${x1} ${y1}" fill="none" stroke-width="1.8"/>`
    }
    return g
  }
  const corner = (cx, cy) => {
    let g = ''
    for (let k = 0; k < 4; k++) {
      const a = k * 90 + 45
      g += `<ellipse cx="${cx}" cy="${cy - U * 0.075}" rx="${U * 0.045}" ry="${U * 0.085}" transform="rotate(${a} ${cx} ${cy})" fill="none" stroke-width="1.6"/>`
    }
    g += `<circle cx="${cx}" cy="${cy}" r="${U * 0.028}" fill="currentColor" stroke="none"/>`
    return g
  }
  const dots = (cx, cy) => [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].map(([dx, dy]) => `<circle cx="${cx + dx * U}" cy="${cy + dy * U}" r="2.1" fill="currentColor" stroke="none"/>`).join('')
  let body = ''
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      const cx = (i + 0.5) * U
      const cy = (j + 0.5) * U
      body += motif(cx, cy) + corner(i * U, j * U) + dots(cx, cy)
    }
  }
  const make = (color, w, dx, dy) =>
    `<g color="${color}" stroke="${color}" stroke-linecap="round" transform="translate(${dx} ${dy})">${body}</g>`
  // o motivo sai um pouco da borda: desenhado 9 vezes (grade 3×3) e recortado no miolo, para repetir sem emenda
  const tiles = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => `<g transform="translate(${i * S} ${j * S})">${make(dark, 1, 1.2, 1.6)}${make(thread, 1, 0, 0)}</g>`))
  return rasterize(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${tiles.join('')}</svg>`, S, S)
}

/** Fibras de papel de algodão e manchas muito leves (repete sem emenda). */
export async function paper(S = 512) {
  const r = rng(61)
  let fibers = ''
  const draw = (x, y, d, color, w, a) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const px = x + ox
      const py = y + oy
      if (px < -80 || px > S + 80 || py < -80 || py > S + 80) continue
      fibers += `<path d="${d.replace(/X/g, f2(px)).replace(/Y/g, f2(py))}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" opacity="${a}"/>`
    }
  }
  for (let i = 0; i < 2400; i++) {
    const x = r() * S
    const y = r() * S
    const ang = r() * TAU
    const len = r.range(5, 20)
    const bend = r.range(-0.5, 0.5) * len
    const dx = Math.cos(ang) * len
    const dy = Math.sin(ang) * len
    const d = `M X Y q ${f2(dx / 2 - dy * bend * 0.01)} ${f2(dy / 2 + dx * bend * 0.01)} ${f2(dx)} ${f2(dy)}`
    const light = r() < 0.55
    draw(x, y, d, light ? '#fffdf6' : '#9c8664', r.range(0.4, 0.8), light ? r.range(0.16, 0.34) : r.range(0.06, 0.14))
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${fibers}</svg>`
  const px = await rasterize(svg, S, S)
  // manchas largas e leves (nuvens de ± 3%)
  const noise = valueNoise(63)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const n = fbm(noise, (x / S) * 4, (y / S) * 4, 4, 4, 4) - 0.5
      const i = (y * S + x) * 4
      const k = n * 0.06
      if (k > 0) {
        px[i] += k
        px[i + 1] += k * 0.98
        px[i + 2] += k * 0.92
        px[i + 3] = Math.min(1, px[i + 3] + k)
      } else {
        const a = -k
        px[i] += 0.4 * a
        px[i + 1] += 0.32 * a
        px[i + 2] += 0.24 * a
        px[i + 3] = Math.min(1, px[i + 3] + a)
      }
    }
  }
  return px
}
