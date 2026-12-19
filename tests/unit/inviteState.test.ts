import { describe, expect, it } from 'vitest'
import { parseInviteState } from '../../src/lib/schemas'

const valid = {
  kind: 'family',
  label: 'Família Silva',
  rsvp: 'going',
  phone: '5511999990002',
  maxExtra: 5,
  changes: 1,
  guests: [{ id: '0b6f5f3e-0000-4000-8000-000000000001', name: 'Marcos Silva', phone: null, isRep: true }],
  gifts: [{ reservationId: '0b6f5f3e-0000-4000-8000-000000000002', itemId: '0b6f5f3e-0000-4000-8000-000000000003', title: 'Panelas', guestId: null, guestName: 'Marcos Silva' }],
}

describe('parseInviteState', () => {
  it('returns null for null, a string, and a missing kind', () => {
    expect(parseInviteState(null)).toBeNull()
    expect(parseInviteState('Maria')).toBeNull()
    expect(parseInviteState({ ...valid, kind: undefined })).toBeNull()
  })

  it('parses guests and gifts with camelCase keys', () => {
    const s = parseInviteState(valid)
    expect(s?.guests[0]).toEqual({ id: valid.guests[0].id, name: 'Marcos Silva', phone: null, isRep: true })
    expect(s?.gifts[0]).toMatchObject({ title: 'Panelas', guestId: null, guestName: 'Marcos Silva' })
    expect(s).toMatchObject({ kind: 'family', rsvp: 'going', maxExtra: 5, changes: 1 })
  })

  it('returns null for an unknown rsvp value', () => {
    expect(parseInviteState({ ...valid, rsvp: 'maybe' })).toBeNull()
  })

  it('returns null for an unknown kind', () => {
    expect(parseInviteState({ ...valid, kind: 'group' })).toBeNull()
  })
})
