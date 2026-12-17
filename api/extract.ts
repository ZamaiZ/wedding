import { randomUUID } from 'node:crypto'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z } from 'zod'
import type { ExtractedItem } from '../src/types.js'
import { HttpError, requireAdmin } from './_lib/auth.js'
import { rehostImage } from './_lib/images.js'
import { parseProduct } from './_lib/parse.js'
import { rateLimit } from './_lib/ratelimit.js'
import { FetchError, safeFetch, UnsafeUrlError } from './_lib/ssrf.js'

export type ExtractDeps = {
  requireAdmin: (authHeader?: string) => Promise<{ email: string }>
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>
  fetchPage: (url: string) => Promise<{ finalUrl: string; contentType: string; body: Buffer }>
  rehost: (url: string) => Promise<string | null>
}

const bodySchema = z.object({
  urls: z
    .array(
      z
        .string()
        .trim()
        .max(2048)
        .refine((u) => /^https?:\/\//i.test(u) && URL.canParse(u), 'url inválida'),
    )
    .min(1)
    .max(20),
})

const CONCURRENCY = 4
const MAX_IMAGES = 4

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    }),
  )
  return out
}

function decodeHtml(body: Buffer, contentType: string): string {
  let charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1]
  if (!charset) charset = /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.subarray(0, 2048).toString('latin1'))?.[1]
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(body)
  } catch {
    return body.toString('utf8')
  }
}

function describeError(e: unknown): string {
  if (e instanceof UnsafeUrlError) return 'URL não permitida'
  if (e instanceof FetchError) return e.message
  return 'Falha ao ler o link'
}

async function extractOne(url: string, deps: ExtractDeps): Promise<ExtractedItem> {
  const failed = (error: string): ExtractedItem => ({
    sourceUrl: url,
    status: 'failed',
    title: null,
    description: null,
    priceCents: null,
    images: [],
    videoUrl: null,
    error,
  })
  try {
    const page = await deps.fetchPage(url)
    if (!/html|xml/i.test(page.contentType)) return failed('O link não é uma página de produto')
    const p = parseProduct(decodeHtml(page.body, page.contentType), page.finalUrl)
    if (p.confidence === 'failed') return failed('Página bloqueada ou sem dados do produto. Preencha à mão.')
    const hosted = (await Promise.all(p.images.slice(0, MAX_IMAGES).map((i) => deps.rehost(i)))).filter((i): i is string => !!i)
    return {
      sourceUrl: url,
      status: p.confidence,
      title: p.title,
      description: p.description,
      priceCents: p.priceCents,
      images: hosted,
      videoUrl: p.videoUrl,
    }
  } catch (e) {
    return failed(describeError(e))
  }
}

export async function handleExtract(
  input: unknown,
  ctx: { authHeader?: string; deps: ExtractDeps },
): Promise<{ status: number; body: { results: ExtractedItem[] } | { error: string; code?: string }; log?: Record<string, unknown> }> {
  let admin: { email: string }
  try {
    admin = await ctx.deps.requireAdmin(ctx.authHeader)
  } catch (e) {
    if (e instanceof HttpError) {
      const error = e.status === 403 ? 'forbidden' : e.status === 500 ? 'internal' : 'unauthorized'
      return { status: e.status, body: { error, code: e.code }, log: { stage: 'auth', code: e.code, detail: e.detail } }
    }
    return { status: 401, body: { error: 'unauthorized', code: 'invalid_token' }, log: { stage: 'auth', code: 'invalid_token', detail: e instanceof Error ? e.message : String(e) } }
  }
  const parsed = bodySchema.safeParse(input)
  if (!parsed.success) return { status: 400, body: { error: 'invalid_request', code: 'invalid_request' }, log: { stage: 'validate' } }
  if (!(await ctx.deps.rateLimit(`extract:${admin.email}`, 60, 3600))) return { status: 429, body: { error: 'rate_limited', code: 'rate_limited' }, log: { stage: 'rate_limit', admin: admin.email } }
  const results = await mapLimit(parsed.data.urls, CONCURRENCY, (u) => extractOne(u, ctx.deps))
  return { status: 200, body: { results }, log: { stage: 'done', admin: admin.email, urls: parsed.data.urls.length, failed: results.filter((r) => r.status === 'failed').length } }
}

const realDeps: ExtractDeps = {
  requireAdmin: (h) => requireAdmin(h),
  rateLimit,
  fetchPage: (u) => safeFetch(u),
  rehost: (u) => rehostImage(u),
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Mesmo id que a Vercel mostra nos logs (x-vercel-id); o cliente recebe de volta no corpo e no cabeçalho.
  const requestId = String(req.headers['x-vercel-id'] ?? randomUUID())
  const started = Date.now()
  const log = (level: 'info' | 'error', data: Record<string, unknown>) =>
    console[level](JSON.stringify({ route: '/api/extract', requestId, ms: Date.now() - started, ...data }))
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('x-request-id', requestId)
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    log('info', { status: 405, stage: 'method' })
    return res.status(405).json({ error: 'method_not_allowed', code: 'method_not_allowed', requestId })
  }
  try {
    const r = await handleExtract(req.body, { authHeader: req.headers.authorization, deps: realDeps })
    log(r.status >= 400 ? 'error' : 'info', { status: r.status, ...r.log })
    return res.status(r.status).json({ ...r.body, requestId })
  } catch (e) {
    log('error', { status: 500, stage: 'unhandled', code: 'internal', detail: e instanceof Error ? e.message : String(e) })
    return res.status(500).json({ error: 'internal', code: 'internal', requestId })
  }
}
