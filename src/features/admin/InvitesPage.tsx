import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FaCheck, FaCopy, FaEnvelope, FaLink, FaMagnifyingGlass, FaPen, FaTrash } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { supabase } from '../../lib/supabase'
import { EmptyState, PageHeader, Skeleton } from './ui'
import './admin.css'

type Invite = { id: string; code: string; label: string }

const MAX_LABEL = 60
const MAX_LINES = 200

/** Minúsculas e sem acento, para a busca achar "Familia" em "Família". */
const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()
const linkOf = (code: string) => `${window.location.origin}/c/${code}`

/** Uma linha = um convite. Só o Enter separa: vírgulas ficam dentro do texto. */
function parseLines(raw: string) {
  const all = raw.split(/\r?\n/).map(clean).filter(Boolean)
  const lines = all.slice(0, MAX_LINES).map((l) => l.slice(0, MAX_LABEL))
  return {
    lines,
    cutText: all.slice(0, MAX_LINES).filter((l) => l.length > MAX_LABEL).length,
    cutLines: Math.max(0, all.length - MAX_LINES),
  }
}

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
  const [raw, setRaw] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [editing, setEditing] = useState<Invite | null>(null)
  const [editText, setEditText] = useState('')
  const [deleting, setDeleting] = useState<Invite | null>(null)
  const copyTimer = useRef<number | undefined>(undefined)

  const parsed = useMemo(() => parseLines(raw), [raw])

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('invites').select('id,code,label')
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
    if (parsed.lines.length === 0 || saving) return
    setSaving(true)
    setError(null)
    const { error: err } = await supabase.from('invites').insert(parsed.lines.map((label) => ({ label })))
    setSaving(false)
    if (err) return setError(`Não foi possível gerar os links. [${err.code ?? 'erro'}${err.message ? ` · ${err.message}` : ''}]`)
    setRaw('')
    await load()
  }

  async function saveEdit() {
    const label = clean(editText).slice(0, MAX_LABEL)
    if (!editing || !label) return
    const { error: err } = await supabase.from('invites').update({ label }).eq('id', editing.id)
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

  async function copyAll() {
    if (!shown.length) return
    if (await copy(shown.map((i) => `${i.label}: ${linkOf(i.code)}`).join('\n'))) flash('all')
    else setError('Não foi possível copiar.')
  }

  const count = parsed.lines.length

  return (
    <>
      <PageHeader
        title="Convites"
        subtitle={invites ? `${invites.length} ${invites.length === 1 ? 'convite' : 'convites'}` : 'Um link diferente para cada convidado ou família.'}
        actions={
          <button type="button" className="btn btn-ghost" onClick={() => void copyAll()} disabled={shown.length === 0}>
            {copied === 'all' ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />} {copied === 'all' ? 'Copiado' : 'Copiar todos'}
          </button>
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
            rows={5}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={'Família Silva\nMaria e João\nTio Carlos, Tia Ana e primos'}
            aria-describedby="invites-hint"
          />
        </label>
        <p id="invites-hint" className="field-hint">
          Um convite por linha: aperte Enter para separar. Vírgula faz parte do texto. Aparece no envelope como “Para: …” (até {MAX_LABEL} caracteres).
        </p>
        {(parsed.cutText > 0 || parsed.cutLines > 0) && (
          <p className="field-hint invite-warn" role="status">
            {parsed.cutText > 0 && `${parsed.cutText} ${parsed.cutText === 1 ? 'linha passou' : 'linhas passaram'} de ${MAX_LABEL} caracteres e será cortada. `}
            {parsed.cutLines > 0 && `Só as primeiras ${MAX_LINES} linhas serão criadas.`}
          </p>
        )}
        <div className="invite-new-actions">
          <span className="field-hint">{count === 0 ? 'Nenhuma linha' : `${count} ${count === 1 ? 'convite' : 'convites'}`}</span>
          <button type="button" className="btn btn-primary" onClick={() => void create()} disabled={count === 0 || saving}>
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
                      <td className="col-actions">
                        <div className="row-actions">
                          <button type="button" className="icon-btn" aria-label={`Copiar link de ${i.label}`} title="Copiar link" onClick={() => void copyOne(i)}>
                            {copied === i.id ? <FaCheck aria-hidden="true" /> : <FaCopy aria-hidden="true" />}
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Editar ${i.label}`}
                            onClick={() => {
                              setEditText(i.label)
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

      {editing && (
        <Modal onClose={() => setEditing(null)} labelledBy="inv-edit-title" className="admin-app admin-modal">
          <h2 id="inv-edit-title">Editar convite</h2>
          <div className="form-grid">
            <label>
              <span>Texto no envelope</span>
              <input type="text" maxLength={MAX_LABEL} value={editText} onChange={(e) => setEditText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void saveEdit()} data-autofocus />
            </label>
            <p className="field-hint">O link continua o mesmo.</p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void saveEdit()} disabled={!clean(editText)}>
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
