import type { ReservationInput, ReserveResult } from '../types'

async function post(input: ReservationInput): Promise<ReserveResult> {
  const res = await fetch('/api/reserve', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  const data = (await res.json()) as ReserveResult
  return typeof data === 'object' && data && 'ok' in data ? data : { ok: false, reason: 'error' }
}

/**
 * Envia a reserva para a função serverless (rate limit e RPC atômica ficam no servidor).
 * Falha de rede (resposta perdida) tenta mais uma vez com a mesma chave de idempotência: se a 1ª já tinha gravado, o servidor responde ok.
 */
export async function reserveItem(input: ReservationInput): Promise<ReserveResult> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await post(input)
    } catch {
      if (attempt === 0 && input.idempotencyKey) await new Promise((r) => setTimeout(r, 800))
      else break
    }
  }
  return { ok: false, reason: 'error' }
}
