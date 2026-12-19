import type { ReservationInput, ReserveResult, RsvpInput, RsvpResult } from '../types'

async function post<T extends { ok: boolean }>(path: string, input: unknown): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  const data = (await res.json()) as T
  return typeof data === 'object' && data && 'ok' in data ? data : ({ ok: false, reason: 'error' } as unknown as T)
}

/** Falha de rede (resposta perdida): tenta mais uma vez. Só é seguro quando repetir a mesma chamada não muda o resultado. */
async function postWithRetry<T extends { ok: boolean }>(path: string, input: unknown, retry: boolean): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await post<T>(path, input)
    } catch {
      if (attempt === 0 && retry) await new Promise((r) => setTimeout(r, 800))
      else break
    }
  }
  return { ok: false, reason: 'error' } as unknown as T
}

/**
 * Envia a reserva para a função serverless (rate limit e RPC atômica ficam no servidor).
 * Falha de rede tenta mais uma vez com a mesma chave de idempotência: se a 1ª já tinha gravado, o servidor responde ok.
 */
export function reserveItem(input: ReservationInput): Promise<ReserveResult> {
  return postWithRetry<ReserveResult>('/api/reserve', input, !!input.idempotencyKey)
}

/** Envia a resposta de presença. Repetir a mesma resposta não muda nada no banco, então a nova tentativa é segura. */
export function submitRsvp(input: RsvpInput): Promise<RsvpResult> {
  return postWithRetry<RsvpResult>('/api/rsvp', input, true)
}
