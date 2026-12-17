import { useCallback, useEffect, useMemo, useState } from 'react'
import { FaBoxOpen, FaMagnifyingGlass, FaPen, FaPlus, FaTrash } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import { formatBRL } from '../../lib/format'
import { parsePriceToCents } from '../../lib/price'
import { supabase } from '../../lib/supabase'
import { centsToText } from './ReviewCard'
import { EmptyState, PageHeader, Skeleton } from './ui'
import './admin.css'

type Item = { id: string; title: string; description: string | null; price_cents: number | null; images: string[]; status: 'available' | 'reserved' }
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
  const [form, setForm] = useState({ title: '', description: '', price: '' })
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('items').select('id,title,description,price_cents,images,status').order('title')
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
    setForm({ title: it.title, description: it.description ?? '', price: centsToText(it.price_cents) })
    setEditing(it)
  }

  async function save() {
    if (!editing || !form.title.trim()) return
    const { error: err } = await supabase
      .from('items')
      .update({ title: form.title.trim(), description: form.description.trim() || null, price_cents: parsePriceToCents(form.price) })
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
    <Link className="btn btn-primary" to="/admin/importar">
      <FaPlus aria-hidden="true" /> Importar links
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
            Use “Importar links” para trazer os presentes das lojas.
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
              <span>Preço (R$)</span>
              <input type="text" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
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
