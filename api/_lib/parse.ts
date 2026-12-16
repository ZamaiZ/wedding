import * as cheerio from 'cheerio'
import { parsePriceToCents } from '../../src/lib/price.js'

export { parsePriceToCents }

export type ParsedProduct = {
  title: string | null
  description: string | null
  priceCents: number | null
  images: string[]
  videoUrl: string | null
  confidence: 'ok' | 'partial' | 'failed'
}

const BLOCKED_TITLES = [
  'just a moment',
  'access denied',
  'attention required',
  'captcha',
  'robot',
  'verifying you are human',
  'security check',
  'pardon our interruption',
  'acesso negado',
  'verificação de segurança',
]

const clean = (v: string | undefined | null, max: number): string | null => {
  const t = (v ?? '').replace(/\s+/g, ' ').trim()
  return t ? t.slice(0, max) : null
}

function absoluteHttp(raw: string | undefined | null, base: string): string | null {
  if (!raw) return null
  try {
    const u = new URL(raw.trim(), base)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null
  } catch {
    return null
  }
}

type Json = Record<string, unknown>
const asArray = <T,>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v])

function flattenLd(node: unknown, out: Json[] = []): Json[] {
  if (Array.isArray(node)) node.forEach((n) => flattenLd(n, out))
  else if (node && typeof node === 'object') {
    out.push(node as Json)
    flattenLd((node as Json)['@graph'], out)
  }
  return out
}

const isProduct = (o: Json) => asArray(o['@type'] as string | string[]).some((t) => t === 'Product')

function ldProduct($: cheerio.CheerioAPI): Json | null {
  for (const el of $('script[type="application/ld+json"]').toArray()) {
    try {
      const found = flattenLd(JSON.parse($(el).contents().text())).find(isProduct)
      if (found) return found
    } catch {
      /* JSON-LD quebrado é comum; segue para a próxima fonte */
    }
  }
  return null
}

function ldImages(v: unknown): string[] {
  return asArray(v as unknown[]).flatMap((x) =>
    typeof x === 'string' ? [x] : x && typeof x === 'object' && typeof (x as Json).url === 'string' ? [(x as Json).url as string] : [],
  )
}

function ldPrice(offers: unknown): string | number | null {
  for (const o of asArray(offers as Json[])) {
    if (!o || typeof o !== 'object') continue
    const p = (o.price ?? o.lowPrice ?? (o.priceSpecification as Json | undefined)?.price) as string | number | undefined
    if (p != null && p !== '') return p
    const nested = ldPrice(o.offers)
    if (nested != null) return nested
  }
  return null
}

export function parseProduct(html: string, baseUrl: string): ParsedProduct {
  const $ = cheerio.load(html)
  const meta = (key: string) =>
    $(`meta[property="${key}"], meta[name="${key}"]`)
      .toArray()
      .map((e) => $(e).attr('content'))
      .filter((v): v is string => !!v)

  const ld = ldProduct($)
  const ldVideo = ld ? asArray(ld.video as Json | Json[]).map((v) => (v?.contentUrl ?? v?.embedUrl) as string | undefined) : []

  const title = clean(
    (ld?.name as string | undefined) ?? meta('og:title')[0] ?? meta('twitter:title')[0] ?? $('title').first().text(),
    200,
  )
  const description = clean(
    (ld?.description as string | undefined) ?? meta('og:description')[0] ?? meta('twitter:description')[0] ?? meta('description')[0],
    600,
  )
  const priceCents = parsePriceToCents(
    (ld ? ldPrice(ld.offers) : null) ?? meta('product:price:amount')[0] ?? meta('og:price:amount')[0],
  )

  const images: string[] = []
  for (const raw of [...ldImages(ld?.image), ...meta('og:image'), ...meta('og:image:secure_url'), ...meta('twitter:image')]) {
    const abs = absoluteHttp(raw, baseUrl)
    if (abs && !images.includes(abs)) images.push(abs)
    if (images.length >= 8) break
  }

  const videoUrl =
    [...ldVideo, ...meta('og:video:secure_url'), ...meta('og:video:url'), ...meta('og:video')]
      .map((v) => absoluteHttp(v, baseUrl))
      .find((v): v is string => !!v) ?? null

  const blocked = title ? BLOCKED_TITLES.some((b) => title.toLowerCase().includes(b)) : false
  const confidence: ParsedProduct['confidence'] =
    !title || blocked ? 'failed' : images.length > 0 || priceCents != null ? 'ok' : 'partial'

  return {
    title: blocked ? null : title,
    description: blocked ? null : description,
    priceCents: blocked ? null : priceCents,
    images: blocked ? [] : images,
    videoUrl: blocked ? null : videoUrl,
    confidence,
  }
}
