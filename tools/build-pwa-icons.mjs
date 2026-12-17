// Gera os ícones do app instalável (convidados: papel creme; painel admin: tinta escura) com o monograma "D&N" em Great Vibes.
// O texto vira contorno com opentype.js (sem depender de fontes do sistema) e o sharp exporta os PNGs.
// Uso: node tools/build-pwa-icons.mjs
import { mkdir, readFile } from 'node:fs/promises'
import opentype from 'opentype.js'
import sharp from 'sharp'

const OUT = 'public/img/pwa'
const FONT = 'node_modules/@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff'
const MONOGRAM = 'D&N'

const THEMES = {
  guest: { prefix: '', bg: '#fbf9f5', ink: '#75653f', ring: '#b9a37a' },
  admin: { prefix: 'admin-', bg: '#2b2a28', ink: '#d8c49a', ring: '#8a7a55' },
}

const buf = await readFile(FONT)
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
const probe = font.getPath(MONOGRAM, 0, 0, 100).getBoundingBox()
const gw = probe.x2 - probe.x1
const gh = probe.y2 - probe.y1

/** `safe`: fração do lado ocupada pelo monograma (maskable precisa caber no círculo central de 80%). */
function svg(size, t, { safe, ring }) {
  const s = (size * safe) / gw
  const x = size / 2 - ((probe.x1 + gw / 2) * s)
  const y = size / 2 - ((probe.y1 + gh / 2) * s)
  const d = font.getPath(MONOGRAM, 0, 0, 100).toPathData(2)
  const frame = ring
    ? `<rect x="${size * 0.055}" y="${size * 0.055}" width="${size * 0.89}" height="${size * 0.89}" rx="${size * 0.04}" fill="none" stroke="${t.ring}" stroke-width="${size * 0.006}" opacity="0.8"/>`
    : ''
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<rect width="${size}" height="${size}" fill="${t.bg}"/>${frame}` +
      `<path d="${d}" fill="${t.ink}" transform="translate(${x} ${y}) scale(${s})"/></svg>`,
  )
}

await mkdir(OUT, { recursive: true })
for (const t of Object.values(THEMES)) {
  const jobs = [
    [`${t.prefix}icon-192.png`, 192, { safe: 0.68, ring: true }],
    [`${t.prefix}icon-512.png`, 512, { safe: 0.68, ring: true }],
    [`${t.prefix}maskable-512.png`, 512, { safe: 0.56, ring: false }],
    [`${t.prefix}apple-touch-180.png`, 180, { safe: 0.68, ring: false }],
  ]
  for (const [name, size, opts] of jobs) {
    await sharp(svg(size, t, opts)).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}`)
    console.log(name)
  }
}
