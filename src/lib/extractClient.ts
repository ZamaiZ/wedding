import type { ExtractedItem } from '../types'

export const MAX_URLS = 20
const CHUNK = 5 // pior caso de tempo por requisição (8 s por link, 4 em paralelo)

export function parseUrlLines(text: string): { urls: string[]; invalid: string[] } {
  const urls: string[] = []
  const invalid: string[] = []
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim()
    if (!t) continue
    if (/^https?:\/\//i.test(t) && URL.canParse(t)) {
      if (!urls.includes(t)) urls.push(t)
    } else if (!invalid.includes(t)) invalid.push(t)
  }
  return { urls, invalid }
}

const failedItem = (sourceUrl: string, error: string): ExtractedItem => ({
  sourceUrl, status: 'failed', title: null, description: null, priceCents: null, images: [], videoUrl: null, error,
})

const HTTP_ERRORS: Record<number, string> = {
  401: 'Sessão expirada. Entre de novo.',
  403: 'Sem permissão.',
  429: 'Limite de leituras por hora atingido. Tente mais tarde.',
}

/** Lê os links em lotes de 5 pela função /api/extract (somente admin). */
export async function extractLinks(urls: string[], token: string, onProgress?: (done: number, total: number) => void): Promise<ExtractedItem[]> {
  const out: ExtractedItem[] = []
  for (let i = 0; i < urls.length; i += CHUNK) {
    const chunk = urls.slice(i, i + CHUNK)
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify({ urls: chunk }),
      })
      if (!res.ok) throw new Error(HTTP_ERRORS[res.status] ?? 'Falha ao ler os links.')
      const data = (await res.json()) as { results: ExtractedItem[] }
      out.push(...data.results)
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : 'Falha ao ler os links.'
      out.push(...chunk.map((u) => failedItem(u, msg)))
    }
    onProgress?.(Math.min(i + CHUNK, urls.length), urls.length)
  }
  return out
}
