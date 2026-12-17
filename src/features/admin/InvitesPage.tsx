import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { FaCheck, FaCopy, FaEnvelope, FaLink, FaMagnifyingGlass, FaMessage, FaPen, FaTrash, FaWhatsapp } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { caretAfterFormat, formatInviteText, MAX_LABEL, MAX_LINES, parseInviteText } from '../../lib/inviteLines'
import { formatPhoneBR, inviteWhatsapp, maskPhone } from '../../lib/phone'
import { supabase } from '../../lib/supabase'
import { whatsappUrl } from '../../lib/whatsapp'
import { InviteMessageModal } from './InviteMessageModal'
import { useInviteMessage } from './useInviteMessage'
import { EmptyState, PageHeader, Skeleton } from './ui'
import './admin.css'

type Invite = { id: string; code: string; label: string; phone: string | null }

/** Minúsculas e sem acento, para a busca achar "Familia" em "Família". */
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const linkOf = (code: string) => `${window.location.origin}/c/${code}`

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Links de convite: cada linha do campo vira um convite com link próprio; o texto aparece no envelope ("Para: …"). */
export function InvitesPage() {
  const [invites, setInvites] = useState<Invite[] | null>(null)
  const { template, save: saveTemplate } = useInviteMessage()
  const [msgOpen, setMsgOpen] = useState(false)
  const [raw, setRaw] = useState('')
  const area = useRef<HTMLTextAreaElement>(null)
  const caret = useRef<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [editing, setEditing] = useState<Invite | null>(null)
  const [editText, setEditText] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [deleting, setDeleting] = useState<Invite | null>(null)
  const copyTimer = useRef<number | undefined>(undefined)

  const parsed = useMemo(() => parseInviteText(raw), [raw])
  const withPhone = parsed.entries.filter((e) => e.phone).length

  // A máscara reescreve o texto: devolve o cursor ao lugar certo depois de cada digitação.
  function onType(e: ChangeEvent<HTMLTextAreaElement>) {
    const typed = e.target.value
    const formatted = formatInviteText(typed)
    caret.current = caretAfterFormat(typed, e.target.selectionStart, formatted)
    setRaw(formatted)
  }
  useLayoutEffect(() => {
    if (caret.current === null || !area.current) return
    area.current.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [raw])

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('invites').select('id,code,label,phone')
    if (err) return setError('Não foi possível carregar os convites.')
    setInvites(((data ?? []) as Invite[]).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')))
  }, [])

  useEffect(() => {
    void load()
    return () => window.clearTimeout(copyTimer.current)
  }, [load])

  const shown = useMemo(() => {
    const q = plain(query.trim())
    return (invites ?? []).filter((i) => !q || plain(i.label).includes(q))
  }, [invites, query])

  function flash(key: string) {
    setCopied(key)
    window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopied(null), 1800)
  }

  async function create() {
    if (parsed.entries.length === 0 || parsed.bad.length > 0 || saving) return
    setSaving(true)
    setError(null)
    const { error: err } = await supabase.from('invites').insert(parsed.entries.map((e) => ({ label: e.name, phone: e.phone })))
    setSaving(false)
    if (err) return setError(`Não foi possível gerar os links. [${err.code ?? 'erro'}${err.message ? ` · ${err.message}` : ''}]`)
    setRaw('')
    await load()
  }

  async function saveEdit() {
    const label = clean(editText).slice(0, MAX_LABEL)
    const phone = inviteWhatsapp(editPhone)
    if (!editing || !label || (editPhone && !phone)) return
    const { error: err } = await supabase.from('invites').update({ label, phone }).eq('id', editing.id)
    if (err) return setError('Não foi possível salvar.')
    setEditing(null)
    await load()
  }

  async function remove() {
    if (!deleting) return
    const { error: err } = await supabase.from('invites').delete().eq('id', deleting.id)
    setDeleting(null)
    if (err) return setError('Não foi possível excluir.')
    await load()
  }

  async function copyOne(i: Invite) {
    if (await copy(linkOf(i.code))) flash(i.id)
    else setError('Não foi possível copiar. Selecione o link e copie à mão.')
  }

  const waLink = (i: Invite) => whatsappUrl(template, i.phone!, i.label, linkOf(i.code))
  const shownWithPhone = useMemo(() => shown.filter((i) => i.phone), [shown])

  async function copyWa(i: Invite) {
    if (await copy(waLink(i))) flash(`wa-${i.id}`)
    else setError('Não foi possível copiar. Tente de novo.')
  }

  async function copyAllWa() {
    if (!shownWithPhone.length) return
    if (await copy(shownWithPhone.map((i) => `${i.label}: ${waLink(i)}`).join('\n'))) flash('wa-all')
    else setError('Não foi possível copiar.')
  }

  async function copyAll() {
    if (!shown.length) return
    if (await copy(shown.map((i) => `${i.label}: ${linkOf(i.code)}`).join('\n'))) flash('all')
    else setError('Não foi possível copiar.')
  }

  const count = parsed.entries.length
  const editBad = editPhone !== '' && inviteWhatsapp(editPhone) === null

  return (
    <>
      <PageHeader
        title="Convites"
        subtitle={invites ? `${invites.length} ${invites.length === 1 ? 'convite' : 'convites'}` : 'Um link diferente para cada convidado ou família.'}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setMsgOpen(true)}>
              <FaMessage aria-hidden="true" /> Mensagem do WhatsApp
            </button>
            <button type="button" className="btn btn-ghost btn-wa" onClick={() => void copyAllWa()} disabled={shownWithPhone.length === 0} title="Copia uma linha por convite com número: nome e link do WhatsApp">
              {copied === 'wa-all' ? <FaCheck aria-hidden="true" /> : <FaWhatsapp aria-hidden="true" />} {copied === 'wa-all' ? 'Copiado' : 'Copiar links do WhatsApp'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => void copyAll()} disabled={shown.length === 0}>
              {copied === 'all' ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />} {copied === 'all' ? 'Copiado' : 'Copiar todos'}
            </button>
          </>
        }
      />
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      <div className="panel pad invite-new">
        <label className="form-field">
          <span>Novos convites</span>
          <textarea
            ref={area}
            rows={5}
            value={raw}
            onChange={onType}
            placeholder={'Família Silva - (11) 99999-9999\nMaria e João\nTio Carlos, Tia Ana e primos'}
            aria-describedby="invites-hint"
          />
        </label>
        <p id="invites-hint" className="field-hint">
          Um convite por linha: aperte Enter para separar. Para incluir o WhatsApp, escreva <b>Nome - 11999999999</b>: a máscara aparece ao digitar. Aparece no envelope como “Para: …” (até {MAX_LABEL} caracteres).
        </p>
        {parsed.bad.length > 0 && (
          <p className="field-hint invite-warn" role="status">
            {parsed.bad.length === 1 ? `Linha ${parsed.bad[0]}: número incompleto.` : `Linhas ${parsed.bad.join(', ')}: número incompleto.`} Use DDD + 9 dígitos, ou apague o número.
          </p>
        )}
        {parsed.cut > 0 && (
          <p className="field-hint invite-warn" role="status">
            Só os primeiros {MAX_LINES} convites serão criados.
          </p>
        )}
        <div className="invite-new-actions">
          <span className="field-hint">{count === 0 ? 'Nenhuma linha' : `${count} ${count === 1 ? 'convite' : 'convites'}${withPhone ? ` · ${withPhone} com WhatsApp` : ''}`}</span>
          <button type="button" className="btn btn-primary" onClick={() => void create()} disabled={count === 0 || parsed.bad.length > 0 || saving}>
            <FaLink aria-hidden="true" /> {saving ? 'Gerando…' : 'Gerar links'}
          </button>
        </div>
      </div>

      {invites === null ? (
        <Skeleton rows={4} />
      ) : invites.length === 0 ? (
        <div className="panel">
          <EmptyState Icon={FaEnvelope} title="Nenhum convite ainda">
            Escreva os nomes acima, um por linha, e gere os links.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="filters">
            <label className="search">
              <FaMagnifyingGlass aria-hidden="true" />
              <input type="search" placeholder="Buscar convite" aria-label="Buscar convite" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          {shown.length === 0 ? (
            <div className="panel">
              <EmptyState Icon={FaMagnifyingGlass} title="Nada encontrado">
                Tente outro nome.
              </EmptyState>
            </div>
          ) : (
            <div className="panel table-card">
              <table className="data">
                <thead>
                  <tr>
                    <th>Texto no envelope</th>
                    <th>Link</th>
                    <th>WhatsApp</th>
                    <th className="col-actions">
                      <span className="visually-hidden">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((i) => (
                    <tr key={i.id}>
                      <td className="col-title">
                        <b>{i.label}</b>
                      </td>
                      <td data-label="Link">
                        <code className="invite-code">/c/{i.code}</code>
                      </td>
                      <td data-label="WhatsApp" className="inv-phone-cell">
                        {i.phone ? formatPhoneBR(i.phone) : <span className="inv-none">—</span>}
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          {i.phone && (
                            <a
                              className="icon-btn is-whats"
                              href={waLink(i)}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Enviar o convite de ${i.label} pelo WhatsApp (abre em nova aba)`}
                              title="Enviar pelo WhatsApp"
                            >
                              <FaWhatsapp aria-hidden="true" />
                            </a>
                          )}
                          {i.phone && (
                            <button type="button" className="icon-btn is-whats is-soft" aria-label={`Copiar link do WhatsApp de ${i.label}`} title="Copiar link do WhatsApp" onClick={() => void copyWa(i)}>
                              {copied === `wa-${i.id}` ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />}
                            </button>
                          )}
                          <button type="button" className="icon-btn" aria-label={`Copiar link de ${i.label}`} title="Copiar link" onClick={() => void copyOne(i)}>
                            {copied === i.id ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />}
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Editar ${i.label}`}
                            onClick={() => {
                              setEditText(i.label)
                              setEditPhone(i.phone ? maskPhone(i.phone.slice(2)) : '')
                              setEditing(i)
                            }}
                          >
                            <FaPen aria-hidden="true" />
                          </button>
                          <button type="button" className="icon-btn is-danger" aria-label={`Excluir ${i.label}`} onClick={() => setDeleting(i)}>
                            <FaTrash aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {msgOpen && <InviteMessageModal template={template} onSave={saveTemplate} onClose={() => setMsgOpen(false)} />}

      {editing && (
        <Modal onClose={() => setEditing(null)} labelledBy="inv-edit-title" className="admin-app admin-modal">
          <h2 id="inv-edit-title">Editar convite</h2>
          <div className="form-grid">
            <label>
              <span>Texto no envelope</span>
              <input type="text" maxLength={MAX_LABEL} value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveEdit()} data-autofocus />
            </label>
            <label>
              <span>WhatsApp (opcional)</span>
              <span className="linkfield">
                <FaWhatsapp aria-hidden="true" />
                <input type="text" inputMode="numeric" autoComplete="off" placeholder="(11) 99999-9999" value={editPhone} aria-invalid={editBad} onChange={(e) => setEditPhone(maskPhone(e.target.value))} onKeyDown={(e) => e.key === 'Enter' && void saveEdit()} />
              </span>
            </label>
            {editBad && (
              <small className="field-error" role="alert">
                Número incompleto. Use DDD + 9 dígitos.
              </small>
            )}
            <p className="field-hint">O link continua o mesmo. Deixe o WhatsApp vazio para remover o número.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void saveEdit()} disabled={!clean(editText) || editBad}>
                Salvar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {deleting && (
        <Modal onClose={() => setDeleting(null)} labelledBy="inv-del-title" className="admin-app admin-modal">
          <h2 id="inv-del-title">Excluir convite?</h2>
          <p>O link de “{deleting.label}” deixa de mostrar esse texto: quem abrir verá o convite genérico. Isso não pode ser desfeito.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-danger" data-autofocus onClick={() => void remove()}>
              Excluir
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
