import { inviteWhatsapp, maskPhone } from './phone'

export const MAX_LABEL = 60
export const MAX_LINES = 200

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
// O hífen separador vem depois de um espaço e é seguido de número ("Nome - 119…", "Nome - (11) 9…", "Nome - +55…") ou de nada. Tudo que vier depois é telefone: letras são descartadas.
// "Ana-Maria" e "Ana - Maria" seguem como nome.
const WITH_PHONE = /^(.*?)\s+-\s*([(+\d].*)?$/

/** Separa "Nome - telefone". Sem hífen de telefone: só o nome. */
export function splitInviteLine(line: string): { name: string; phone: string | null } {
  const m = WITH_PHONE.exec(line)
  return m ? { name: m[1], phone: m[2] ?? '' } : { name: line, phone: null }
}

/** Dígitos do telefone sem o 55 do país quando colado como "+55 …" ou com 12+ dígitos. */
const nationalDigits = (raw: string) => {
  const d = raw.replace(/\D/g, '')
  return d.length >= 12 && d.startsWith('55') ? d.slice(2) : /^\s*\+55/.test(raw) ? d.slice(2) : d
}

/** Texto do campo "vários": reescreve cada linha com telefone como "Nome - (11) 99999-9999" (máscara limita a 11 dígitos). */
export function formatInviteText(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const { name, phone } = splitInviteLine(line)
      if (phone === null) return line.slice(0, MAX_LABEL)
      return `${name.replace(/\s+/g, ' ').trimStart().slice(0, MAX_LABEL).trimEnd()} - ${maskPhone(nationalDigits(phone))}`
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
    const digits = phone === null ? '' : nationalDigits(phone)
    const full = digits ? inviteWhatsapp(digits) : null
    if (digits && !full) bad.push(i + 1)
    entries.push({ name: label, phone: full })
  })
  return { entries: entries.slice(0, MAX_LINES), bad, cut: Math.max(0, entries.length - MAX_LINES) }
}

/**
 * Posição do cursor no texto formatado. A conta é feita dentro da linha do cursor (a formatação nunca muda o número de linhas):
 * mesma quantidade de letras/números à esquerda; se acabou de digitar um separador (o hífen ou o espaço), passa pelos que a máscara acrescentou.
 */
export function caretAfterFormat(typed: string, caret: number, formatted: string): number {
  const alnum = /[\p{L}\p{N}]/u
  const before = typed.slice(0, caret)
  const lineIdx = before.split('\n').length - 1
  const typedLine = before.slice(before.lastIndexOf('\n') + 1)
  const lines = formatted.split('\n')
  const line = [...(lines[lineIdx] ?? '')]
  let count = 0
  for (const ch of typedLine) if (alnum.test(ch)) count++
  let pos = 0
  let seen = 0
  while (pos < line.length && seen < count) {
    if (alnum.test(line[pos])) seen++
    pos++
  }
  const last = typedLine[typedLine.length - 1]
  if (typedLine && !alnum.test(last)) while (pos < line.length && !alnum.test(line[pos])) pos++
  const offset = lines.slice(0, lineIdx).reduce((n, l) => n + l.length + 1, 0)
  return offset + line.slice(0, pos).join('').length
}
