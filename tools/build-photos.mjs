// Gera as fotos dos quadros (retrato 3:4) em 2 tamanhos. Uso: node tools/build-photos.mjs
import sharp from 'sharp'

const jobs = [
  ['casal', 'frame-casal'],
  ['davi', 'frame-davi'],
  ['nicoly', 'frame-nicoly'],
]
for (const [src, out] of jobs) {
  for (const w of [640, 1080]) {
    await sharp(`assets/originals/${src}.webp`)
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(`public/img/${out}-${w}.webp`)
  }
}
console.log('ok')
