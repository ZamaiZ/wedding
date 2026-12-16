import { useCallback, useEffect, useState } from 'react'
import { FaPen, FaTrash } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import { formatBRL } from '../../lib/format'
import { parsePriceToCents } from '../../lib/price'
import { supabase } from '../../lib/supabase'
import { centsToText } from './ReviewCard'
import './admin.css'

type Item = { id: string; title: string; description: string | null; price_cents: number | null; images: string[]; status: 'available' | 'reserved' }

export function ItemsPage() {
  const [items, setItems] = useState<Item[] | null>(null)
  const [editing, setEditing] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState<Item | null>(null)
  const [form, setForm] = useState({ title: '', description: '', price: '' })
  const [error, setError] = useState<string | null>(null)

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

  if (items === null) return <p role="status">{error ?? 'Carregando…'}</p>

  return (
    <section className="admin">
      <h2>Itens</h2>
      {error && <p role="alert" className="form-alert">{error}</p>}
      <div className="admin-actions">
        <Link className="btn btn-primary btn-sm" to="/admin/importar">Importar links</Link>
        <span className="admin-note">{items.length} item(ns), {items.filter((i) => i.status === 'available').length} disponível(is)</span>
      </div>
      {items.length === 0 ? (
        <p>Nenhum item ainda. Use “Importar links” para começar.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th /><th>Título</th><th>Preço</th><th>Situação</th><th /></tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td>{it.images[0] && <img src={it.images[0]} alt="" width={48} height={48} style={{ objectFit: 'cover', borderRadius: 8 }} />}</td>
                  <td>{it.title}</td>
                  <td>{it.price_cents != null ? formatBRL(it.price_cents) : '—'}</td>
                  <td>{it.status === 'reserved' ? <span className="badge badge-warn">Reservado</span> : <span className="badge badge-ok">Disponível</span>}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Editar ${it.title}`} onClick={() => startEdit(it)}><FaPen aria-hidden="true" /></button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Excluir ${it.title}`} onClick={() => setDeleting(it)}><FaTrash aria-hidden="true" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal onClose={() => setEditing(null)} labelledBy="edit-title">
          <h2 id="edit-title">Editar item</h2>
          <div className="reserve-form admin">
            <label><span>Título</span><input type="text" maxLength={200} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} data-autofocus /></label>
            <label><span>Descrição</span><textarea maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
            <label><span>Preço (R$)</span><input type="text" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="button" className="btn btn-primary" onClick={() => void save()}>Salvar</button>
            </div>
          </div>
        </Modal>
      )}

      {deleting && (
        <Modal onClose={() => setDeleting(null)} labelledBy="del-title">
          <h2 id="del-title">Excluir item?</h2>
          <p>“{deleting.title}” será removido da lista. Isso não pode ser desfeito.</p>
          {deleting.status === 'reserved' && <p className="form-alert">Este item já foi escolhido: a reserva também será apagada.</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setDeleting(null)}>Cancelar</button>
            <button type="button" className="btn btn-danger" data-autofocus onClick={() => void remove()}>Excluir</button>
          </div>
        </Modal>
      )}
    </section>
  )
}
