import { useCallback, useEffect, useState } from 'react'
import { FaChevronDown, FaDownload, FaGift, FaWhatsapp } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { downloadCsv, toCsv } from '../../lib/csv'
import { formatPhoneBR } from '../../lib/phone'
import { supabase } from '../../lib/supabase'
import { EmptyState, PageHeader, Skeleton } from './ui'
import './admin.css'

type Reservation = {
  id: string
  item_id: string
  guest_name: string
  guest_phone: string | null
  guest_email: string | null
  created_at: string
  released_at: string | null
  invites: { label: string } | { label: string }[] | null
  invite_guests: { name: string } | { name: string }[] | null
  items: { title: string } | { title: string }[] | null
}
const titleOf = (r: Reservation) => (Array.isArray(r.items) ? r.items[0]?.title : r.items?.title) ?? 'Item removido'
const one = <T,>(v: T | T[] | null): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined))
/** Quem deu o presente hoje: a pessoa do convite (se ela saiu, o nome guardado na reserva). */
const giverOf = (r: Reservation) => one(r.invite_guests)?.name ?? r.guest_name
const inviteOf = (r: Reservation) => one(r.invites)?.label ?? 'sem convite'
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function ReservationsPage() {
  const [rows, setRows] = useState<Reservation[] | null>(null)
  const [releasing, setReleasing] = useState<Reservation | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('reservations')
      .select('id,item_id,guest_name,guest_phone,guest_email,created_at,released_at,items(title),invites(label),invite_guests(name)')
      .order('created_at', { ascending: false })
    if (err) return setError('Não foi possível carregar as reservas.')
    setRows((data ?? []) as unknown as Reservation[])
  }, [])

  useEffect(() => {
    void load()
    const ch = supabase
      .channel('admin-reservations')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => void load())
      .subscribe()
    return () => void supabase.removeChannel(ch)
  }, [load])

  async function release() {
    if (!releasing) return
    const { error: err } = await supabase.rpc('release_reservation', { p_item_id: releasing.item_id })
    setReleasing(null)
    if (err) return setError('Não foi possível liberar o item.')
    await load()
  }

  function exportCsv() {
    downloadCsv(
      'reservas.csv',
      toCsv((rows ?? []).map((r) => ({ Item: titleOf(r), Convite: inviteOf(r), 'Dado por': giverOf(r), Nome: r.guest_name, Telefone: r.guest_phone ?? '', Email: r.guest_email ?? '', Data: when(r.created_at), Situacao: r.released_at ? 'Liberado' : 'Ativa' }))),
    )
  }

  const active = (rows ?? []).filter((r) => !r.released_at)
  const history = (rows ?? []).filter((r) => r.released_at)

  return (
    <>
      <PageHeader
        title="Reservas"
        subtitle={rows ? `${active.length} ${active.length === 1 ? 'ativa' : 'ativas'}${history.length ? ` · ${history.length} no histórico` : ''}` : undefined}
        actions={
          rows && rows.length > 0 ? (
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>
              <FaDownload aria-hidden="true" /> Exportar CSV
            </button>
          ) : undefined
        }
      />
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      {rows === null ? (
        <Skeleton rows={4} />
      ) : rows.length === 0 ? (
        <div className="panel">
          <EmptyState Icon={FaGift} title="Nenhuma reserva ainda">
            Quando alguém escolher um presente, ele aparece aqui na hora.
          </EmptyState>
        </div>
      ) : (
        <>
          {active.length === 0 ? (
            <div className="panel">
              <EmptyState Icon={FaGift} title="Nenhuma reserva ativa">
                Todas as reservas foram liberadas. Veja o histórico abaixo.
              </EmptyState>
            </div>
          ) : (
            <div className="panel table-card">
              <table className="data">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Dado por</th>
                    <th>Convite</th>
                    <th>Contato</th>
                    <th>Quando</th>
                    <th className="col-actions">
                      <span className="visually-hidden">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {active.map((r) => (
                    <tr key={r.id}>
                      <td className="col-title">
                        <b>{titleOf(r)}</b>
                      </td>
                      <td data-label="Dado por">{giverOf(r)}</td>
                      <td data-label="Convite">{r.invites ? inviteOf(r) : <span className="muted">sem convite</span>}</td>
                      <td data-label="Contato">
                        <span className="contact">
                          {r.guest_phone ? (
                            <>
                              <span>{formatPhoneBR(r.guest_phone)}</span>
                              <a className="icon-btn is-whats" href={`https://wa.me/${r.guest_phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${giverOf(r)}`}>
                                <FaWhatsapp aria-hidden="true" />
                              </a>
                            </>
                          ) : (
                            <span>—</span>
                          )}
                        </span>
                        {r.guest_email && <small className="muted">{r.guest_email}</small>}
                      </td>
                      <td data-label="Quando">{when(r.created_at)}</td>
                      <td className="col-actions">
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReleasing(r)}>
                          Liberar item
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {history.length > 0 && (
            <section className="history">
              <button type="button" className="history-toggle" aria-expanded={showHistory} onClick={() => setShowHistory((s) => !s)}>
                <FaChevronDown aria-hidden="true" /> Histórico ({history.length})
              </button>
              {showHistory && (
                <div className="panel table-card">
                  <table className="data">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Dado por</th>
                        <th>Reservado</th>
                        <th>Liberado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((r) => (
                        <tr key={r.id}>
                          <td className="col-title">
                            <b>{titleOf(r)}</b>
                          </td>
                          <td data-label="Dado por">
                            {giverOf(r)}
                            {r.guest_email && <small className="muted">{r.guest_email}</small>}
                          </td>
                          <td data-label="Reservado">{when(r.created_at)}</td>
                          <td data-label="Liberado">{when(r.released_at!)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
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
    </>
  )
}
