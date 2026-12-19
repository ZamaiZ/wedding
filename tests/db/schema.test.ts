import { describe, expect, it } from 'vitest'
import { as, mkGuest, mkInvite, mkItem, withTx } from './helpers'

describe('invites: tipo e presença', () => {
  it('new invite defaults to kind person, rsvp pending, rsvp_changes 0', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      const { rows } = await c.query('select kind, rsvp, rsvp_at, rsvp_changes from public.invites where id = $1', [inv.id])
      expect(rows[0]).toEqual({ kind: 'person', rsvp: 'pending', rsvp_at: null, rsvp_changes: 0 })
    }))

  it("rejects kind 'group'", () =>
    withTx(async (c) => {
      await expect(c.query(`insert into public.invites (label, kind) values ('X', 'group')`)).rejects.toThrow(/violates check constraint .*kind/)
    }))

  it("rejects rsvp 'maybe'", () =>
    withTx(async (c) => {
      await expect(c.query(`insert into public.invites (label, rsvp) values ('X', 'maybe')`)).rejects.toThrow(/violates check constraint .*rsvp/)
    }))
})

describe('invite_guests', () => {
  it('allows only one rep per invite', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family' })
      await mkGuest(c, inv.id, { isRep: true })
      await expect(mkGuest(c, inv.id, { isRep: true })).rejects.toThrow(/duplicate|unique/i)
    }))

  it('family allows 5 companions and rejects the 6th', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family' })
      await mkGuest(c, inv.id, { isRep: true })
      for (let i = 1; i <= 5; i++) await mkGuest(c, inv.id, { position: i })
      await expect(mkGuest(c, inv.id, { position: 6 })).rejects.toThrow(/too_many_companions/)
    }))

  it('person allows 1 companion and rejects the 2nd', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'person' })
      await mkGuest(c, inv.id, { isRep: true })
      await mkGuest(c, inv.id, { position: 1 })
      await expect(mkGuest(c, inv.id, { position: 2 })).rejects.toThrow(/too_many_companions/)
    }))

  it('rep does not count as companion', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'person' })
      await mkGuest(c, inv.id, { isRep: true })
      const id = await mkGuest(c, inv.id, { position: 1 })
      expect(id).toBeTruthy()
    }))

  it('rejects a companion name shorter than 2 characters', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await expect(mkGuest(c, inv.id, { name: 'A' })).rejects.toThrow(/violates check constraint .*name/)
    }))

  it('rejects a phone outside the WhatsApp format', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await expect(mkGuest(c, inv.id, { phone: '123' })).rejects.toThrow(/violates check constraint .*phone/)
    }))

  it('anon cannot select invite_guests', () =>
    withTx(async (c) => {
      await as(c, 'anon')
      await expect(c.query('select * from public.invite_guests')).rejects.toThrow(/permission denied/)
    }))

  it('authenticated non-admin gets 0 rows', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await mkGuest(c, inv.id, { isRep: true })
      await as(c, 'authenticated', 'nobody@example.test')
      const { rows } = await c.query('select * from public.invite_guests')
      expect(rows).toHaveLength(0)
    }))

  it('admin sees the guests', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await mkGuest(c, inv.id, { isRep: true })
      await c.query(`insert into public.admins (email) values ('rsvp-admin@example.test') on conflict do nothing`)
      await as(c, 'authenticated', 'rsvp-admin@example.test')
      const { rows } = await c.query('select * from public.invite_guests where invite_id = $1', [inv.id])
      expect(rows).toHaveLength(1)
    }))
})

describe('reservations ligadas ao convite', () => {
  async function reserve(c: import('pg').PoolClient, itemId: string, o: { invite_id?: string; guest_id?: string; phone?: string | null }) {
    const { rows } = await c.query(
      `insert into public.reservations (item_id, guest_name, guest_phone, invite_id, guest_id) values ($1, 'Fulano', $2, $3, $4) returning id`,
      [itemId, o.phone === undefined ? '+5511999990001' : o.phone, o.invite_id ?? null, o.guest_id ?? null],
    )
    return rows[0].id as string
  }

  it('deleting a companion who gave a gift moves the reservation to the rep', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family' })
      const rep = await mkGuest(c, inv.id, { isRep: true })
      const comp = await mkGuest(c, inv.id, { position: 1 })
      const rid = await reserve(c, await mkItem(c), { invite_id: inv.id, guest_id: comp })
      await c.query('delete from public.invite_guests where id = $1', [comp])
      const { rows } = await c.query('select guest_id from public.reservations where id = $1', [rid])
      expect(rows[0].guest_id).toBe(rep)
    }))

  it('deleting an invite keeps its reservations with invite_id null', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      const rep = await mkGuest(c, inv.id, { isRep: true })
      const rid = await reserve(c, await mkItem(c), { invite_id: inv.id, guest_id: rep })
      await c.query('delete from public.invites where id = $1', [inv.id])
      const { rows } = await c.query('select invite_id, guest_id from public.reservations where id = $1', [rid])
      expect(rows[0]).toEqual({ invite_id: null, guest_id: null })
    }))

  it('reservation accepts null guest_phone', () =>
    withTx(async (c) => {
      const rid = await reserve(c, await mkItem(c), { phone: null })
      expect(rid).toBeTruthy()
    }))
})
