import { useCallback, useEffect, useMemo, useState } from 'react'
import { FaArrowUpRightFromSquare, FaBoxOpen, FaMagnifyingGlass, FaPen, FaPlus, FaTrash } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import { formatBRL } from '../../lib/format'
import { isHttpUrl } from '../../lib/imageUpload'
import { supabase } from '../../lib/supabase'
import { PriceInput } from './PriceInput'
import { EmptyState, PageHeader, Skeleton } from './ui'
import './admin.css'

type Item = { id: string; title: string; description: string | null; price_cents: number | null; images: string[]; source_url: string | null; status: 'available' | 'reserved' }
type Filter = 'all' | 'available' | 'reserved'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'available', label: 'Disponíveis' },
  { id: 'reserved', label: 'Reservados' },
]
/** Minúsculas e sem acento, para a busca achar "Cafe" em "Café". */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function ItemsPage() {
  const [items, setItems] = useState<Item[] | null>(null)
  const [editing, setEditing] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState<Item | null>(null)
  const [form, setForm] = useState<{ title: string; description: string; price: number | null; link: string }>({ title: '', description: '', price: null, link: '' })
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('items').select('id,title,description,price_cents,images,source_url,status').order('title')
    if (err) return setError('Não foi possível carregar os itens.')
    setItems((data ?? []) as Item[])
  }, [])

  useEffect(() => {
    void load()
    // Reserva nova ou liberada muda o status dos itens.
    const ch = supabase
      .channel('admin-items')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => void load())
      .subscribe()
    return () => void supabase.removeChannel(ch)
  }, [load])

  const shown = useMemo(() => {
    const q = plain(query.trim())
    return (items ?? []).filter((i) => (filter === 'all' || i.status === filter) && (!q || plain(i.title).includes(q)))
  }, [items, query, filter])

  function startEdit(it: Item) {
    setForm({ title: it.title, description: it.description ?? '', price: it.price_cents, link: it.source_url ?? '' })
    setEditing(it)
  }

  async function save() {
    if (!editing || !form.title.trim()) return
    const link = form.link.trim()
    if (link && !isHttpUrl(link)) return setError('O link de referência precisa começar com http:// ou https://')
    const { error: err } = await supabase
      .from('items')
      .update({ title: form.title.trim(), description: form.description.trim() || null, price_cents: form.price, source_url: link || null })
      .eq('id', editing.id)
    if (err) return setError('Não foi possível salvar.')
    setEditing(null)
    await load()
  }

  async function remove() {
    if (!deleting) return
    const { error: err } = await supabase.from('items').delete().eq('id', deleting.id)
    setDeleting(null)
    if (err) return setError('Não foi possível excluir.')
    await load()
  }

  const available = (items ?? []).filter((i) => i.status === 'available').length
  const importButton = (
    <Link className="btn btn-primary" to="/admin/novo">
      <FaPlus aria-hidden="true" /> Novo item
    </Link>
  )

  return (
    <>
      <PageHeader
        title="Itens"
        subtitle={items ? `${items.length} ${items.length === 1 ? 'item' : 'itens'} · ${available} ${available === 1 ? 'disponível' : 'disponíveis'}` : undefined}
        actions={importButton}
      />
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      {items === null ? (
        <Skeleton rows={5} />
      ) : items.length === 0 ? (
        <div className="panel">
          <EmptyState Icon={FaBoxOpen} title="Nenhum item ainda" action={importButton}>
            Use “Novo item” para cadastrar os presentes da lista.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="filters">
            <label className="search">
              <FaMagnifyingGlass aria-hidden="true" />
              <input type="search" placeholder="Buscar item" aria-label="Buscar item" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
            <div className="chips" role="group" aria-label="Filtrar por situação">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="panel">
              <EmptyState Icon={FaMagnifyingGlass} title="Nada encontrado">
                Tente outro nome ou mude o filtro.
              </EmptyState>
            </div>
          ) : (
            <div className="panel table-card">
              <table className="data">
                <thead>
                  <tr>
                    <th className="col-photo">
                      <span className="visually-hidden">Foto</span>
                    </th>
                    <th>Título</th>
                    <th>Preço</th>
                    <th>Situação</th>
                    <th className="col-actions">
                      <span className="visually-hidden">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((it) => (
                    <tr key={it.id} className="has-photo">
                      <td className="col-photo">{it.images[0] ? <img src={it.images[0]} alt="" width={56} height={56} loading="lazy" /> : <span className="photo-empty" aria-hidden="true" />}</td>
                      <td className="col-title">
                        <b>{it.title}</b>
                      </td>
                      <td data-label="Preço">{it.price_cents != null ? formatBRL(it.price_cents) : '—'}</td>
                      <td data-label="Situação">{it.status === 'reserved' ? <span className="badge badge-warn">Reservado</span> : <span className="badge badge-ok">Disponível</span>}</td>
                      <td className="col-actions">
                        <div className="row-actions">
                          {it.source_url && (
                            <a className="icon-btn" href={it.source_url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Abrir link de referência de ${it.title}`} title="Abrir link de referência">
                              <FaArrowUpRightFromSquare aria-hidden="true" />
                            </a>
                          )}
                          <button type="button" className="icon-btn" aria-label={`Editar ${it.title}`} onClick={() => startEdit(it)}>
                            <FaPen aria-hidden="true" />
                          </button>
                          <button type="button" className="icon-btn is-danger" aria-label={`Excluir ${it.title}`} onClick={() => setDeleting(it)}>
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
        <Modal onClose={() => setEditing(null)} labelledBy="edit-title" className="admin-app admin-modal">
          <h2 id="edit-title">Editar item</h2>
          <div className="form-grid">
            <label>
              <span>Título</span>
              <input type="text" maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-autofocus />
            </label>
            <label>
              <span>Descrição</span>
              <textarea maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            <label>
              <span>Preço</span>
              <PriceInput value={form.price} onChange={(price) => setForm({ ...form, price })} />
            </label>
            <label>
              <span>Link de referência (opcional)</span>
              <input type="url" inputMode="url" maxLength={2000} placeholder="https://loja.com/produto" value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />
            </label>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" onClick={() => void save()}>
                Salvar
              </button>
            </div>
          </div>
        </Modal>
      )}

      {deleting && (
        <Modal onClose={() => setDeleting(null)} labelledBy="del-title" className="admin-app admin-modal">
          <h2 id="del-title">Excluir item?</h2>
          <p>“{deleting.title}” será removido da lista. Isso não pode ser desfeito.</p>
          {deleting.status === 'reserved' && <p className="form-alert">Este item já foi escolhido: a reserva também será apagada.</p>}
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
