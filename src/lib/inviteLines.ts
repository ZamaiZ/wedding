import { inviteWhatsapp, maskPhone } from './phone'

export const MAX_LABEL = 60
export const MAX_LINES = 200

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
// O hífen separador vem depois de um espaço ("Nome - 119…"); nome = menor prefixo cujo resto só tem caracteres de telefone. "Ana-Maria" e "Ana - Maria" seguem como nome.
const WITH_PHONE = /^(.*?)\s+-\s*([\d\s()+.-]*)$/

/** Separa "Nome - telefone". Sem hífen de telefone: só o nome. */
export function splitInviteLine(line: string): { name: string; phone: string | null } {
  const m = WITH_PHONE.exec(line)
  return m ? { name: m[1], phone: m[2] } : { name: line, phone: null }
}

/** Texto do campo "vários": reescreve cada linha com telefone como "Nome - (11) 99999-9999" (máscara limita a 11 dígitos). */
export function formatInviteText(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const { name, phone } = splitInviteLine(line)
      if (phone === null) return line.slice(0, MAX_LABEL)
      return `${name.replace(/\s+/g, ' ').trimStart().slice(0, MAX_LABEL).trimEnd()} - ${maskPhone(phone)}`
    })
    .join('\n')
}

export type InviteEntry = { name: string; phone: string | null }

/** Linhas válidas para salvar (`phone` já sem máscara e com 55) e os números (1, 2, …) das linhas com telefone incompleto. */
export function parseInviteText(text: string) {
  const entries: InviteEntry[] = []
  const bad: number[] = []
  text.split(/\r?\n/).forEach((raw, i) => {
    const { name, phone } = splitInviteLine(raw)
    const label = clean(name).slice(0, MAX_LABEL)
    if (!label) return
    const digits = phone === null ? '' : phone.replace(/\D/g, '')
    const full = digits ? inviteWhatsapp(digits) : null
    if (digits && !full) bad.push(i + 1)
    entries.push({ name: label, phone: full })
  })
  return { entries: entries.slice(0, MAX_LINES), bad, cut: Math.max(0, entries.length - MAX_LINES) }
}

/** Posição do cursor no texto formatado: mesma contagem de letras/números à esquerda; se acabou de digitar um separador, passa por cima dos separadores que a máscara acrescentou. */
export function caretAfterFormat(typed: string, caret: number, formatted: string): number {
  const alnum = /[\p{L}\p{N}]/u
  let count = 0
  for (const ch of typed.slice(0, caret)) if (alnum.test(ch)) count++
  const justSeparator = caret > 0 && !alnum.test(typed[caret - 1])
  let pos = 0
  let seen = 0
  const chars = [...formatted]
  while (pos < chars.length && seen < count) {
    if (alnum.test(chars[pos])) seen++
    pos++
  }
  if (justSeparator) while (pos < chars.length && !alnum.test(chars[pos]) && chars[pos] !== '\n') pos++
  return chars.slice(0, pos).join('').length
}
