import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, type ClipboardEvent, type KeyboardEvent } from 'react'
import { FaPlus, FaWhatsapp, FaXmark } from 'react-icons/fa6'
import { inviteWhatsapp, maskPhone } from '../../lib/phone'

export type InviteRow = { id: string; label: string; phone: string }

export const MAX_LABEL = 60
export const MAX_ROWS = 200

let seq = 0
export const blankRow = (label = ''): InviteRow => ({ id: `r${++seq}`, label, phone: '' })

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/** WhatsApp preenchido mas incompleto/inválido (vazio é permitido). */
export const phoneInvalid = (r: InviteRow) => r.phone !== '' && inviteWhatsapp(r.phone) === null

type Props = { rows: InviteRow[]; onChange: (rows: InviteRow[]) => void }

/**
 * Linhas "nome + WhatsApp (opcional)". Enter cria outra linha; colar vários nomes (um por linha) cria uma linha para cada.
 */
export function InviteRows({ rows, onChange }: Props) {
  const reduced = useReducedMotion() ?? false
  const focusId = useRef<string | null>(null)
  const full = rows.length >= MAX_ROWS

  useEffect(() => {
    if (!focusId.current) return
    document.querySelector<HTMLInputElement>(`[data-name="${focusId.current}"]`)?.focus()
    focusId.current = null
  }, [rows])

  const patch = (id: string, p: Partial<InviteRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...p } : r)))

  function addAfter(id: string) {
    if (full) return
    const next = blankRow()
    const at = rows.findIndex((r) => r.id === id)
    focusId.current = next.id
    onChange([...rows.slice(0, at + 1), next, ...rows.slice(at + 1)])
  }

  function remove(id: string) {
    const left = rows.filter((r) => r.id !== id)
    onChange(left.length ? left : [blankRow()])
  }

  function onKey(e: KeyboardEvent, r: InviteRow) {
    if (e.key !== 'Enter') return
    e.preventDefault()
    if (clean(r.label)) addAfter(r.id)
  }

  // vários nomes colados (um por linha) viram várias linhas
  function onPaste(e: ClipboardEvent<HTMLInputElement>, r: InviteRow) {
    const lines = e.clipboardData.getData('text').split(/\r?\n/).map(clean).filter(Boolean)
    if (lines.length < 2) return
    e.preventDefault()
    const at = rows.findIndex((x) => x.id === r.id)
    const room = MAX_ROWS - rows.length + (clean(r.label) ? 0 : 1)
    const take = lines.slice(0, Math.max(room, 1)).map((l) => l.slice(0, MAX_LABEL))
    const fresh = (clean(r.label) ? take : take.slice(1)).map((l) => blankRow(l))
    const base = clean(r.label) ? rows : rows.map((x) => (x.id === r.id ? { ...x, label: take[0] } : x))
    const merged = [...base.slice(0, at + 1), ...fresh, ...base.slice(at + 1)]
    focusId.current = (fresh[fresh.length - 1] ?? r).id
    onChange(merged)
  }

  return (
    <div className="inv-rows">
      <div className="inv-rows-head" aria-hidden="true">
        <span>Nome no envelope</span>
        <span>WhatsApp (opcional)</span>
      </div>
      <AnimatePresence initial={false}>
        {rows.map((r, i) => {
          const bad = phoneInvalid(r)
          return (
            <motion.div
              key={r.id}
              layout={reduced ? false : 'position'}
              className="inv-row"
              initial={reduced ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inv-row-inner">
                <label className="inv-name">
                  <span className="visually-hidden">Nome do convite {i + 1}</span>
                  <input
                    type="text"
                    data-name={r.id}
                    maxLength={MAX_LABEL}
                    placeholder={i === 0 ? 'Família Silva' : 'Nome do convite'}
                    value={r.label}
                    onChange={(e) => patch(r.id, { label: e.target.value })}
                    onKeyDown={(e) => onKey(e, r)}
                    onPaste={(e) => onPaste(e, r)}
                  />
                </label>
                <div className="inv-phone">
                  <label className="linkfield">
                    <FaWhatsapp aria-hidden="true" />
                    <span className="visually-hidden">WhatsApp do convite {i + 1} (opcional)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="(11) 99999-9999"
                      value={r.phone}
                      aria-invalid={bad}
                      aria-describedby={bad ? `inv-bad-${r.id}` : undefined}
                      onChange={(e) => patch(r.id, { phone: maskPhone(e.target.value) })}
                      onKeyDown={(e) => onKey(e, r)}
                    />
                  </label>
                  {bad && (
                    <small id={`inv-bad-${r.id}`} className="field-error" role="alert">
                      Número incompleto. Use DDD + 9 dígitos.
                    </small>
                  )}
                </div>
                <button type="button" className="icon-btn inv-x" aria-label={`Remover linha ${i + 1}`} title="Remover" onClick={() => remove(r.id)}>
                  <FaXmark aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>
      <button type="button" className="add-card inv-add" disabled={full} onClick={() => addAfter(rows[rows.length - 1].id)}>
        <FaPlus aria-hidden="true" /> Adicionar convite
      </button>
    </div>
  )
}
