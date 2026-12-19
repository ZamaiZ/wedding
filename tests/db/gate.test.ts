import type { PoolClient } from 'pg'
import { describe, expect, it } from 'vitest'
import { as, mkGuest, mkInvite, mkItem, pool, withTx } from './helpers'

const PHONE = '5511999990004'
const KEY = '7f0c8a2e-3b1d-4c5e-9a6f-0d1e2f3a4b5c'

/** Convite já com resposta e representante. */
async function going(c: PoolClient, o: { rsvp?: string; kind?: 'person' | 'family'; phone?: string | null } = {}) {
  const inv = await mkInvite(c, { rsvp: o.rsvp ?? 'going', kind: o.kind, phone: o.phone === undefined ? PHONE : o.phone })
  const rep = await mkGuest(c, inv.id, { name: 'Maria Souza', phone: o.phone === undefined ? PHONE : o.phone, isRep: true })
  return { ...inv, rep }
}
const reserve = async (c: PoolClient, itemId: string, code: string, guestId: string, key: string | null = null) =>
  (await c.query('select public.reserve_item($1, $2, $3, $4) as r', [itemId, code, guestId, key])).rows[0].r as string

describe('available_items: gate de presença', () => {
  it('raises P0403 (rsvp_required) for a pending invite', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'anon')
      await expect(c.query('select * from public.available_items($1)', [inv.code])).rejects.toMatchObject({ code: 'P0403', message: 'rsvp_required' })
    }))

  it('raises P0403 for a declined invite', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { rsvp: 'declined' })
      await as(c, 'anon')
      await expect(c.query('select * from public.available_items($1)', [inv.code])).rejects.toMatchObject({ code: 'P0403' })
    }))

  it('returns the available items for a going invite', () =>
    withTx(async (c) => {
      const inv = await going(c)
      const item = await mkItem(c, 'Cafeteira do teste')
      await as(c, 'anon')
      const { rows } = await c.query('select id, title from public.available_items($1)', [inv.code])
      expect(rows.some((r) => r.id === item)).toBe(true)
    }))

  it('raises 42501 (invalid_invite) for an unknown code', () =>
    withTx(async (c) => {
      await as(c, 'anon')
      await expect(c.query(`select * from public.available_items('naoexiste1')`)).rejects.toMatchObject({ code: '42501', message: 'invalid_invite' })
    }))
})

describe('reserve_item v2', () => {
  it('returns not_going for pending and declined', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const pending = await going(c, { rsvp: 'pending' })
      const declined = await going(c, { rsvp: 'declined' })
      await as(c, 'service_role')
      expect(await reserve(c, item, pending.code, pending.rep)).toBe('not_going')
      expect(await reserve(c, item, declined.code, declined.rep)).toBe('not_going')
      await as(c, 'postgres')
      expect((await c.query('select status from public.items where id = $1', [item])).rows[0].status).toBe('available')
    }))

  it('returns forbidden when the guest belongs to another invite', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const mine = await going(c)
      const other = await going(c)
      await as(c, 'service_role')
      expect(await reserve(c, item, mine.code, other.rep)).toBe('forbidden')
    }))

  it('returns forbidden for an unknown code', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const other = await going(c)
      await as(c, 'service_role')
      expect(await reserve(c, item, 'naoexiste1', other.rep)).toBe('forbidden')
    }))

  it('ok stores invite_id, guest_id and copies guest name and phone', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const inv = await going(c)
      const comp = await mkGuest(c, inv.id, { name: 'João Souza', phone: '5511988887777', position: 1 })
      await as(c, 'service_role')
      expect(await reserve(c, item, inv.code, comp)).toBe('ok')
      await as(c, 'postgres')
      const r = (await c.query('select invite_id, guest_id, guest_name, guest_phone, guest_email from public.reservations where item_id = $1', [item])).rows[0]
      expect(r).toEqual({ invite_id: inv.id, guest_id: comp, guest_name: 'João Souza', guest_phone: '5511988887777', guest_email: null })
      expect((await c.query('select status from public.items where id = $1', [item])).rows[0].status).toBe('reserved')
    }))

  it('with a null guest phone still succeeds', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const inv = await going(c, { phone: null })
      await as(c, 'service_role')
      expect(await reserve(c, item, inv.code, inv.rep)).toBe('ok')
    }))

  it('conflict when the item is already reserved by someone else', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const a = await going(c)
      const b = await going(c)
      await as(c, 'service_role')
      expect(await reserve(c, item, a.code, a.rep)).toBe('ok')
      expect(await reserve(c, item, b.code, b.rep)).toBe('conflict')
    }))

  it('same idempotency key replays ok without a second reservation', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const inv = await going(c)
      await as(c, 'service_role')
      expect(await reserve(c, item, inv.code, inv.rep, KEY)).toBe('ok')
      expect(await reserve(c, item, inv.code, inv.rep, KEY)).toBe('ok')
      await as(c, 'postgres')
      expect((await c.query('select count(*)::int n from public.reservations where item_id = $1', [item])).rows[0].n).toBe(1)
    }))

  it('anon and authenticated cannot execute reserve_item', () =>
    withTx(async (c) => {
      const item = await mkItem(c)
      const inv = await going(c)
      await as(c, 'anon')
      await expect(reserve(c, item, inv.code, inv.rep)).rejects.toThrow(/permission denied/)
    }))

  it('old 5-argument signature no longer exists', async () => {
    const { rows } = await pool.query(`select pg_get_function_arguments(oid) a from pg_proc where proname = 'reserve_item' and pronamespace = 'public'::regnamespace`)
    expect(rows).toHaveLength(1)
    expect(rows[0].a).toMatch(/p_code text/)
  })
})

describe('corrida: "não vou" × reserva', () => {
  it('declining (release) concurrent with reserve_item never leaves an active reservation on a declined invite', async () => {
    const created: { inviteId: string; itemId: string }[] = []
    try {
      for (let i = 0; i < 20; i++) {
        const setup = await pool.connect()
        let code = ''
        let rep = ''
        let itemId = ''
        let inviteId = ''
        try {
          await setup.query('begin')
          const inv = await going(setup)
          code = inv.code
          rep = inv.rep
          inviteId = inv.id
          itemId = await mkItem(setup)
          await setup.query('commit')
          created.push({ inviteId, itemId })
        } finally {
          setup.release()
        }

        const run = async (fn: (c: PoolClient) => Promise<unknown>) => {
          const c = await pool.connect()
          try {
            await c.query('begin')
            await as(c, 'service_role')
            const out = await fn(c)
            await c.query('commit')
            return out
          } catch (e) {
            await c.query('rollback')
            throw e
          } finally {
            c.release()
          }
        }
        await Promise.all([
          run((c) => reserve(c, itemId, code, rep)),
          run((c) => c.query('select public.submit_rsvp($1, false, null, null, true)', [code])),
        ])

        const { rows } = await pool.query(
          `select count(*)::int n from public.reservations r join public.invites v on v.id = r.invite_id where r.invite_id = $1 and r.released_at is null and v.rsvp = 'declined'`,
          [inviteId],
        )
        expect(rows[0].n).toBe(0)
        const st = await pool.query('select status from public.items where id = $1', [itemId])
        const open = await pool.query('select count(*)::int n from public.reservations where item_id = $1 and released_at is null', [itemId])
        expect(st.rows[0].status).toBe(open.rows[0].n === 0 ? 'available' : 'reserved')
      }
    } finally {
      for (const { inviteId, itemId } of created) {
        await pool.query('delete from public.items where id = $1', [itemId])
        await pool.query('delete from public.invites where id = $1', [inviteId])
      }
    }
  })
})
