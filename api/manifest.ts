import type { VercelRequest, VercelResponse } from '@vercel/node'

const CODE = /^[a-z0-9]{6,32}$/

/** Manifest do app instalado pelos convidados: abre direto no convite de quem instalou (sem consultar o banco; código errado cai na página de acesso). */
export function guestManifest(code: string) {
  return {
    id: '/',
    name: 'Davi & Nicoly',
    short_name: 'Presentes',
    description: 'Lista de presentes de casamento de Davi & Nicoly.',
    lang: 'pt-BR',
    dir: 'ltr',
    start_url: `/c/${code}`,
    scope: '/',
    display: 'standalone',
    background_color: '#fbf9f5',
    theme_color: '#f4eadc',
    icons: [
      { src: '/img/pwa/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/img/pwa/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/img/pwa/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const raw = req.query.code
  const code = Array.isArray(raw) ? raw[0] : raw
  if (!code || !CODE.test(code)) return res.status(400).json({ ok: false })
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8')
  res.setHeader('Cache-Control', 'public, s-maxage=3600')
  return res.status(200).send(JSON.stringify(guestManifest(code)))
}
