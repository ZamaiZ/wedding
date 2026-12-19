import { describe, expect, it } from 'vitest'
import { defaultGiver, giverOptions, headcount, MAX_EXTRA, rsvpBadge, validateCompanions } from '../../src/lib/rsvp'
import type { Guest } from '../../src/types'

const guest = (id: string, isRep = false): Guest => ({ id, name: `Pessoa ${id}`, phone: null, isRep })

describe('validateCompanions', () => {
  it('rejects a name with only spaces', () => {
    const r = validateCompanions([{ name: '    ', phone: '' }], 'person')
    expect(r).toMatchObject({ ok: false, errors: { 0: 'name' } })
  })

  it('rejects a name of 1 letter', () => {
    expect(validateCompanions([{ name: 'A', phone: '' }], 'person')).toMatchObject({ ok: false, errors: { 0: 'name' } })
  })

  it('trims and collapses spaces in the name', () => {
    const r = validateCompanions([{ name: '  Ana   Maria  ', phone: '' }], 'person')
    expect(r).toEqual({ ok: true, value: [{ name: 'Ana Maria', phone: null }] })
  })

  it('accepts a masked phone and returns it as 55 + digits', () => {
    const r = validateCompanions([{ name: 'João Souza', phone: '(11) 99999-0001' }], 'person')
    expect(r).toEqual({ ok: true, value: [{ name: 'João Souza', phone: '5511999990001' }] })
  })

  it('accepts a pasted +55 phone', () => {
    const r = validateCompanions([{ name: 'João Souza', phone: '+55 11 99999-0001' }], 'person')
    expect(r).toEqual({ ok: true, value: [{ name: 'João Souza', phone: '5511999990001' }] })
  })

  it('empty phone becomes null', () => {
    const r = validateCompanions([{ name: 'João Souza', phone: '' }], 'person')
    expect(r.ok && r.value[0].phone).toBeNull()
  })

  it('a landline is a phone error', () => {
    expect(validateCompanions([{ name: 'João Souza', phone: '(11) 3333-4444' }], 'person')).toMatchObject({ ok: false, errors: { 0: 'phone' } })
  })

  it('person kind: 2 companions is tooMany', () => {
    const rows = [{ name: 'Ana Souza', phone: '' }, { name: 'Bia Souza', phone: '' }]
    expect(validateCompanions(rows, 'person')).toMatchObject({ ok: false, tooMany: true })
  })

  it('family kind: 5 is ok and 6 is tooMany', () => {
    const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Pessoa ${i + 1}`, phone: '' }))
    expect(validateCompanions(rows(5), 'family').ok).toBe(true)
    expect(validateCompanions(rows(6), 'family')).toMatchObject({ ok: false, tooMany: true })
  })

  it('keeps the id of drafts that have one', () => {
    const r = validateCompanions([{ id: 'abc', name: 'Ana Souza', phone: '' }], 'person')
    expect(r.ok && r.value[0].id).toBe('abc')
  })

  it('reports the errors of each row by index', () => {
    const r = validateCompanions([{ name: 'Ana Souza', phone: '' }, { name: 'B', phone: '12' }], 'family')
    expect(r).toMatchObject({ ok: false, tooMany: false, errors: { 1: 'name' } })
  })

  it('limits are 1 for person and 5 for family', () => {
    expect(MAX_EXTRA).toEqual({ person: 1, family: 5 })
  })
})

describe('headcount', () => {
  it('is 0 for pending and declined, 1 + companions for going', () => {
    const guests = [guest('r', true), guest('a'), guest('b')]
    expect(headcount({ rsvp: 'pending', guests })).toBe(0)
    expect(headcount({ rsvp: 'declined', guests })).toBe(0)
    expect(headcount({ rsvp: 'going', guests })).toBe(3)
  })
})

describe('defaultGiver', () => {
  it('returns the rep id', () => {
    expect(defaultGiver([guest('a'), guest('r', true)])).toBe('r')
  })
  it('returns null when there are no guests', () => {
    expect(defaultGiver([])).toBeNull()
  })
})

describe('rsvpBadge', () => {
  it('pending is wait', () => {
    expect(rsvpBadge({ rsvp: 'pending', changes: 0 })).toEqual({ label: 'Pendente', tone: 'wait', changed: false })
  })
  it('going with no changes is ok and not changed', () => {
    expect(rsvpBadge({ rsvp: 'going', changes: 0 })).toEqual({ label: 'Vai', tone: 'ok', changed: false })
  })
  it('going with changes is marked as changed', () => {
    expect(rsvpBadge({ rsvp: 'going', changes: 2 }).changed).toBe(true)
  })
  it('declined is no', () => {
    expect(rsvpBadge({ rsvp: 'declined', changes: 1 })).toEqual({ label: 'Não vai', tone: 'no', changed: true })
  })
})

describe('giverOptions', () => {
  it('puts the rep first and keeps companions in order', () => {
    const guests = [guest('a'), guest('b'), guest('r', true), guest('c')]
    expect(giverOptions(guests).map((g) => g.id)).toEqual(['r', 'a', 'b', 'c'])
  })

  it('returns one option for a single guest', () => {
    expect(giverOptions([guest('r', true)])).toEqual([{ id: 'r', name: 'Pessoa r' }])
  })
})
