import { describe, expect, it, vi } from 'vitest'
import { handleReserve, type ReserveDeps } from '../../api/reserve'

const uuid = '0b6f5f3e-0000-4000-8000-000000000001'
const key = '7f0c8a2e-3b1d-4c5e-9a6f-0d1e2f3a4b5c'
const base = { itemId: uuid, code: 'pessoa0001', guestId: uuid, idempotencyKey: key }

function deps(over: Partial<ReserveDeps> = {}) {
  const d: ReserveDeps = {
    rateLimit: vi.fn(async () => true),
    reserve: vi.fn(async () => 'ok' as const),
    ...over,
  }
  return d
}
const run = (input: unknown, d: ReserveDeps) => handleReserve(input, { ip: '1.2.3.4', deps: d })

describe('handleReserve', () => {
  it('legacy payload (name/phone) -> 400 invalid', async () => {
    const d = deps()
    const r = await run({ itemId: uuid, code: 'pessoa0001', name: 'Maria Souza', phone: '11999990001', email: '', consent: true }, d)
    expect(r).toEqual({ status: 400, body: { ok: false, reason: 'invalid' } })
    expect(d.reserve).not.toHaveBeenCalled()
  })

  it('honeypot filled -> 200 without calling reserve', async () => {
    const d = deps()
    expect(await run({ ...base, website: 'x' }, d)).toEqual({ status: 200, body: { ok: true } })
    expect(d.reserve).not.toHaveBeenCalled()
  })

  it('rate limit 5/hour per ip -> 429', async () => {
    const d = deps({ rateLimit: vi.fn(async () => false) })
    expect(await run(base, d)).toEqual({ status: 429, body: { ok: false, reason: 'rate_limited' } })
    expect(d.rateLimit).toHaveBeenCalledWith('reserve:1.2.3.4', 5, 3600)
  })

  it('passes the arguments to reserve', async () => {
    const d = deps()
    await run(base, d)
    expect(d.reserve).toHaveBeenCalledWith({ itemId: uuid, code: 'pessoa0001', guestId: uuid, key })
  })

  it('maps the results: ok 200, conflict 409, not_going 403, forbidden 403', async () => {
    const map = async (r: 'ok' | 'conflict' | 'not_going' | 'forbidden') => run(base, deps({ reserve: vi.fn(async () => r) }))
    expect(await map('ok')).toEqual({ status: 200, body: { ok: true } })
    expect(await map('conflict')).toEqual({ status: 409, body: { ok: false, reason: 'conflict' } })
    expect(await map('not_going')).toEqual({ status: 403, body: { ok: false, reason: 'not_going' } })
    expect(await map('forbidden')).toEqual({ status: 403, body: { ok: false, reason: 'forbidden' } })
  })

  it('reserve throws -> 500 error without details', async () => {
    const d = deps({ reserve: vi.fn(async () => { throw new Error('boom') }) })
    expect(await run(base, d)).toEqual({ status: 500, body: { ok: false, reason: 'error' } })
  })
})
