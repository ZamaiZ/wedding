// Plantas do cenário desenhadas por código (gipsófila, trigo, rabo-de-coelho, eucalipto, capim e pétalas).
// Cada planta vira um SVG de formas simples; depois a luz do estúdio é "assada" a partir do alfa (relevo e auto-sombra),
// a sombra de mesa é projetada na direção da chave e o desfoque de cada plano sai da fórmula de lente fina de studio.json.
import { TAU, blurDisc, blurF32, castShadow, downscaleF32, clamp, f2, hex, lerp, over, rasterize, rgbStr, rng, smoothstep } from './util.mjs'

const rad = (d) => (d * Math.PI) / 180
const jit = (c, rnd, a) => rgbStr(c.map((v) => clamp(Math.round(v + rnd.gauss() * a), 0, 255)))
const P = (x, y) => ({ x, y })
const quad = (p0, c, p1, t) => {
  const u = 1 - t
  return P(u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, u * u * p0.y + 2 * u * t * c.y + t * t * p1.y)
}
const quadDir = (p0, c, p1, t) => {
  const u = 1 - t
  const dx = 2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x)
  const dy = 2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y)
  const l = Math.hypot(dx, dy) || 1
  return P(dx / l, dy / l)
}
const pt = (p) => `${f2(p.x)} ${f2(p.y)}`

/** Faixa afilada ao longo de uma curva (haste, folha comprida). */
function ribbon(p0, c, p1, w0, w1, n = 18) {
  const left = []
  const right = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const p = quad(p0, c, p1, t)
    const d = quadDir(p0, c, p1, t)
    const w = lerp(w0, w1, t) / 2
    left.push(P(p.x - d.y * w, p.y + d.x * w))
    right.push(P(p.x + d.y * w, p.y - d.x * w))
  }
  return `M${left.map(pt).join('L')}L${right.reverse().map(pt).join('L')}Z`
}

/** Folha em forma de lente (duas curvas) de `a` até `b`, com largura máxima `w`. */
function blade(a, b, w, bow = 0) {
  const mx = (a.x + b.x) / 2
  const my = (a.y + b.y) / 2
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = Math.hypot(dx, dy) || 1
  const nx = -dy / l
  const ny = dx / l
  const c1 = P(mx + nx * (w + bow), my + ny * (w + bow))
  const c2 = P(mx - nx * (w - bow), my - ny * (w - bow))
  return `M${pt(a)}Q${pt(c1)} ${pt(b)}Q${pt(c2)} ${pt(a)}Z`
}

const svgDoc = (W, H, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`

/** Florzinha de gipsófila: 5 pétalas brancas, miolo verde-claro e meia-sombra para baixo e à direita. */
function flower(x, y, r, rnd) {
  const base = rnd.pick(['#fffdf8', '#fdf9f0', '#f9f2e6', '#fbf0ea', '#fffefa'])
  let s = `<circle cx="${f2(x + r * 0.3)}" cy="${f2(y + r * 0.36)}" r="${f2(r * 0.95)}" fill="#4d3f30" opacity="0.2"/>`
  const rot = rnd() * TAU
  for (let k = 0; k < 5; k++) {
    const a = rot + (k * TAU) / 5
    const px = x + Math.cos(a) * r * 0.5
    const py = y + Math.sin(a) * r * 0.5
    s += `<ellipse cx="${f2(px)}" cy="${f2(py)}" rx="${f2(r * 0.5)}" ry="${f2(r * 0.36)}" transform="rotate(${f2((a * 180) / Math.PI)} ${f2(px)} ${f2(py)})" fill="${base}"/>`
  }
  return s + `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r * 0.2)}" fill="#c8c78b"/>`
}

/** Botão fechado (bolinha esverdeada). */
const bud = (x, y, r, rnd) =>
  `<circle cx="${f2(x + r * 0.3)}" cy="${f2(y + r * 0.35)}" r="${f2(r)}" fill="#4d3f30" opacity="0.18"/><circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" fill="${rnd.pick(['#eef0da', '#e6ecd2', '#f3f1e2'])}"/>`

/** Nuvem de gipsófila: hastes finas que se ramificam e terminam em cachos de florzinhas. */
function gypsophila(rnd, W, H, { root, aim, fan = 1.7, reach = 600, bloom = 1, scale = 1, primaries = 9 }) {
  const stems = []
  const blooms = []
  const stemCols = ['#a3a98a', '#aab091', '#979e7f', '#b0b497']
  const grow = (x, y, ang, len, w, level) => {
    const bend = rnd.range(-0.55, 0.55)
    const end = P(x + Math.cos(ang + bend * 0.45) * len, y + Math.sin(ang + bend * 0.45) * len)
    const ctl = P(x + Math.cos(ang - bend) * len * 0.52, y + Math.sin(ang - bend) * len * 0.52)
    const p0 = P(x, y)
    stems.push(`<path d="M${pt(p0)}Q${pt(ctl)} ${pt(end)}" stroke="${rnd.pick(stemCols)}" stroke-width="${f2(w)}" fill="none" stroke-linecap="round"/>`)
    if (level >= 2) {
      const nf = Math.round((len / 20) * bloom)
      for (let i = 0; i < nf; i++) {
        const p = quad(p0, ctl, end, rnd.range(0.3, 1))
        const rr = rnd.range(2.3, 4.6) * scale
        blooms.push(rnd() < 0.8 ? flower(p.x + rnd.gauss() * 3, p.y + rnd.gauss() * 3, rr, rnd) : bud(p.x + rnd.gauss() * 2.5, p.y + rnd.gauss() * 2.5, rr * 0.55, rnd))
      }
    }
    if (level >= 5 || len < 15) {
      const n = Math.round(rnd.range(4, 8) * bloom)
      for (let i = 0; i < n; i++) blooms.push(flower(end.x + rnd.gauss() * 6 * scale, end.y + rnd.gauss() * 6 * scale, rnd.range(2.6, 5.2) * scale, rnd))
      return
    }
    const kids = level === 0 ? rnd.int(4, 6) : rnd.int(2, 3)
    for (let k = 0; k < kids; k++) {
      const t = k === kids - 1 ? 1 : rnd.range(0.35, 0.9)
      const p = quad(p0, ctl, end, t)
      const dir = quadDir(p0, ctl, end, t)
      const side = (k - (kids - 1) / 2) * rnd.range(0.38, 0.62)
      grow(p.x, p.y, Math.atan2(dir.y, dir.x) + side, len * rnd.range(0.55, 0.76), w * 0.74, level + 1)
    }
  }
  for (let i = 0; i < primaries; i++) {
    const a = aim + ((i - (primaries - 1) / 2) / primaries) * fan + rnd.range(-0.07, 0.07)
    grow(root.x, root.y, a, reach * rnd.range(0.5, 0.78), 2.1 * scale, 0)
  }
  return svgDoc(W, H, stems.join('') + blooms.join(''))
}

/** Espiga de trigo: haste dourada com nós, folhas compridas, grãos em pares e as barbas finas. */
function wheat(rnd, tip, base, { bow = 0.12, ear = 118, awn = 52, scale = 1 } = {}) {
  const ctl = P(lerp(base.x, tip.x, 0.55) + (tip.y - base.y) * bow, lerp(base.y, tip.y, 0.55) - (tip.x - base.x) * bow)
  const d0 = quadDir(base, ctl, tip, 1)
  let s = ''
  // folhas longas na base
  for (let k = 0; k < 2; k++) {
    const t = rnd.range(0.12, 0.3)
    const a = quad(base, ctl, tip, t)
    const dir = quadDir(base, ctl, tip, t)
    const side = k === 0 ? 1 : -1
    const b = P(a.x + dir.x * 190 * scale + side * -dir.y * 70 * scale, a.y + dir.y * 190 * scale + side * dir.x * 70 * scale)
    s += `<path d="${blade(a, b, 6.5 * scale, 6)}" fill="${jit(hex('#a9a461'), rnd, 6)}"/>`
  }
  const stalk = jit(hex('#cdb069'), rnd, 5)
  s += `<path d="${ribbon(base, ctl, tip, 4.2 * scale, 2.6 * scale, 24)}" fill="${stalk}"/>`
  s += `<path d="${ribbon(P(base.x - 0.8, base.y - 0.8), P(ctl.x - 0.8, ctl.y - 0.8), P(tip.x - 0.8, tip.y - 0.8), 1.2, 0.8, 18)}" fill="#f0dca0" opacity="0.7"/>`
  for (const t of [0.36, 0.62]) {
    const p = quad(base, ctl, tip, t)
    s += `<circle cx="${f2(p.x)}" cy="${f2(p.y)}" r="${f2(3.2 * scale)}" fill="#9d8444" opacity="0.7"/>`
  }
  // espiga
  const n = 13
  const earTip = P(tip.x + d0.x * ear * scale, tip.y + d0.y * ear * scale)
  const awns = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const c = P(lerp(tip.x, earTip.x, t), lerp(tip.y, earTip.y, t))
    const w = lerp(9, 2.5, t * t) * scale
    for (const side of [-1, 1]) {
      const sp = P(c.x - d0.y * side * w * 0.55, c.y + d0.x * side * w * 0.55)
      const a = Math.atan2(d0.y, d0.x) + side * rad(17)
      for (const off of [0, 1]) {
        const gx = sp.x + Math.cos(a) * off * 4.2 * scale
        const gy = sp.y + Math.sin(a) * off * 4.2 * scale
        const rx = 3.5 * scale * (1 - t * 0.3)
        const ry = 9.2 * scale * (1 - t * 0.3)
        const col = jit(hex(rnd.pick(['#d6b469', '#cda257', '#dcbc72', '#c79a4f'])), rnd, 6)
        s += `<ellipse cx="${f2(gx + 0.8)}" cy="${f2(gy + 1.1)}" rx="${f2(rx)}" ry="${f2(ry)}" transform="rotate(${f2((a * 180) / Math.PI + 90)} ${f2(gx)} ${f2(gy)})" fill="#4a3a22" opacity="0.2"/>`
        s += `<ellipse cx="${f2(gx)}" cy="${f2(gy)}" rx="${f2(rx)}" ry="${f2(ry)}" transform="rotate(${f2((a * 180) / Math.PI + 90)} ${f2(gx)} ${f2(gy)})" fill="${col}"/>`
        s += `<ellipse cx="${f2(gx - rx * 0.28)}" cy="${f2(gy - ry * 0.22)}" rx="${f2(rx * 0.32)}" ry="${f2(ry * 0.6)}" transform="rotate(${f2((a * 180) / Math.PI + 90)} ${f2(gx)} ${f2(gy)})" fill="#f6e5ae" opacity="0.55"/>`
        const tipP = P(gx + Math.cos(a) * ry, gy + Math.sin(a) * ry)
        const la = a + rnd.range(-0.1, 0.1) - side * 0.12
        const L = awn * scale * rnd.range(0.7, 1.05) * (1 - t * 0.25)
        awns.push(`<path d="M${pt(tipP)}Q${f2(tipP.x + Math.cos(la) * L * 0.5 + side * 2)} ${f2(tipP.y + Math.sin(la) * L * 0.5)} ${f2(tipP.x + Math.cos(la) * L)} ${f2(tipP.y + Math.sin(la) * L)}" stroke="${rnd.pick(['#dcc58f', '#e8d6a2', '#cdb078'])}" stroke-width="${f2(rnd.range(0.7, 1.05))}" fill="none" opacity="0.85" stroke-linecap="round"/>`)
      }
    }
  }
  return s + awns.join('')
}

/** Rabo-de-coelho (Lagurus): haste fina e uma cabeça felpuda feita de centenas de fios. `palette` 'cream' (claro) ou 'tan' (capim seco, mais escuro, para o fundo). */
function lagurus(rnd, tip, base, { head = 1, bow = 0.1, fur = 190, palette = 'cream', stemW = 2.4 } = {}) {
  const ctl = P(lerp(base.x, tip.x, 0.5) + (tip.y - base.y) * bow, lerp(base.y, tip.y, 0.5) - (tip.x - base.x) * bow)
  const d = quadDir(base, ctl, tip, 1)
  const ang = Math.atan2(d.y, d.x)
  const tan = palette === 'tan'
  let s = ''
  for (let k = 0; k < 2; k++) {
    const t = rnd.range(0.08, 0.22)
    const a = quad(base, ctl, tip, t)
    const dir = quadDir(base, ctl, tip, t)
    const side = k === 0 ? 1 : -1
    const b = P(a.x + dir.x * 150 * (tan ? 1.6 : 1) + side * -dir.y * 55, a.y + dir.y * 150 * (tan ? 1.6 : 1) + side * dir.x * 55)
    s += `<path d="${blade(a, b, 3.6 * (tan ? 1.8 : 1), 4)}" fill="${jit(hex(tan ? '#a39a63' : '#b3ad7a'), rnd, 6)}"/>`
  }
  s += `<path d="${ribbon(P(base.x + 1.2, base.y + 1.6), P(ctl.x + 1.2, ctl.y + 1.6), P(tip.x + 1.2, tip.y + 1.6), stemW, stemW * 0.65, 20)}" fill="#3f3226" opacity="0.18"/>`
  s += `<path d="${ribbon(base, ctl, tip, stemW, stemW * 0.65, 20)}" fill="${jit(hex(tan ? '#9d8c5a' : '#b9a870'), rnd, 5)}"/>`
  const cx = tip.x + d.x * 19 * head
  const cy = tip.y + d.y * 19 * head
  const A = 21 * head
  const B = 11 * head
  const rot = f2((ang * 180) / Math.PI)
  s += `<ellipse cx="${f2(cx + 2 * head)}" cy="${f2(cy + 2.6 * head)}" rx="${f2(A)}" ry="${f2(B)}" transform="rotate(${rot} ${f2(cx)} ${f2(cy)})" fill="#4a3a22" opacity="0.17"/>`
  s += `<ellipse cx="${f2(cx)}" cy="${f2(cy)}" rx="${f2(A)}" ry="${f2(B)}" transform="rotate(${rot} ${f2(cx)} ${f2(cy)})" fill="${tan ? '#cdb98a' : '#e4d6b4'}" opacity="0.9"/>`
  const lx = -Math.SQRT1_2
  const ly = -Math.SQRT1_2
  const lit = tan ? ['#f4e8c8', '#ecdcb4', '#f8eed6'] : ['#fffaf0', '#fbf3e0', '#f7ecd2']
  const mid = tan ? ['#d8c391', '#cdb683', '#dfcb9b'] : ['#efe2c3', '#e6d6b0', '#f3e8cf']
  const shade = tan ? ['#a28a5a', '#977f50', '#ae9764'] : ['#c9b383', '#bfa673', '#d3bf93']
  for (let i = 0; i < fur; i++) {
    const u = rnd.range(-0.9, 0.9)
    const v = rnd.range(-0.75, 0.75)
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const x0 = cx + u * A * 0.8 * ca - v * B * 0.8 * sa
    const y0 = cy + u * A * 0.8 * sa + v * B * 0.8 * ca
    const outx = (u * ca - v * sa * 0.9) * 0.9 + rnd.range(-0.35, 0.35)
    const outy = (u * sa + v * ca * 0.9) * 0.9 + rnd.range(-0.35, 0.35)
    const ol = Math.hypot(outx, outy) || 1
    const len = rnd.range(6, 13) * head
    const x1 = x0 + (outx / ol) * len
    const y1 = y0 + (outy / ol) * len
    const facing = (outx / ol) * lx + (outy / ol) * ly
    const col = facing > 0.25 ? rnd.pick(lit) : facing < -0.3 ? rnd.pick(shade) : rnd.pick(mid)
    s += `<path d="M${f2(x0)} ${f2(y0)}Q${f2((x0 + x1) / 2 + rnd.range(-1.5, 1.5) * head)} ${f2((y0 + y1) / 2 + rnd.range(-1.5, 1.5) * head)} ${f2(x1)} ${f2(y1)}" stroke="${col}" stroke-width="${f2(rnd.range(0.5, 0.95) * Math.sqrt(head))}" fill="none" opacity="${f2(rnd.range(0.4, 0.85))}" stroke-linecap="round"/>`
  }
  return s
}

/** Contorno de folha ovalada (gota arredondada) de `a` (base) até `b` (ponta), com meia-largura `w`. */
function leafPath(a, b, w, skew = 0, round = 0.92) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = Math.hypot(dx, dy) || 1
  const ux = dx / l
  const uy = dy / l
  const nx = -uy
  const ny = ux
  const wl = w * (1 + skew)
  const wr = w * (1 - skew)
  const c = (t, k) => P(a.x + ux * l * t + nx * k, a.y + uy * l * t + ny * k)
  return `M${pt(a)}C${pt(c(0.04, wl * 1.3 * round))} ${pt(c(0.74, wl * 1.22 * round))} ${pt(b)}C${pt(c(0.74, -wr * 1.22 * round))} ${pt(c(0.04, -wr * 1.3 * round))} ${pt(a)}Z`
}

/** Eucalipto "silver dollar": haste avermelhada e pares de folhas ovaladas azul-acinzentadas, com nervura e pó prateado. */
function eucalyptus(rnd, base, tip, { pairs = 9, leaf = 26, bow = 0.16, scale = 1 } = {}) {
  const ctl = P(lerp(base.x, tip.x, 0.5) + (tip.y - base.y) * bow, lerp(base.y, tip.y, 0.5) - (tip.x - base.x) * bow)
  let s = `<path d="${ribbon(P(base.x + 2.4, base.y + 3.4), P(ctl.x + 2.4, ctl.y + 3.4), P(tip.x + 2.4, tip.y + 3.4), 5 * scale, 2.2 * scale, 24)}" fill="#3f3226" opacity="0.22"/>`
  s += `<path d="${ribbon(base, ctl, tip, 4.8 * scale, 2 * scale, 24)}" fill="${jit(hex('#8a6a5c'), rnd, 5)}"/>`
  s += `<path d="${ribbon(P(base.x - 1, base.y - 1), P(ctl.x - 1, ctl.y - 1), P(tip.x - 1, tip.y - 1), 1.3 * scale, 0.7 * scale, 18)}" fill="#c9a595" opacity="0.55"/>`
  const defs = []
  const leaves = []
  for (let i = 0; i < pairs; i++) {
    const t = lerp(0.1, 0.98, i / (pairs - 1))
    const p = quad(base, ctl, tip, t)
    const d = quadDir(base, ctl, tip, t)
    const stemAng = Math.atan2(d.y, d.x)
    const r = lerp(leaf, leaf * 0.5, t) * scale * rnd.range(0.88, 1.1)
    const sides = i === pairs - 1 ? [0] : [-1, 1]
    for (const side of sides) {
      const a = side === 0 ? stemAng : stemAng + side * rad(rnd.range(48, 86)) + rnd.range(-0.08, 0.08)
      const pet = 8 * scale
      const fore = rnd.range(0.82, 1) // algumas folhas giram em perspectiva (mais estreitas)
      const rx = r * 0.98 * fore
      const ry = r * 1.06
      const b0 = P(p.x + Math.cos(a) * pet, p.y + Math.sin(a) * pet)
      const b1 = P(b0.x + Math.cos(a) * ry * 2, b0.y + Math.sin(a) * ry * 2)
      const lc = P((b0.x + b1.x) / 2, (b0.y + b1.y) / 2)
      const body = leafPath(b0, b1, rx, rnd.range(-0.1, 0.1))
      const gid = `g${i}_${side + 1}_${Math.round(rnd() * 1e5)}`
      defs.push(`<radialGradient id="${gid}" gradientUnits="userSpaceOnUse" cx="${f2(lc.x - rx * 0.3)}" cy="${f2(lc.y - ry * 0.34)}" r="${f2(Math.max(rx, ry) * 1.45)}"><stop offset="0" stop-color="${jit(hex('#d9e0d6'), rnd, 4)}"/><stop offset="0.5" stop-color="${jit(hex('#b3c0b0'), rnd, 5)}"/><stop offset="1" stop-color="${jit(hex('#8a9c8b'), rnd, 5)}"/></radialGradient>`)
      leaves.push(`<path d="M${pt(p)}L${pt(b0)}" stroke="#7a6256" stroke-width="${f2(2 * scale)}" stroke-linecap="round"/>`)
      leaves.push(`<path d="${body}" transform="translate(${f2(3.4 * scale)} ${f2(4.4 * scale)})" fill="#3a2e22" opacity="0.28"/>`)
      leaves.push(`<path d="${body}" fill="url(#${gid})"/>`)
      leaves.push(`<path d="${body}" fill="#f1f5f1" opacity="0.14"/>`)
      leaves.push(`<path d="${body}" fill="none" stroke="#617d70" stroke-width="${f2(1 * scale)}" opacity="0.4"/>`)
      leaves.push(`<path d="M${pt(b0)}L${pt(b1)}" stroke="#e1eae4" stroke-width="${f2(1.3 * scale)}" opacity="0.7" stroke-linecap="round"/>`)
      for (let v = 0; v < 5; v++) {
        const tt = 0.14 + (v + 1) * 0.13
        const m = P(lerp(b0.x, b1.x, tt), lerp(b0.y, b1.y, tt))
        for (const vs of [-1, 1]) {
          const e = P(m.x - Math.sin(a) * vs * rx * 0.6 + Math.cos(a) * ry * 0.2, m.y + Math.cos(a) * vs * rx * 0.6 + Math.sin(a) * ry * 0.2)
          leaves.push(`<path d="M${pt(m)}L${pt(e)}" stroke="#d6e1d9" stroke-width="${f2(0.7 * scale)}" opacity="0.32"/>`)
        }
      }
    }
  }
  return s + `<defs>${defs.join('')}</defs>` + leaves.join('')
}

/** Pétala solta (gota translúcida) para pousar na mesa. */
function petal(rnd, x, y, r, rot) {
  const col = hex(rnd.pick(['#f8f1e5', '#f3e4da', '#efd8d1', '#faf5ea', '#e8d0c9', '#f5e9d6']))
  const d = `M0 ${f2(-r)}C${f2(r * 0.95)} ${f2(-r * 0.75)} ${f2(r * 0.85)} ${f2(r * 0.55)} 0 ${f2(r)}C${f2(-r * 0.85)} ${f2(r * 0.55)} ${f2(-r * 0.95)} ${f2(-r * 0.75)} 0 ${f2(-r)}Z`
  return `<g transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(rot)})"><path d="${d}" fill="${rgbStr(col)}" opacity="0.96"/><path d="${d}" transform="scale(0.62 0.78) translate(${f2(-r * 0.18)} ${f2(-r * 0.1)})" fill="#ffffff" opacity="0.38"/><path d="M0 ${f2(-r * 0.8)}Q${f2(r * 0.12)} 0 0 ${f2(r * 0.82)}" stroke="#c9b3a3" stroke-width="0.9" fill="none" opacity="0.75"/></g>`
}

/** Capim seco alto (plumas macias, tom de palha) para os planos de fundo. */
function plumes(rnd, W, H, { count = 6 }) {
  let s = ''
  for (let i = 0; i < count; i++) {
    const base = P(W + 40, H * rnd.range(0.05, 0.55))
    const tip = P(W * rnd.range(0.12, 0.6), H * rnd.range(0.3, 0.92))
    s += lagurus(rnd, tip, base, { head: rnd.range(2.6, 3.6), bow: rnd.range(-0.35, 0.3), fur: 520, palette: 'tan', stemW: 7 })
  }
  return svgDoc(W, H, s)
}

/** Receitas de cada peça (o desenho e como compor). */
export const PLANTS = {
  gypsophila: ({ seed, w, h }) => gypsophila(rng(seed), w, h, { root: P(-30, h * 0.5), aim: 0.1, fan: 1.9, reach: 420, bloom: 0.5, scale: 1.5, primaries: 7 }),
  wheat: ({ seed, w, h }) => {
    const rnd = rng(seed)
    let s = ''
    const base = (i) => P(w + 50 - i * 16, h + 50)
    const tips = [P(w * 0.16, h * 0.38), P(w * 0.3, h * 0.2), P(w * 0.46, h * 0.1), P(w * 0.08, h * 0.6), P(w * 0.6, h * 0.3), P(w * 0.2, h * 0.5), P(w * 0.38, h * 0.32)]
    tips.forEach((tp, i) => (s += wheat(rnd, tp, base(i), { bow: rnd.range(0.04, 0.2), scale: rnd.range(1.0, 1.25), ear: rnd.range(105, 135), awn: rnd.range(46, 64) })))
    const lag = [P(w * 0.34, h * 0.5), P(w * 0.24, h * 0.66), P(w * 0.5, h * 0.5), P(w * 0.44, h * 0.62)]
    lag.forEach((tp, i) => (s += lagurus(rnd, tp, P(w + 20 - i * 26, h + 50), { head: rnd.range(1.3, 1.7), bow: rnd.range(-0.1, 0.2), stemW: 3 })))
    for (let i = 0; i < 7; i++) s += petal(rnd, rnd.range(w * 0.35, w * 0.95), rnd.range(h * 0.62, h * 0.97), rnd.range(12, 19), rnd.range(0, 360))
    return svgDoc(w, h, s)
  },
  eucalyptus: ({ seed, w, h }) => {
    const rnd = rng(seed)
    let s = ''
    s += gypsophila(rnd, w, h, { root: P(w * 0.1, h + 20), aim: -1.0, fan: 1.3, reach: 380, bloom: 0.7, scale: 1.0, primaries: 6 }).replace(/<svg[^>]*>|<\/svg>/g, '')
    s += eucalyptus(rnd, P(-30, h + 30), P(w * 0.62, h * 0.16), { pairs: 10, leaf: 34, bow: 0.14 })
    s += eucalyptus(rnd, P(w * 0.05, h + 30), P(w * 0.82, h * 0.64), { pairs: 8, leaf: 28, bow: -0.1 })
    for (let i = 0; i < 6; i++) s += petal(rnd, rnd.range(w * 0.45, w * 0.95), rnd.range(h * 0.58, h * 0.95), rnd.range(11, 17), rnd.range(0, 360))
    return svgDoc(w, h, s)
  },
  plumes: ({ seed, w, h }) => plumes(rng(seed), w, h, { count: 6 }),
  branch: ({ seed, w, h }) => {
    const rnd = rng(seed)
    return svgDoc(w, h, eucalyptus(rnd, P(w + 20, h * 0.3), P(w * 0.1, h * 0.5), { pairs: 7, leaf: 62, bow: 0.12 }) + eucalyptus(rnd, P(w + 20, h * 0.5), P(w * 0.38, h * 0.9), { pairs: 5, leaf: 50, bow: -0.16 }))
  },
}

/**
 * Luz de estúdio assada na planta: a partir do alfa borrado vira um relevo (realce nas bordas voltadas para a chave,
 * sombra nas opostas) e uma auto-sombra (o que está a favor da luz cobre o que está atrás).
 */
function relight(px, W, H, studio, { edge = 1, shade = 0.5, sigma = 1.7 }) {
  const az = rad(studio.light.azimuth)
  const el = rad(studio.light.elevation)
  const L = { x: Math.cos(az) * Math.cos(el), y: Math.sin(az) * Math.cos(el), z: Math.sin(el) }
  const a = new Float32Array(W * H)
  for (let i = 0; i < W * H; i++) a[i] = px[i * 4 + 3]
  const hmap = blurF32(a, W, H, 1, sigma)
  const wide = blurF32(a, W, H, 1, sigma * 5)
  const out = new Float32Array(px)
  const dist = sigma * 6
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x
      if (a[i] < 0.002) continue
      const gx = (hmap[i + 1] - hmap[i - 1]) * 0.5
      const gy = (hmap[i + W] - hmap[i - W]) * 0.5
      const k = 5.5 * edge
      const nx = -gx * k
      const ny = -gy * k
      const il = 1 / Math.sqrt(nx * nx + ny * ny + 1)
      const lit = (nx * il * L.x + ny * il * L.y + il * L.z) / L.z
      // auto-sombra: quanto há de planta entre este ponto e a luz
      const sx = Math.round(x + L.x * dist)
      const sy = Math.round(y + L.y * dist)
      const occ = sx >= 0 && sx < W && sy >= 0 && sy < H ? wide[sy * W + sx] : 0
      const f = clamp(1 + (lit - 1) * 0.9 - occ * shade * 0.55 + 0.04, 0.55, 1.32)
      out[i * 4] = px[i * 4] * f * 1.01
      out[i * 4 + 1] = px[i * 4 + 1] * f
      out[i * 4 + 2] = px[i * 4 + 2] * f * 0.985
    }
  }
  return out
}

/** Monta uma peça: desenha, acende, projeta a sombra de mesa e gera as variantes desfocadas pelo plano de profundidade. */
/** Esmaece as bordas do arquivo que não ficam coladas na tela (a planta nunca termina num corte reto). */
function fadeEdges(px, w, h, edges, frac = 0.16) {
  const out = new Float32Array(px)
  for (let y = 0; y < h; y++) {
    const my = (edges.includes('t') ? smoothstep(0, 1, Math.min(1, (y + 1) / (h * frac))) : 1) * (edges.includes('b') ? smoothstep(0, 1, Math.min(1, (h - y) / (h * frac))) : 1)
    for (let x = 0; x < w; x++) {
      const mx = (edges.includes('l') ? smoothstep(0, 1, Math.min(1, (x + 1) / (w * frac))) : 1) * (edges.includes('r') ? smoothstep(0, 1, Math.min(1, (w - x) / (w * frac))) : 1)
      const m = my * mx
      const i = (y * w + x) * 4
      out[i] *= m
      out[i + 1] *= m
      out[i + 2] *= m
      out[i + 3] *= m
    }
  }
  return out
}

/** Realces claros viram luz "estourada" antes do desfoque; assim o bokeh nasce de discos brilhantes, como numa objetiva. */
function highlightBloom(px, gain, lo = 0.76) {
  const out = new Float32Array(px)
  for (let i = 0; i < px.length; i += 4) {
    const a = px[i + 3]
    if (a < 0.02) continue
    const lum = (0.3 * px[i] + 0.55 * px[i + 1] + 0.15 * px[i + 2]) / a
    const k = 1 + (gain - 1) * smoothstep(lo, 0.97, lum)
    out[i] *= k
    out[i + 1] *= k
    out[i + 2] *= k
    out[i + 3] *= k
  }
  return out
}

/** Limita o alfa com um joelho suave (sem platôs de borda dura) mantendo a cor; mantém o pré-multiplicado válido. */
function softClamp(px) {
  const out = new Float32Array(px)
  for (let i = 0; i < px.length; i += 4) {
    const a = out[i + 3]
    if (a < 0.0005) continue
    const a2 = a < 0.72 ? a : 0.72 + 0.28 * (1 - Math.exp(-(a - 0.72) / 0.28))
    const k = a2 / a
    out[i + 3] = a2
    out[i] = Math.min(a2, out[i] * k)
    out[i + 1] = Math.min(a2, out[i + 1] * k)
    out[i + 2] = Math.min(a2, out[i + 2] * k)
  }
  return out
}

/** A luz de chave é quente: o branco da planta vira creme, não branco de papel. */
function warmTint(px, [r, g, b]) {
  const out = new Float32Array(px)
  for (let i = 0; i < px.length; i += 4) {
    out[i] *= r
    out[i + 1] *= g
    out[i + 2] *= b
  }
  return out
}

export async function buildPlant(layer, studio, scenery) {
  const recipe = PLANTS[layer.art]
  if (!recipe) throw new Error(`receita desconhecida: ${layer.art}`)
  const { w, h } = layer.asset
  const design = layer.design ?? layer.asset
  // o desenho é feito no tamanho de projeto e rasterizado no tamanho do arquivo (a viewBox faz a escala)
  const svg = recipe({ seed: layer.seed ?? 1, w: design.w, h: design.h }).replace(/^<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${design.w} ${design.h}">`)
  const raster = await rasterize(svg, w, h)
  const k = w / (layer.place.landscape.w * scenery.refScale) // px do arquivo por px de tela (na escala de referência)
  const ks = w / design.w
  let px = relight(raster, w, h, studio, { ...layer.light, sigma: (layer.light?.sigma ?? 1.7) * ks })
  px = warmTint(px, [0.965, 0.935, 0.88])
  px = fadeEdges(px, w, h, layer.fade ?? [])
  if (layer.lying) {
    const rgb = studio.light.shadowRgb.split(',').map((v) => Number(v.trim()))
    const az = rad(studio.light.azimuth)
    const t = Math.tan(rad(studio.light.elevation))
    const dir = { x: -Math.cos(az) / t, y: -Math.sin(az) / t }
    let under = castShadow(px, w, h, { dx: dir.x * 7 * k, dy: dir.y * 7 * k, sigma: 6 * k, opacity: 0.3, rgb })
    under = over(castShadow(px, w, h, { dx: dir.x * 1.8 * k, dy: dir.y * 1.8 * k, sigma: 1.6 * k, opacity: 0.45, rgb }), under)
    px = over(px, under)
  }
  const cocPx = (focus) => (studio.camera.A * Math.abs(layer.z - focus)) / layer.z
  const focuses = layer.focusShift ? [1.0, studio.camera.zCard] : [(1.0 + studio.camera.zCard) / 2]
  const out = []
  focuses.forEach((fcs, i) => {
    const sigma = cocPx(fcs) * k
    let res
    if (sigma < 0.3) res = { px, w, h }
    else if (sigma < 2.5) res = { px: blurF32(px, w, h, 4, sigma), w, h }
    else {
      // desfoque de lente (disco) sobre luz estourada, feito já na resolução reduzida
      const f = sigma >= 8 ? 4 : 2
      const gain = sigma >= 6 ? 1.6 : 1.12
      const small = downscaleF32(highlightBloom(px, gain), w, h, f)
      res = { px: softClamp(blurDisc(small.px, small.w, small.h, (sigma * 1.55) / f)), w: small.w, h: small.h }
    }
    out.push({ name: focuses.length === 1 ? layer.id : `${layer.id}-${'ab'[i]}`, px: res.px, w: res.w, h: res.h, quality: sigma > 4 ? 72 : 80 })
  })
  return out
}

void smoothstep
