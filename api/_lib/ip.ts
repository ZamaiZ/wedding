import type { VercelRequest } from '@vercel/node'

/** IP de quem chamou (primeiro da cadeia `x-forwarded-for`), para o limite de tentativas. */
export function clientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for']
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim()
  return first || (req.headers['x-real-ip'] as string | undefined) || req.socket?.remoteAddress || 'unknown'
}
