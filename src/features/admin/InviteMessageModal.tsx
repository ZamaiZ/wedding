import { useMemo, useRef, useState } from 'react'
import { FaArrowRotateLeft, FaCheck, FaWhatsapp } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { DEFAULT_INVITE_MESSAGE, inviteMessage, MAX_MESSAGE, MESSAGE_VARS } from '../../lib/whatsapp'

type Props = { template: string; onSave: (text: string) => Promise<boolean>; onClose: () => void }

const SAMPLE_NAME = 'Família Silva'

/** Edita o texto da mensagem de convite. $nome e $link viram o texto do convite e o link de acesso; a prévia mostra o resultado como no WhatsApp. */
export function InviteMessageModal({ template, onSave, onClose }: Props) {
  const [text, setText] = useState(template)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const sampleLink = `${window.location.origin}/c/a1b2c3d4e5`

  const preview = useMemo(() => inviteMessage(text.trim(), SAMPLE_NAME, sampleLink), [text, sampleLink])
  const changed = text.trim() !== template
  const missingLink = text.trim() !== '' && !text.includes('$link')
  const isDefault = text.trim() === DEFAULT_INVITE_MESSAGE

  // Insere a variável onde está o cursor (ou no lugar do trecho selecionado) e devolve o foco ao campo.
  function insert(v: string) {
    const el = area.current
    if (!el) return
    const a = el.selectionStart
    const b = el.selectionEnd
    const next = text.slice(0, a) + v + text.slice(b)
    if (next.length > MAX_MESSAGE) return
    setText(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(a + v.length, a + v.length)
    })
  }

  async function save() {
    if (saving || !text.trim()) return
    setSaving(true)
    setFailed(false)
    const ok = await onSave(text.trim())
    setSaving(false)
    if (ok) onClose()
    else setFailed(true)
  }

  // partes da prévia: o link ganha cor de link, como no WhatsApp
  const parts = preview.split(sampleLink)

  return (
    <Modal onClose={onClose} labelledBy="msg-title" className="admin-app admin-modal wa-modal">
      <h2 id="msg-title">Mensagem do WhatsApp</h2>
      <p className="wa-lead">É o texto que abre pronto ao tocar no botão <FaWhatsapp aria-hidden="true" className="wa-lead-ico" /> de cada convite.</p>

      <label className="form-field">
        <span>Texto</span>
        <textarea ref={area} rows={5} maxLength={MAX_MESSAGE} value={text} onChange={(e) => setText(e.target.value)} data-autofocus aria-describedby="msg-hint" />
      </label>

      <div className="wa-vars" role="group" aria-label="Inserir variável">
        {MESSAGE_VARS.map((v) => (
          <button key={v} type="button" className="wa-chip" onClick={() => insert(v)}>
            <code>{v}</code>
            <small>{v === '$nome' ? 'nome do convite' : 'link de acesso'}</small>
          </button>
        ))}
        <span className="wa-count" aria-live="off">
          {text.length}/{MAX_MESSAGE}
        </span>
      </div>
      <p id="msg-hint" className="field-hint">
        Toque numa variável para inseri-la onde está o cursor.
      </p>
      {missingLink && (
        <p role="status" className="field-hint invite-warn">
          Sem <b>$link</b> o convidado não recebe o acesso ao convite.
        </p>
      )}

      <div className="wa-preview" aria-label="Prévia da mensagem">
        <small className="wa-preview-label">Prévia · {SAMPLE_NAME}</small>
        <div className="wa-chat">
          <div className="wa-bubble" key={preview.length === 0 ? 'empty' : 'msg'}>
            {preview ? (
              parts.map((p, i) => (
                <span key={i}>
                  {p}
                  {i < parts.length - 1 && <span className="wa-link">{sampleLink}</span>}
                </span>
              ))
            ) : (
              <span className="wa-empty">Escreva a mensagem acima.</span>
            )}
            <span className="wa-time">
              12:00 <FaCheck aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>

      {failed && (
        <p role="alert" className="form-alert">
          Não foi possível salvar. Confira a conexão e tente de novo.
        </p>
      )}
      <div className="modal-actions wa-actions">
        <button type="button" className="btn btn-ghost wa-reset" onClick={() => setText(DEFAULT_INVITE_MESSAGE)} disabled={isDefault}>
          <FaArrowRotateLeft aria-hidden="true" /> Restaurar padrão
        </button>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={!changed || !text.trim() || saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
      </div>
    </Modal>
  )
}
