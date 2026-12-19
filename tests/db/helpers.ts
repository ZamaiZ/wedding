import pg from 'pg'

/** Postgres do Supabase local (`pnpm exec supabase start`). */
export const pool = new pg.Pool({ connectionString: 'postgres://postgres:postgres@127.0.0.1:55322/postgres', max: 8 })

/** Roda `fn` numa transação que sempre é desfeita no fim: os testes não deixam rastro. */
export async function withTx(fn: (c: pg.PoolClient) => Promise<void>): Promise<void> {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await fn(c)
  } finally {
    await c.query('rollback').catch(() => {})
    c.release()
  }
}

/** Assume um papel do Supabase dentro da transação (e o e-mail do JWT, para `is_admin()`). */
export async function as(c: pg.PoolClient, role: 'anon' | 'authenticated' | 'service_role' | 'postgres', email?: string): Promise<void> {
  if (role === 'postgres') {
    await c.query('reset role')
    return
  }
  await c.query('reset role')
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(email ? { role, email } : { role })])
  await c.query(`set local role ${role}`)
}

let seq = 0
const uniq = () => `${Date.now().toString(36)}${(seq++).toString(36)}`

export async function mkInvite(
  c: pg.PoolClient,
  o: { kind?: 'person' | 'family'; label?: string; phone?: string | null; rsvp?: string } = {},
): Promise<{ id: string; code: string }> {
  const code = `t${uniq()}`.slice(0, 12).padEnd(8, 'x')
  const { rows } = await c.query(
    `insert into public.invites (code, label, phone, kind, rsvp) values ($1, $2, $3, coalesce($4, 'person'), coalesce($5, 'pending')) returning id, code`,
    [code, o.label ?? 'Maria Souza', o.phone ?? null, o.kind ?? null, o.rsvp ?? null],
  )
  return rows[0]
}

export async function mkItem(c: pg.PoolClient, title = `Item ${uniq()}`): Promise<string> {
  const { rows } = await c.query(`insert into public.items (title) values ($1) returning id`, [title])
  return rows[0].id
}

/** Adiciona uma pessoa ao convite; devolve o id. */
export async function mkGuest(c: pg.PoolClient, inviteId: string, o: { name?: string; phone?: string | null; isRep?: boolean; position?: number } = {}): Promise<string> {
  const { rows } = await c.query(
    `insert into public.invite_guests (invite_id, name, phone, is_rep, position) values ($1, $2, $3, $4, $5) returning id`,
    [inviteId, o.name ?? `Pessoa ${uniq()}`, o.phone ?? null, o.isRep ?? false, o.position ?? 0],
  )
  return rows[0].id
}
