import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { FaCheck, FaCopy, FaEnvelope, FaLink, FaMagnifyingGlass, FaMessage, FaPen, FaTrash, FaUsers, FaWhatsapp } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { caretAfterFormat, formatInviteText, MAX_LABEL, MAX_LINES, parseInviteText } from '../../lib/inviteLines'
import { formatPhoneBR, inviteWhatsapp, maskPhone } from '../../lib/phone'
import { headcount, MAX_EXTRA, rsvpBadge } from '../../lib/rsvp'
import { supabase } from '../../lib/supabase'
import { whatsappUrl } from '../../lib/whatsapp'
import type { InviteKind } from '../../types'
import { InviteGuestsModal, sortedGuests, type AdminInvite } from './InviteGuestsModal'
import { InviteMessageModal } from './InviteMessageModal'
import { WhatsappAction } from './WhatsappAction'
import { useInviteMessage } from './useInviteMessage'
import { EmptyState, PageHeader, Skeleton } from './ui'
import './admin.css'

type Invite = AdminInvite
type Filter = 'all' | 'pending' | 'going' | 'declined' | 'changed'
const FILTERS: [Filter, string][] = [['all', 'Todos'], ['pending', 'Pendentes'], ['going', 'Vão'], ['declined', 'Não vão'], ['changed', 'Mudaram de ideia']]
const KINDS: [InviteKind, string][] = [['person', 'Pessoa'], ['family', 'Família']]
const toneClass = { ok: 'badge-ok', no: 'badge-bad', wait: 'badge-warn' } as const
const SELECT = 'id,code,label,phone,kind,rsvp,rsvp_changes,rsvp_changed_at,invite_guests(id,name,phone,is_rep,position),reservations(id,guest_id,guest_name,released_at,items(title))'
const day = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })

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
  const [editKind, setEditKind] = useState<InviteKind>('person')
  const [newKind, setNewKind] = useState<InviteKind>('person')
  const [filter, setFilter] = useState<Filter>('all')
  const [openGuests, setOpenGuests] = useState<string | null>(null)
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
    const { data, error: err } = await supabase.from('invites').select(SELECT)
    if (err) return setError('Não foi possível carregar os convites.')
    setInvites(((data ?? []) as unknown as Invite[]).sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')))
  }, [])

  // A tela acompanha as respostas ao vivo: qualquer mudança em convites, pessoas ou reservas recarrega a lista.
  useEffect(() => {
    void load()
    let timer: number | undefined
    const reload = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => void load(), 250)
    }
    const ch = supabase
      .channel('admin-invites')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invites' }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invite_guests' }, reload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, reload)
      .subscribe()
    return () => {
      window.clearTimeout(copyTimer.current)
      window.clearTimeout(timer)
      void supabase.removeChannel(ch)
    }
  }, [load])

  const shown = useMemo(() => {
    const q = plain(query.trim())
    return (invites ?? []).filter((i) => (!q || plain(i.label).includes(q)) && (filter === 'all' || (filter === 'changed' ? i.rsvp_changes > 0 : i.rsvp === filter)))
  }, [invites, query, filter])
  const counts = useMemo(() => {
    const list = invites ?? []
    return { all: list.length, pending: list.filter((i) => i.rsvp === 'pending').length, going: list.filter((i) => i.rsvp === 'going').length, declined: list.filter((i) => i.rsvp === 'declined').length, changed: list.filter((i) => i.rsvp_changes > 0).length }
  }, [invites])
  const guestsOpen = invites?.find((i) => i.id === openGuests) ?? null

  function flash(key: string) {
    setCopied(key)
    window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopied(null), 1800)
  }

  async function create() {
    if (parsed.entries.length === 0 || parsed.bad.length > 0 || saving) return
    setSaving(true)
    setError(null)
    const { error: err } = await supabase.from('invites').insert(parsed.entries.map((e) => ({ label: e.name, phone: e.phone, kind: newKind })))
    setSaving(false)
    if (err) return setError(`Não foi possível gerar os links. [${err.code ?? 'erro'}${err.message ? ` · ${err.message}` : ''}]`)
    setRaw('')
    await load()
  }

  async function saveEdit() {
    const label = clean(editText).slice(0, MAX_LABEL)
    const phone = inviteWhatsapp(editPhone)
    if (!editing || !label || (editPhone && !phone)) return
    if (editing.kind === 'family' && editKind === 'person' && sortedGuests(editing).filter((g) => !g.is_rep).length > MAX_EXTRA.person) {
      return setError(`“${editing.label}” tem mais de ${MAX_EXTRA.person} acompanhante. Remova pessoas antes de mudar para Pessoa.`)
    }
    const { error: err } = await supabase.from('invites').update({ label, phone, kind: editKind }).eq('id', editing.id)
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
        <div className="seg" role="group" aria-label="Tipo dos novos convites">
          {KINDS.map(([k, label]) => (
            <button key={k} type="button" className="chip" aria-pressed={newKind === k} onClick={() => setNewKind(k)}>
              {label}
            </button>
          ))}
          <span className="field-hint">{newKind === 'person' ? 'Pessoa: a pessoa e mais 1 acompanhante.' : 'Família: o representante e até 5 acompanhantes.'}</span>
        </div>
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
            <div className="chips" role="group" aria-label="Filtrar por resposta">
              {FILTERS.map(([f, label]) => (
                <button key={f} type="button" className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  {label} · {counts[f]}
                </button>
              ))}
            </div>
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
                    <th>Convite</th>
                    <th>Presença</th>
                    <th>Pessoas</th>
                    <th>Presentes</th>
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
                        <small className="inv-kind">{i.kind === 'family' ? 'Família' : 'Pessoa'}</small>
                      </td>
                      <td data-label="Presença">
                        <span className={`badge ${toneClass[rsvpBadge({ rsvp: i.rsvp, changes: i.rsvp_changes }).tone]}`}>{rsvpBadge({ rsvp: i.rsvp, changes: i.rsvp_changes }).label}</span>
                        {i.rsvp_changes > 0 && (
                          <small className="inv-changed-note" title={`Mudou de ideia ${i.rsvp_changes} ${i.rsvp_changes === 1 ? 'vez' : 'vezes'}`}>
                            Mudou de ideia{i.rsvp_changed_at ? ` · ${day(i.rsvp_changed_at)}` : ''}
                          </small>
                        )}
                      </td>
                      <td data-label="Pessoas">{i.rsvp === 'going' ? headcount({ rsvp: i.rsvp, guests: i.invite_guests }) : <span className="inv-none">—</span>}</td>
                      <td data-label="Presentes">{i.reservations.filter((r) => !r.released_at).length || <span className="inv-none">—</span>}</td>
                      <td data-label="Link">
                        <code className="invite-code">/c/{i.code}</code>
                      </td>
                      <td data-label="WhatsApp" className="inv-phone-cell">
                        {i.phone ? formatPhoneBR(i.phone) : <span className="inv-none">—</span>}
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button type="button" className="icon-btn" aria-label={`Pessoas e presentes de ${i.label}`} title="Pessoas e presentes" onClick={() => setOpenGuests(i.id)}>
                            <FaUsers aria-hidden="true" />
                          </button>
                          {i.phone && <WhatsappAction name={i.label} href={waLink(i)} onCopy={() => copy(waLink(i))} />}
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
                              setEditKind(i.kind)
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

      {guestsOpen && <InviteGuestsModal invite={guestsOpen} onClose={() => setOpenGuests(null)} onChanged={() => void load()} />}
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
            <div className="seg" role="group" aria-label="Tipo do convite">
              {KINDS.map(([k, label]) => (
                <button key={k} type="button" className="chip" aria-pressed={editKind === k} onClick={() => setEditKind(k)}>
                  {label}
                </button>
              ))}
            </div>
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
          <p>O link de “{deleting.label}” deixa de funcionar e a resposta e as pessoas deste convite são apagadas. As reservas dele continuam na lista de reservas. Isso não pode ser desfeito.</p>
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
