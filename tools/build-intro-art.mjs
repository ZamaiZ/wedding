// Gera por código a arte do cenário da abertura (mesa, luz de janela, tecido, grão, renda, papel e plantas).
// Nada é baixado: tudo sai de formas, ruído e a mesma luz/câmera de src/features/intro/studio.json.
// Uso: node tools/build-intro-art.mjs [nome ...] [--preview=pasta]   (sem nome, gera tudo)
// Para trocar por fotos reais, basta gravar arquivos com os mesmos nomes em public/img/intro/ (PNG recortado ou WebP com alfa).
import { mkdir } from 'node:fs/promises'
import studio from '../src/features/intro/studio.json' with { type: 'json' }
import scenery from '../src/features/intro/scenery.json' with { type: 'json' }
import { buildPlant, PLANTS } from './intro-art/plants.mjs'
import { gobo, grain, lace, paper, surface } from './intro-art/textures.mjs'
import { blurF32, saveWebp, savePreview } from './intro-art/util.mjs'

const OUT = 'public/img/intro'
const args = process.argv.slice(2)
const preview = args.find((a) => a.startsWith('--preview='))?.slice(10)
const only = args.filter((a) => !a.startsWith('--'))
const want = (name) => only.length === 0 || only.includes(name)

await mkdir(OUT, { recursive: true })
if (preview) await mkdir(preview, { recursive: true })

let total = 0
const report = (name, size) => {
  total += size
  console.log(`${name.padEnd(26)} ${(size / 1024).toFixed(1).padStart(7)} kB`)
}
const emit = async (name, px, w, h, opts) => {
  report(`${name}.webp`, await saveWebp(px, w, h, `${OUT}/${name}.webp`, opts))
  if (preview) await savePreview(px, w, h, `${preview}/${name}.png`)
}

if (want('surface')) await emit('surface', surface(1600, 1000, studio), 1600, 1000, { quality: 82, opaque: true })
if (want('gobo')) await emit('gobo', await gobo(1280, 800, studio), 1280, 800, { quality: 80, alphaQuality: 70 })
if (want('grain')) await emit('grain', grain(256), 256, 256, { quality: 60, alphaQuality: 45 })
if (want('lace')) await emit('lace', await lace(512), 512, 512, { quality: 76, alphaQuality: 62 })
if (want('paper')) await emit('paper', await paper(512), 512, 512, { quality: 62, alphaQuality: 50 })

for (const layer of scenery.layers) {
  if (!want(layer.id)) continue
  for (const v of await buildPlant(layer, studio, scenery)) await emit(v.name, v.px, v.w, v.h, { quality: v.quality ?? 80, alphaQuality: 90, scale: v.scale ?? 1 })
}
void blurF32
void PLANTS
console.log(`total ${(total / 1024).toFixed(0)} kB`)
