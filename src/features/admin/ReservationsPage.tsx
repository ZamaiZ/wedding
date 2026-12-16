import { useCallback, useEffect, useState } from 'react'
import { FaWhatsapp } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { downloadCsv, toCsv } from '../../lib/csv'
import { formatPhoneBR } from '../../lib/phone'
import { supabase } from '../../lib/supabase'
import './admin.css'

type Reservation = {
  id: string
  item_id: string
  guest_name: string
  guest_phone: string
  guest_email: string
  created_at: string
  released_at: string | null
  items: { title: string } | { title: string }[] | null
}
const titleOf = (r: Reservation) => (Array.isArray(r.items) ? r.items[0]?.title : r.items?.title) ?? 'Item removido'
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function ReservationsPage() {
  const [rows, setRows] = useState<Reservation[] | null>(null)
  const [releasing, setReleasing] = useState<Reservation | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('reservations')
      .select('id,item_id,guest_name,guest_phone,guest_email,created_at,released_at,items(title)')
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
      toCsv((rows ?? []).map((r) => ({ Item: titleOf(r), Nome: r.guest_name, Telefone: r.guest_phone, Email: r.guest_email, Data: when(r.created_at), Situacao: r.released_at ? 'Liberado' : 'Ativa' }))),
    )
  }

  if (rows === null) return <p role="status">{error ?? 'Carregando…'}</p>
  const active = rows.filter((r) => !r.released_at)
  const history = rows.filter((r) => r.released_at)

  return (
    <section className="admin">
      <h2>Reservas</h2>
      {error && <p role="alert" className="form-alert">{error}</p>}
      {rows.length === 0 && <p>Nenhuma reserva ainda. Quando alguém escolher um presente, ele aparece aqui na hora.</p>}
      {rows.length > 0 && (
        <div className="admin-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv}>Exportar CSV</button>
        </div>
      )}

      {active.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Item</th><th>Nome</th><th>Telefone</th><th>E-mail</th><th>Quando</th><th /></tr>
            </thead>
            <tbody>
              {active.map((r) => (
                <tr key={r.id}>
                  <td>{titleOf(r)}</td>
                  <td>{r.guest_name}</td>
                  <td>
                    {formatPhoneBR(r.guest_phone)}{' '}
                    <a href={`https://wa.me/${r.guest_phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${r.guest_name}`}>
                      <FaWhatsapp aria-hidden="true" />
                    </a>
                  </td>
                  <td>{r.guest_email}</td>
                  <td>{when(r.created_at)}</td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReleasing(r)}>Liberar item</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {history.length > 0 && (
        <>
          <h2 style={{ marginTop: '2rem' }}>Histórico</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Item</th><th>Nome</th><th>E-mail</th><th>Reservado</th><th>Liberado</th></tr>
              </thead>
              <tbody>
                {history.map((r) => (
                  <tr key={r.id}>
                    <td>{titleOf(r)}</td><td>{r.guest_name}</td><td>{r.guest_email}</td><td>{when(r.created_at)}</td><td>{when(r.released_at!)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {releasing && (
        <Modal onClose={() => setReleasing(null)} labelledBy="release-title">
          <h2 id="release-title">Liberar este item?</h2>
          <p>
            “{titleOf(releasing)}” volta para a lista e a reserva de {releasing.guest_name} fica no histórico.
          </p>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setReleasing(null)}>Cancelar</button>
            <button type="button" className="btn btn-primary" data-autofocus onClick={() => void release()}>Confirmar</button>
          </div>
        </Modal>
      )}
    </section>
  )
}
