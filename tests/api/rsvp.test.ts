import { describe, expect, it, vi } from 'vitest'
import { handleRsvp, type RsvpDeps } from '../../api/rsvp'

const uuid = '0b6f5f3e-0000-4000-8000-000000000001'
const base = { code: 'pessoa0001', going: true, consent: true, companions: [{ name: 'João Souza', phone: '5511999990001' }] }

function deps(over: Partial<RsvpDeps> = {}) {
  const d: RsvpDeps = {
    rateLimit: vi.fn(async () => true),
    submit: vi.fn(async () => ({ status: 'ok' as const })),
    ...over,
  }
  return d
}
const run = (input: unknown, d: RsvpDeps) => handleRsvp(input, { ip: '1.2.3.4', deps: d })

describe('handleRsvp', () => {
  it('invalid body -> 400 invalid', async () => {
    const d = deps()
    expect(await run({ nope: 1 }, d)).toEqual({ status: 400, body: { ok: false, reason: 'invalid' } })
    expect(d.submit).not.toHaveBeenCalled()
  })

  it('going without consent -> 400 invalid', async () => {
    const d = deps()
    expect((await run({ ...base, consent: false }, d)).status).toBe(400)
    expect(d.submit).not.toHaveBeenCalled()
  })

  it('honeypot filled -> 200 ok without calling submit', async () => {
    const d = deps()
    expect(await run({ ...base, website: 'spam' }, d)).toEqual({ status: 200, body: { ok: true } })
    expect(d.submit).not.toHaveBeenCalled()
    expect(d.rateLimit).not.toHaveBeenCalled()
  })

  it('rate limit 20/hour per ip -> 429 rate_limited', async () => {
    const d = deps({ rateLimit: vi.fn(async () => false) })
    expect(await run(base, d)).toEqual({ status: 429, body: { ok: false, reason: 'rate_limited' } })
    expect(d.rateLimit).toHaveBeenCalledWith('rsvp:1.2.3.4', 20, 3600)
    expect(d.submit).not.toHaveBeenCalled()
  })

  it('passes normalized arguments to submit', async () => {
    const d = deps()
    await run({ code: 'familia001', going: true, consent: true, repName: '  Marcos   Silva ', companions: [{ id: uuid, name: 'Ana  Silva', phone: null }] }, d)
    expect(d.submit).toHaveBeenCalledWith({
      code: 'familia001',
      going: true,
      repName: 'Marcos Silva',
      companions: [{ id: uuid, name: 'Ana Silva', phone: null }],
      releaseGifts: null,
    })
  })

  it('a decline sends no companions and the gifts decision', async () => {
    const d = deps()
    await run({ code: 'pessoa0001', going: false, releaseGifts: true, companions: [{ name: 'João Souza', phone: null }] }, d)
    expect(d.submit).toHaveBeenCalledWith({ code: 'pessoa0001', going: false, repName: null, companions: [], releaseGifts: true })
  })

  it('submit gifts_decision -> 409 with the count', async () => {
    const d = deps({ submit: vi.fn(async () => ({ status: 'gifts_decision' as const, count: 2 })) })
    expect(await run({ code: 'pessoa0001', going: false }, d)).toEqual({ status: 409, body: { ok: false, reason: 'gifts_decision', count: 2 } })
  })

  it('invalid_invite -> 403 forbidden', async () => {
    const d = deps({ submit: vi.fn(async () => ({ status: 'invalid_invite' as const })) })
    expect(await run(base, d)).toEqual({ status: 403, body: { ok: false, reason: 'forbidden' } })
  })

  it('too_many -> 400 too_many; invalid -> 400 invalid', async () => {
    expect(await run(base, deps({ submit: vi.fn(async () => ({ status: 'too_many' as const })) }))).toEqual({ status: 400, body: { ok: false, reason: 'too_many' } })
    expect(await run(base, deps({ submit: vi.fn(async () => ({ status: 'invalid' as const })) }))).toEqual({ status: 400, body: { ok: false, reason: 'invalid' } })
  })

  it('ok -> 200 {ok:true}', async () => {
    expect(await run(base, deps())).toEqual({ status: 200, body: { ok: true } })
  })

  it('submit throws -> 500 error with no details', async () => {
    const d = deps({ submit: vi.fn(async () => { throw new Error('connection refused at 10.0.0.5') }) })
    const r = await run(base, d)
    expect(r).toEqual({ status: 500, body: { ok: false, reason: 'error' } })
  })

  it('the response never contains names or phones', async () => {
    const r = await run(base, deps())
    expect(JSON.stringify(r)).not.toMatch(/João|5511999990001/)
  })
})
