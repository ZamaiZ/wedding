import type { PoolClient } from 'pg'
import { describe, expect, it } from 'vitest'
import { as, mkGuest, mkInvite, mkItem, withTx } from './helpers'

type Comp = { id?: string; name: string; phone?: string | null }
const PHONE = '5511999990003'

async function submit(c: PoolClient, code: string, o: { going?: boolean; repName?: string | null; companions?: Comp[]; release?: boolean | null } = {}) {
  const { rows } = await c.query('select public.submit_rsvp($1, $2, $3, $4::jsonb, $5) as r', [
    code,
    o.going ?? true,
    o.repName ?? null,
    JSON.stringify(o.companions ?? []),
    o.release ?? null,
  ])
  return rows[0].r as { status: string; count?: number }
}

async function gift(c: PoolClient, inviteId: string, guestId: string) {
  const { rows } = await c.query(
    `insert into public.reservations (item_id, guest_name, guest_phone, invite_id, guest_id) values ($1, 'Fulano', null, $2, $3) returning id, item_id`,
    [await mkItem(c), inviteId, guestId],
  )
  await c.query(`update public.items set status = 'reserved' where id = $1`, [rows[0].item_id])
  return rows[0] as { id: string; item_id: string }
}

const invite = async (c: PoolClient, id: string) => (await c.query('select rsvp, rsvp_at, rsvp_changes from public.invites where id = $1', [id])).rows[0]
const guests = async (c: PoolClient, id: string) => (await c.query('select id, name, phone, is_rep, position from public.invite_guests where invite_id = $1 order by is_rep desc, position', [id])).rows

describe('submit_rsvp: vou', () => {
  it('going on a person invite creates rep named after the label and sets rsvp going, rsvp_at, changes 0', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { label: 'Maria Souza', phone: PHONE })
      await as(c, 'service_role')
      expect(await submit(c, inv.code)).toEqual({ status: 'ok' })
      await as(c, 'postgres')
      const i = await invite(c, inv.id)
      expect(i.rsvp).toBe('going')
      expect(i.rsvp_at).not.toBeNull()
      expect(i.rsvp_changes).toBe(0)
      expect(await guests(c, inv.id)).toMatchObject([{ name: 'Maria Souza', phone: PHONE, is_rep: true }])
    }))

  it('going on a family invite without rep name returns invalid', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family', label: 'Família Silva' })
      await as(c, 'service_role')
      expect((await submit(c, inv.code)).status).toBe('invalid')
      expect((await submit(c, inv.code, { repName: '  ' })).status).toBe('invalid')
    }))

  it('going on a family invite uses the rep name sent', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family', label: 'Família Silva' })
      await as(c, 'service_role')
      expect((await submit(c, inv.code, { repName: '  Marcos   Silva ' })).status).toBe('ok')
      await as(c, 'postgres')
      expect((await guests(c, inv.id))[0].name).toBe('Marcos Silva')
    }))

  it('person invite accepts 1 companion, rejects 2 with status too_many', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      expect((await submit(c, inv.code, { companions: [{ name: 'João Souza' }] })).status).toBe('ok')
      expect((await submit(c, inv.code, { companions: [{ name: 'João Souza' }, { name: 'Ana Souza' }] })).status).toBe('too_many')
    }))

  it('family accepts 5 companions, rejects 6', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family' })
      const five = ['Ana', 'Bia', 'Caio', 'Davi', 'Eva'].map((n) => ({ name: `${n} Silva` }))
      await as(c, 'service_role')
      expect((await submit(c, inv.code, { repName: 'Marcos Silva', companions: five })).status).toBe('ok')
      expect((await submit(c, inv.code, { repName: 'Marcos Silva', companions: [...five, { name: 'Fabi Silva' }] })).status).toBe('too_many')
    }))

  it('rejects invalid companion name and phone', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      expect((await submit(c, inv.code, { companions: [{ name: 'A' }] })).status).toBe('invalid')
      expect((await submit(c, inv.code, { companions: [{ name: 'João Souza', phone: '123' }] })).status).toBe('invalid')
    }))

  it('companions keep ids sent back and delete the ones omitted', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family' })
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [{ name: 'Ana Silva' }, { name: 'Bia Silva' }] })
      await as(c, 'postgres')
      const [, ana, bia] = await guests(c, inv.id)
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [{ id: ana.id, name: 'Ana Maria Silva', phone: PHONE }] })
      await as(c, 'postgres')
      const after = await guests(c, inv.id)
      expect(after).toHaveLength(2)
      expect(after[1]).toMatchObject({ id: ana.id, name: 'Ana Maria Silva', phone: PHONE })
      expect(after.some((g) => g.id === bia.id)).toBe(false)
    }))

  it('submitting the same payload twice leaves the same rows and rsvp_changes 0', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family' })
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [{ name: 'Ana Silva' }] })
      await as(c, 'postgres')
      const first = await guests(c, inv.id)
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [{ id: first[1].id, name: 'Ana Silva' }] })
      await as(c, 'postgres')
      expect(await guests(c, inv.id)).toEqual(first)
      expect((await invite(c, inv.id)).rsvp_changes).toBe(0)
    }))

  it('ignores a companion id that belongs to another invite', () =>
    withTx(async (c) => {
      const other = await mkInvite(c)
      const foreign = await mkGuest(c, other.id, { name: 'Estranho Alves' })
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code, { companions: [{ id: foreign, name: 'João Souza' }] })
      await as(c, 'postgres')
      expect((await guests(c, other.id)).map((g) => g.name)).toEqual(['Estranho Alves'])
      expect((await guests(c, inv.id)).map((g) => g.name)).toEqual(['Maria Souza', 'João Souza'])
    }))
})

describe('submit_rsvp: não vou e mudar de ideia', () => {
  it('going then declined with no gifts: changes becomes 1, companions kept', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code, { companions: [{ name: 'João Souza' }] })
      expect(await submit(c, inv.code, { going: false })).toEqual({ status: 'ok' })
      await as(c, 'postgres')
      expect(await invite(c, inv.id)).toMatchObject({ rsvp: 'declined', rsvp_changes: 1 })
      expect(await guests(c, inv.id)).toHaveLength(2)
    }))

  it('declined then going: changes 2; pending to going does not count', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code, { going: false })
      await as(c, 'postgres')
      expect((await invite(c, inv.id)).rsvp_changes).toBe(0)
      await as(c, 'service_role')
      await submit(c, inv.code, { going: true })
      await as(c, 'postgres')
      expect((await invite(c, inv.id)).rsvp_changes).toBe(1)
      await as(c, 'service_role')
      await submit(c, inv.code, { going: false })
      await submit(c, inv.code, { going: false })
      await as(c, 'postgres')
      expect((await invite(c, inv.id)).rsvp_changes).toBe(2)
    }))

  it('declined with active gifts and release null returns gifts_decision with count', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code)
      await as(c, 'postgres')
      const [rep] = await guests(c, inv.id)
      await gift(c, inv.id, rep.id)
      await gift(c, inv.id, rep.id)
      await as(c, 'service_role')
      expect(await submit(c, inv.code, { going: false })).toEqual({ status: 'gifts_decision', count: 2 })
      await as(c, 'postgres')
      expect((await invite(c, inv.id)).rsvp).toBe('going')
    }))

  it('declined with release true releases reservations and sets items available', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code)
      await as(c, 'postgres')
      const [rep] = await guests(c, inv.id)
      const g = await gift(c, inv.id, rep.id)
      await as(c, 'service_role')
      expect((await submit(c, inv.code, { going: false, release: true })).status).toBe('ok')
      await as(c, 'postgres')
      const r = (await c.query('select released_at from public.reservations where id = $1', [g.id])).rows[0]
      const it = (await c.query('select status from public.items where id = $1', [g.item_id])).rows[0]
      expect(r.released_at).not.toBeNull()
      expect(it.status).toBe('available')
    }))

  it('declined with release false keeps reservations active', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code)
      await as(c, 'postgres')
      const [rep] = await guests(c, inv.id)
      const g = await gift(c, inv.id, rep.id)
      await as(c, 'service_role')
      expect((await submit(c, inv.code, { going: false, release: false })).status).toBe('ok')
      await as(c, 'postgres')
      const r = (await c.query('select released_at from public.reservations where id = $1', [g.id])).rows[0]
      const it = (await c.query('select status from public.items where id = $1', [g.item_id])).rows[0]
      expect(r.released_at).toBeNull()
      expect(it.status).toBe('reserved')
      expect((await invite(c, inv.id)).rsvp).toBe('declined')
    }))

  it('removing a companion who gave a gift moves the gift to the rep', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code, { companions: [{ name: 'João Souza' }] })
      await as(c, 'postgres')
      const [rep, comp] = await guests(c, inv.id)
      const g = await gift(c, inv.id, comp.id)
      await as(c, 'service_role')
      await submit(c, inv.code, { companions: [] })
      await as(c, 'postgres')
      expect((await c.query('select guest_id from public.reservations where id = $1', [g.id])).rows[0].guest_id).toBe(rep.id)
    }))

  it('unknown code returns invalid_invite', () =>
    withTx(async (c) => {
      await as(c, 'service_role')
      expect((await submit(c, 'naoexiste1')).status).toBe('invalid_invite')
    }))
})

describe('permissões e leitura', () => {
  it('anon cannot execute submit_rsvp', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'anon')
      await expect(submit(c, inv.code)).rejects.toThrow(/permission denied/)
    }))

  it('anon can execute invite_state and gets null for unknown code', () =>
    withTx(async (c) => {
      await as(c, 'anon')
      const { rows } = await c.query(`select public.invite_state('naoexiste1') as s`)
      expect(rows[0].s).toBeNull()
    }))

  it('invite_state returns kind, rsvp, limits, guests and gifts of that invite only', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family', label: 'Família Silva', phone: PHONE })
      const other = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [{ name: 'Ana Silva' }] })
      await submit(c, other.code)
      await as(c, 'postgres')
      const [, ana] = await guests(c, inv.id)
      await gift(c, inv.id, ana.id)
      const [otherRep] = await guests(c, other.id)
      await gift(c, other.id, otherRep.id)
      await as(c, 'anon')
      const s = (await c.query('select public.invite_state($1) as s', [inv.code])).rows[0].s
      expect(s).toMatchObject({ kind: 'family', label: 'Família Silva', rsvp: 'going', phone: PHONE, maxExtra: 5, changes: 0 })
      expect(s.guests.map((g: { name: string; isRep: boolean }) => [g.name, g.isRep])).toEqual([['Marcos Silva', true], ['Ana Silva', false]])
      expect(s.gifts).toHaveLength(1)
      expect(s.gifts[0]).toMatchObject({ guestId: ana.id, guestName: 'Ana Silva' })
      expect(typeof s.gifts[0].title).toBe('string')
    }))

  it('invite_state shows the current holder of a gift after the companion who gave it left', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c, { kind: 'family', label: 'Família Silva', phone: PHONE })
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [{ name: 'Ana Silva' }] })
      await as(c, 'postgres')
      const [rep, ana] = await guests(c, inv.id)
      await gift(c, inv.id, ana.id)
      await as(c, 'service_role')
      await submit(c, inv.code, { repName: 'Marcos Silva', companions: [] })
      await as(c, 'anon')
      const s = (await c.query('select public.invite_state($1) as s', [inv.code])).rows[0].s
      expect(s.gifts[0]).toMatchObject({ guestId: rep.id, guestName: 'Marcos Silva' })
    }))

  it('invite_state of a person invite has maxExtra 1', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'anon')
      expect((await c.query('select public.invite_state($1) as s', [inv.code])).rows[0].s.maxExtra).toBe(1)
    }))
})

describe('admin_set_rsvp', () => {
  async function admin(c: PoolClient) {
    await c.query(`insert into public.admins (email) values ('rsvp-admin@example.test') on conflict do nothing`)
  }
  const setRsvp = async (c: PoolClient, id: string, rsvp: string, release: boolean | null = null) =>
    (await c.query('select public.admin_set_rsvp($1, $2, $3) as r', [id, rsvp, release])).rows[0].r as { status: string; count?: number }

  it('as non-admin raises 42501', () =>
    withTx(async (c) => {
      const inv = await mkInvite(c)
      await as(c, 'authenticated', 'nobody@example.test')
      await expect(setRsvp(c, inv.id, 'going')).rejects.toMatchObject({ code: '42501' })
    }))

  it('going creates the rep named after the label', () =>
    withTx(async (c) => {
      await admin(c)
      const inv = await mkInvite(c, { kind: 'family', label: 'Família Silva' })
      await as(c, 'authenticated', 'rsvp-admin@example.test')
      expect((await setRsvp(c, inv.id, 'going')).status).toBe('ok')
      await as(c, 'postgres')
      expect(await guests(c, inv.id)).toMatchObject([{ name: 'Família Silva', is_rep: true }])
      expect((await invite(c, inv.id)).rsvp).toBe('going')
    }))

  it('pending resets the answer and keeps guests', () =>
    withTx(async (c) => {
      await admin(c)
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code, { companions: [{ name: 'João Souza' }] })
      await as(c, 'authenticated', 'rsvp-admin@example.test')
      await setRsvp(c, inv.id, 'pending')
      await as(c, 'postgres')
      expect((await invite(c, inv.id)).rsvp).toBe('pending')
      expect(await guests(c, inv.id)).toHaveLength(2)
    }))

  it('declined with gifts and no decision returns gifts_decision', () =>
    withTx(async (c) => {
      await admin(c)
      const inv = await mkInvite(c)
      await as(c, 'service_role')
      await submit(c, inv.code)
      await as(c, 'postgres')
      const [rep] = await guests(c, inv.id)
      await gift(c, inv.id, rep.id)
      await as(c, 'authenticated', 'rsvp-admin@example.test')
      expect(await setRsvp(c, inv.id, 'declined')).toEqual({ status: 'gifts_decision', count: 1 })
    }))

  it('rejects an unknown rsvp value', () =>
    withTx(async (c) => {
      await admin(c)
      const inv = await mkInvite(c)
      await as(c, 'authenticated', 'rsvp-admin@example.test')
      expect((await setRsvp(c, inv.id, 'maybe')).status).toBe('invalid')
    }))
})
