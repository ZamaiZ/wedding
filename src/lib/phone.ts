/** Telefone brasileiro (DDD + 8 ou 9 dígitos, +55 opcional) -> E.164, ou null se inválido. */
export function normalizePhoneBR(raw: string): string | null {
  if (/[^\d\s()+-]/.test(raw)) return null
  let digits = raw.replace(/\D/g, '')
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2)
  if (digits.length !== 10 && digits.length !== 11) return null
  if (digits.startsWith('0') || digits[0] === '0') return null
  if (digits.length === 11 && digits[2] !== '9') return null
  return `+55${digits}`
}

/** +5511999998888 -> (11) 99999-8888 (para exibir no painel). */
export function formatPhoneBR(e164: string): string {
  const d = e164.replace(/\D/g, '').replace(/^55/, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return e164
}

/** Máscara ao digitar: só números, no formato (11) 99999-9999 (aceita colar com +55, espaços e traços). */
export function maskPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

/** WhatsApp do convite: "(11) 94721-9594" -> "5511947219594" (sem máscara, com 55). `null` se não for um celular completo com DDD. */
export function inviteWhatsapp(masked: string): string | null {
  let d = masked.replace(/\D/g, '')
  if (d.length === 13 && d.startsWith('55')) d = d.slice(2)
  return /^[1-9][0-9]9[0-9]{8}$/.test(d) ? `55${d}` : null
}
