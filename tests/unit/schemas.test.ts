import { describe, expect, it } from 'vitest'
import { reservationSchema, rsvpSchema } from '../../src/lib/schemas'

const code = 'pessoa0001'
const uuid = '0b6f5f3e-0000-4000-8000-000000000001'

describe('rsvpSchema', () => {
  const going = { code, going: true, consent: true, companions: [] }

  it('rejects going without consent', () => {
    expect(rsvpSchema.safeParse({ ...going, consent: false }).success).toBe(false)
    expect(rsvpSchema.safeParse({ code, going: true, companions: [] }).success).toBe(false)
  })

  it('accepts a decline without consent', () => {
    expect(rsvpSchema.safeParse({ code, going: false, companions: [] }).success).toBe(true)
  })

  it('rejects 6 companions', () => {
    const companions = Array.from({ length: 6 }, (_, i) => ({ name: `Pessoa ${i + 1}`, phone: null }))
    expect(rsvpSchema.safeParse({ ...going, companions }).success).toBe(false)
  })

  it('accepts 5 companions with and without phone', () => {
    const companions = Array.from({ length: 5 }, (_, i) => ({ name: `Pessoa ${i + 1}`, phone: i === 0 ? '5511999990001' : null }))
    expect(rsvpSchema.safeParse({ ...going, companions }).success).toBe(true)
  })

  it('rejects a companion name of 1 letter', () => {
    expect(rsvpSchema.safeParse({ ...going, companions: [{ name: 'A', phone: null }] }).success).toBe(false)
  })

  it('trims and collapses spaces in names', () => {
    const r = rsvpSchema.safeParse({ ...going, repName: '  Marcos   Silva ', companions: [{ name: '  Ana   Maria ', phone: null }] })
    expect(r.success && r.data.repName).toBe('Marcos Silva')
    expect(r.success && r.data.companions[0].name).toBe('Ana Maria')
  })

  it('rejects a phone outside the WhatsApp format', () => {
    expect(rsvpSchema.safeParse({ ...going, companions: [{ name: 'Ana Souza', phone: '11999990001' }] }).success).toBe(false)
  })

  it('keeps a companion uuid and rejects a malformed id', () => {
    expect(rsvpSchema.safeParse({ ...going, companions: [{ id: uuid, name: 'Ana Souza', phone: null }] }).success).toBe(true)
    expect(rsvpSchema.safeParse({ ...going, companions: [{ id: 'x', name: 'Ana Souza', phone: null }] }).success).toBe(false)
  })

  it('rejects a non-empty website (honeypot)', () => {
    expect(rsvpSchema.safeParse({ ...going, website: 'http://spam' }).success).toBe(false)
  })

  it('rejects a malformed invite code', () => {
    expect(rsvpSchema.safeParse({ ...going, code: 'A B' }).success).toBe(false)
  })
})

describe('reservationSchema', () => {
  const ok = { itemId: uuid, code, guestId: uuid }

  it('requires guestId as uuid', () => {
    expect(reservationSchema.safeParse(ok).success).toBe(true)
    expect(reservationSchema.safeParse({ ...ok, guestId: undefined }).success).toBe(false)
    expect(reservationSchema.safeParse({ ...ok, guestId: 'abc' }).success).toBe(false)
  })

  it('rejects the legacy payload (name, phone, consent)', () => {
    expect(reservationSchema.safeParse({ itemId: uuid, code, name: 'Maria Souza', phone: '11999990001', email: '', consent: true }).success).toBe(false)
  })

  it('keeps idempotencyKey optional and validates it as uuid', () => {
    expect(reservationSchema.safeParse({ ...ok, idempotencyKey: uuid }).success).toBe(true)
    expect(reservationSchema.safeParse({ ...ok, idempotencyKey: 'nope' }).success).toBe(false)
  })

  it('rejects a non-empty website (honeypot)', () => {
    expect(reservationSchema.safeParse({ ...ok, website: 'x' }).success).toBe(false)
  })
})
