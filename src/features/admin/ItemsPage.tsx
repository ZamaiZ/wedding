import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FaBoxOpen, FaCircleCheck, FaCoins, FaGift, FaMagnifyingGlass, FaPlus, FaRegCircleCheck } from 'react-icons/fa6'
import { useSearchParams } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import { useDraftItems, hasContent } from '../../hooks/useDraftItems'
import { formatBRL } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { EditItemDialog, type ItemPatch } from './EditItemDialog'
import { GiftCard, type Item } from './GiftCard'
import { NewItemDialog } from './NewItemDialog'
import { ReservationsPanel } from './ReservationsPanel'
import { giverOf, RESERVATION_SELECT, titleOf, type Reservation } from './reservations'
import { EmptyState, PageHeader, Skeleton, StatCard, Tabs } from './ui'
import './admin.css'

type Filter = 'all' | 'available' | 'reserved'
type Tab = 'presentes' | 'reservas'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'available', label: 'Disponíveis' },
  { id: 'reserved', label: 'Reservados' },
]
/** Minúsculas e sem acento, para a busca achar "Cafe" em "Café". */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Itens do painel: o catálogo de presentes e, na outra aba, as reservas feitas pelos convidados. */
export function ItemsPage() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = params.get('aba') === 'reservas' ? 'reservas' : 'presentes'
  const [items, setItems] = useState<Item[] | null>(null)
  const [rows, setRows] = useState<Reservation[] | null>(null)
  const [editing, setEditing] = useState<Item | null>(null)
  const [deleting, setDeleting] = useState<Item | null>(null)
  const [releasing, setReleasing] = useState<Reservation | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const drafts = useDraftItems()
  const pending = drafts.drafts.filter(hasContent).length

  const load = useCallback(async () => {
    const [it, rs] = await Promise.all([
      supabase.from('items').select('id,title,description,price_cents,images,source_url,status').order('title'),
      supabase.from('reservations').select(RESERVATION_SELECT).order('created_at', { ascending: false }),
    ])
    if (it.error || rs.error) return setError('Não foi possível carregar os itens.')
    setItems((it.data ?? []) as Item[])
    setRows((rs.data ?? []) as unknown as Reservation[])
  }, [])

  useEffect(() => {
    void load()
    // Reserva nova ou liberada muda o status dos itens e as reservas.
    const ch = supabase
      .channel('admin-items')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => void load())
      .subscribe()
    return () => void supabase.removeChannel(ch)
  }, [load])

  // atalhos antigos (/admin/novo) chegam como ?novo=1: abre o diálogo e limpa o endereço
  useEffect(() => {
    if (params.get('novo') !== '1') return
    setCreating(true)
    const next = new URLSearchParams(params)
    next.delete('novo')
    setParams(next, { replace: true })
  }, [params, setParams])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 4200)
    return () => clearTimeout(t)
  }, [toast])

  const setTab = (t: Tab) => {
    const next = new URLSearchParams(params)
    if (t === 'reservas') next.set('aba', 'reservas')
    else next.delete('aba')
    setParams(next, { replace: true })
  }

  const giverByItem = useMemo(() => {
    const m = new Map<string, string>()
    for (const r of rows ?? []) if (!r.released_at) m.set(r.item_id, giverOf(r))
    return m
  }, [rows])

  const shown = useMemo(() => {
    const q = plain(query.trim())
    return (items ?? []).filter((i) => (filter === 'all' || i.status === filter) && (!q || plain(i.title).includes(q)))
  }, [items, query, filter])

  async function save(patch: ItemPatch): Promise<string | null> {
    if (!editing) return null
    const { error: err } = await supabase.from('items').update(patch).eq('id', editing.id)
    if (err) return 'Não foi possível salvar.'
    setEditing(null)
    setToast('Item atualizado.')
    await load()
    return null
  }

  async function remove() {
    if (!deleting) return
    const { error: err } = await supabase.from('items').delete().eq('id', deleting.id)
    setDeleting(null)
    if (err) return setError('Não foi possível excluir.')
    setToast('Item excluído.')
    await load()
  }

  async function release() {
    if (!releasing) return
    const { error: err } = await supabase.rpc('release_reservation', { p_item_id: releasing.item_id })
    setReleasing(null)
    if (err) return setError('Não foi possível liberar o item.')
    setToast('Item liberado: voltou para a lista.')
    await load()
  }

  const list = items ?? []
  const reserved = list.filter((i) => i.status === 'reserved')
  const reservedValue = reserved.reduce((n, i) => n + (i.price_cents ?? 0), 0)
  const activeCount = (rows ?? []).filter((r) => !r.released_at).length

  const newButton = (
    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
      <FaPlus aria-hidden="true" /> Novo item
      {pending > 0 && (
        <span className="btn-badge" title="Rascunho em andamento">
          {pending}
        </span>
      )}
    </button>
  )

  return (
    <>
      <PageHeader title="Itens" subtitle="Os presentes da lista e quem já escolheu cada um." actions={newButton} />
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      {items === null || rows === null ? (
        <Skeleton rows={5} />
      ) : (
        <>
          <div className="stats stats-compact">
            <StatCard label="Na lista" value={list.length} Icon={FaBoxOpen} />
            <StatCard label="Disponíveis" value={list.length - reserved.length} Icon={FaRegCircleCheck} tone="sage" />
            <StatCard label="Escolhidos" value={reserved.length} Icon={FaGift} tone="rose" />
            <StatCard label="Valor escolhido" value={formatBRL(reservedValue)} Icon={FaCoins} />
          </div>

          <Tabs
            label="Seções de itens"
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'presentes', label: 'Presentes', count: list.length },
              { id: 'reservas', label: 'Reservas', count: activeCount },
            ]}
          />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              id={`panel-${tab}`}
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              className="tab-panel"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            >
              {tab === 'presentes' ? (
                list.length === 0 ? (
                  <div className="panel">
                    <EmptyState Icon={FaBoxOpen} title="Nenhum item ainda" action={newButton}>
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
                      <div className="gift-grid">
                        <AnimatePresence initial={false}>
                          {shown.map((it, i) => (
                            <GiftCard key={it.id} item={it} index={i} giver={giverByItem.get(it.id)} onEdit={() => setEditing(it)} onDelete={() => setDeleting(it)} />
                          ))}
                        </AnimatePresence>
                      </div>
                    )}
                  </>
                )
              ) : (
                <ReservationsPanel rows={rows} onRelease={setReleasing} />
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}

      <NewItemDialog
        open={creating}
        onClose={() => setCreating(false)}
        d={drafts}
        onPublished={(n) => {
          setToast(`${n} ${n === 1 ? 'item publicado' : 'itens publicados'}: já aparecem na lista dos convidados.`)
          void load()
        }}
      />
      <EditItemDialog item={editing} onClose={() => setEditing(null)} onSave={save} />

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

      {releasing && (
        <Modal onClose={() => setReleasing(null)} labelledBy="release-title" className="admin-app admin-modal">
          <h2 id="release-title">Liberar este item?</h2>
          <p>
            “{titleOf(releasing)}” volta para a lista e a reserva de {giverOf(releasing)} fica no histórico.
          </p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setReleasing(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" data-autofocus onClick={() => void release()}>
              Confirmar
            </button>
          </div>
        </Modal>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div className="admin-app toast" role="status" initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10 }} transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
            <FaCircleCheck aria-hidden="true" /> {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
