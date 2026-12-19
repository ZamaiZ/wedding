import type { PoolClient } from 'pg'
import { describe, expect, it } from 'vitest'
import { mkInvite, mkItem, withTx } from './helpers'

const PHONE = '5511999990005'

async function oldReservation(c: PoolClient, phone: string | null) {
  const { rows } = await c.query(
    `insert into public.reservations (item_id, guest_name, guest_phone) values ($1, 'Antigo', $2) returning id`,
    [await mkItem(c), phone],
  )
  return rows[0].id as string
}
const backfill = async (c: PoolClient) => (await c.query('select public._backfill_rsvp() n')).rows[0].n as number
const res = async (c: PoolClient, id: string) => (await c.query('select invite_id, guest_id from public.reservations where id = $1', [id])).rows[0]

describe('_backfill_rsvp', () => {
  it('links a reservation to the only invite with the same phone digits (+55… vs 55…)', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { phone: PHONE })
      const rid = await oldReservation(c, `+${PHONE}`)
      expect(await backfill(c)).toBe(1)
      expect((await res(c, rid)).invite_id).toBe(inv.id)
    }))

  it('sets the invite going, creates the rep named after the label and sets guest_id', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { phone: PHONE, label: 'Maria Souza' })
      const rid = await oldReservation(c, `+${PHONE}`)
      await backfill(c)
      const i = (await c.query('select rsvp, rsvp_at, rsvp_changes from public.invites where id = $1', [inv.id])).rows[0]
      expect(i.rsvp).toBe('going')
      expect(i.rsvp_at).not.toBeNull()
      expect(i.rsvp_changes).toBe(0)
      const g = (await c.query('select id, name, phone, is_rep from public.invite_guests where invite_id = $1', [inv.id])).rows
      expect(g).toEqual([{ id: (await res(c, rid)).guest_id, name: 'Maria Souza', phone: PHONE, is_rep: true }])
    }))

  it('links all reservations of the same phone to the same rep', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { phone: PHONE })
      const a = await oldReservation(c, `+${PHONE}`)
      const b = await oldReservation(c, `+${PHONE}`)
      await backfill(c)
      const [ra, rb] = [await res(c, a), await res(c, b)]
      expect(ra.invite_id).toBe(inv.id)
      expect(rb.guest_id).toBe(ra.guest_id)
    }))

  it('skips a reservation when two invites share the phone', () =>
    withTx(async (c) => {
      await mkInvite(c, { phone: PHONE })
      await mkInvite(c, { phone: PHONE })
      const rid = await oldReservation(c, `+${PHONE}`)
      expect(await backfill(c)).toBe(0)
      expect(await res(c, rid)).toEqual({ invite_id: null, guest_id: null })
    }))

  it('skips a reservation without phone', () =>
    withTx(async (c) => {
      await mkInvite(c, { phone: PHONE })
      const rid = await oldReservation(c, null)
      expect(await backfill(c)).toBe(0)
      expect(await res(c, rid)).toEqual({ invite_id: null, guest_id: null })
    }))

  it('is idempotent: the second call returns 0 and changes nothing', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { phone: PHONE })
      const rid = await oldReservation(c, `+${PHONE}`)
      await backfill(c)
      const first = await res(c, rid)
      expect(await backfill(c)).toBe(0)
      expect(await res(c, rid)).toEqual(first)
      expect((await c.query('select count(*)::int n from public.invite_guests where invite_id = $1', [inv.id])).rows[0].n).toBe(1)
    }))

  it('leaves invites without matching reservations pending', () =>
    withTx(async (c) => {
      const lone = await mkInvite(c, { phone: '5511999990006' })
      await mkInvite(c, { phone: PHONE })
      await oldReservation(c, `+${PHONE}`)
      await backfill(c)
      expect((await c.query('select rsvp from public.invites where id = $1', [lone.id])).rows[0].rsvp).toBe('pending')
    }))

  it('does not touch family invites', () =>
    withTx(async (c) => {
      const fam = await mkInvite(c, { phone: PHONE, kind: 'family' })
      const rid = await oldReservation(c, `+${PHONE}`)
      expect(await backfill(c)).toBe(0)
      expect(await res(c, rid)).toEqual({ invite_id: null, guest_id: null })
      expect((await c.query('select rsvp from public.invites where id = $1', [fam.id])).rows[0].rsvp).toBe('pending')
    }))

  it('is not executable by anon or authenticated', () =>
    withTx(async (c) => {
      await c.query('set local role anon')
      await expect(backfill(c)).rejects.toThrow(/permission denied/)
    }))
})
