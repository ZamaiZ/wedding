import { anonClient, serviceClient } from './supabase.js'

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export type AuthDeps = {
  getUser: (token: string) => Promise<{ user: { email?: string } | null }>
  isAdminEmail: (email: string) => Promise<boolean>
}

const defaultDeps = (): AuthDeps => ({
  getUser: async (token) => {
    const { data } = await anonClient().auth.getUser(token)
    return { user: data.user }
  },
  isAdminEmail: async (email) => {
    const { data, error } = await serviceClient().from('admins').select('email').eq('email', email).maybeSingle()
    // Sem este log, uma chave de serviço errada vira um 403 mudo.
    if (error) console.error('admins lookup failed:', error.code, error.message)
    return !!data
  },
})

/** Valida o JWT do Supabase e confere a allowlist `admins`. */
export async function requireAdmin(authHeader: string | undefined, deps: AuthDeps = defaultDeps()): Promise<{ email: string }> {
  const token = /^Bearer (\S+)$/i.exec(authHeader ?? '')?.[1]
  if (!token) throw new HttpError(401, 'unauthorized')
  let email: string | undefined
  try {
    email = (await deps.getUser(token)).user?.email?.toLowerCase()
  } catch {
    throw new HttpError(401, 'unauthorized')
  }
  if (!email) throw new HttpError(401, 'unauthorized')
  if (!(await deps.isAdminEmail(email))) throw new HttpError(403, 'forbidden')
  return { email }
}
