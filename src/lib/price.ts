/** "1.299,90" | "1299.90" | "R$ 1.299" | "59,9" -> centavos. Sem preço válido (ou zero) -> null. */
export function parsePriceToCents(raw: string | number | null | undefined): number | null {
  if (raw == null) return null
  const s = String(raw).replace(/[^\d.,]/g, '')
  if (!/\d/.test(s)) return null

  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  let intPart = s
  let decPart = ''
  const decimalAt = (i: number) => {
    intPart = s.slice(0, i)
    decPart = s.slice(i + 1)
  }
  if (lastDot >= 0 && lastComma >= 0) {
    decimalAt(Math.max(lastDot, lastComma))
  } else {
    const sep = lastComma >= 0 ? ',' : lastDot >= 0 ? '.' : ''
    if (sep) {
      const idx = s.lastIndexOf(sep)
      const after = s.length - idx - 1
      const occurrences = s.split(sep).length - 1
      // 1 ou 2 dígitos após o separador único = decimal; 3 dígitos ou vários separadores = milhar.
      if (occurrences === 1 && (after === 1 || after === 2)) decimalAt(idx)
    }
  }
  const whole = intPart.replace(/\D/g, '') || '0'
  const cents = (decPart.replace(/\D/g, '') + '00').slice(0, 2)
  const total = Number(whole) * 100 + Number(cents)
  return Number.isSafeInteger(total) && total > 0 ? total : null
}
