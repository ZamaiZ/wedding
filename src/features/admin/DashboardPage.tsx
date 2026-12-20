import { useCallback, useEffect, useState } from 'react'
import { FaBoxOpen, FaChartPie, FaCircleXmark, FaGift, FaHourglassHalf, FaPlus, FaRegCircleCheck, FaUserCheck, FaUsers, FaUpRightFromSquare } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { siteConfig } from '../../config/site'
import { headcount } from '../../lib/rsvp'
import { supabase } from '../../lib/supabase'
import { EmptyState, PageHeader, Skeleton, StatCard } from './ui'
import './admin.css'

type Recent = { id: string; guest_name: string; created_at: string; items: { title: string } | { title: string }[] | null }
type Counts = { total: number; available: number; reserved: number }
type Answers = { going: number; people: number; declined: number; pending: number }

const titleOf = (r: Recent) => (Array.isArray(r.items) ? r.items[0]?.title : r.items?.title) ?? 'Item removido'
const ago = (iso: string) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  return d === 1 ? 'ontem' : `há ${d} dias`
}

/** Início do painel: números da lista, últimas reservas (ao vivo) e atalhos. */
export function DashboardPage() {
  const [counts, setCounts] = useState<Counts | null>(null)
  const [recent, setRecent] = useState<Recent[]>([])
  const [answers, setAnswers] = useState<Answers | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { a, b } = siteConfig.couple

  const load = useCallback(async () => {
    const [items, inv, res] = await Promise.all([
      supabase.from('items').select('status'),
      supabase.from('invites').select('rsvp,invite_guests(id)'),
      supabase.from('reservations').select('id,guest_name,created_at,items(title)').is('released_at', null).order('created_at', { ascending: false }).limit(5),
    ])
    if (items.error || inv.error || res.error) return setError('Não foi possível carregar o resumo.')
    const list = (items.data ?? []) as { status: 'available' | 'reserved' }[]
    const reserved = list.filter((i) => i.status === 'reserved').length
    setCounts({ total: list.length, reserved, available: list.length - reserved })
    setRecent((res.data ?? []) as unknown as Recent[])
    const invites = (inv.data ?? []) as unknown as { rsvp: 'pending' | 'going' | 'declined'; invite_guests: { id: string }[] }[]
    setAnswers({
      going: invites.filter((i) => i.rsvp === 'going').length,
      people: invites.reduce((n, i) => n + headcount({ rsvp: i.rsvp, guests: i.invite_guests }), 0),
      declined: invites.filter((i) => i.rsvp === 'declined').length,
      pending: invites.filter((i) => i.rsvp === 'pending').length,
    })
    setError(null)
  }, [])

  useEffect(() => {
    void load()
    const ch = supabase
      .channel('admin-dashboard')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reservations' }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invites' }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'invite_guests' }, () => void load())
      .subscribe()
    return () => void supabase.removeChannel(ch)
  }, [load])

  const pct = counts && counts.total > 0 ? Math.round((counts.reserved / counts.total) * 100) : 0

  return (
    <>
      <PageHeader title="Visão geral" subtitle={`A lista de presentes de ${a} & ${b} num relance.`} />
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      {counts === null ? (
        <Skeleton rows={3} />
      ) : (
        <div className="stats">
          <StatCard label="Itens na lista" value={counts.total} Icon={FaBoxOpen} />
          <StatCard label="Disponíveis" value={counts.available} Icon={FaRegCircleCheck} tone="sage" />
          <StatCard label="Já escolhidos" value={counts.reserved} Icon={FaGift} tone="rose" />
          <StatCard label="Progresso" value={`${pct}%`} hint="da lista já escolhida" Icon={FaChartPie} />
        </div>
      )}

      {answers && (
        <>
          <h2 className="stats-title">Confirmações de presença</h2>
          <div className="stats">
            <StatCard label="Pessoas confirmadas" value={answers.people} hint={`em ${answers.going} ${answers.going === 1 ? 'convite' : 'convites'}`} Icon={FaUsers} tone="sage" />
            <StatCard label="Convites confirmados" value={answers.going} Icon={FaUserCheck} tone="sage" />
            <StatCard label="Não vão" value={answers.declined} Icon={FaCircleXmark} tone="rose" />
            <StatCard label="Sem resposta" value={answers.pending} hint="convites pendentes" Icon={FaHourglassHalf} />
          </div>
        </>
      )}

      <div className="dash-grid">
        <section className="panel" aria-labelledby="recent-title">
          <div className="panel-head">
            <h2 id="recent-title">Últimas reservas</h2>
            <Link to="/admin/itens?aba=reservas" className="link-more">
              Ver todas
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState Icon={FaGift} title="Nenhuma reserva ainda">Quando alguém escolher um presente, ele aparece aqui na hora.</EmptyState>
          ) : (
            <ul className="recent">
              {recent.map((r) => (
                <li key={r.id}>
                  <span className="avatar" aria-hidden="true">
                    {r.guest_name.trim().slice(0, 1).toUpperCase()}
                  </span>
                  <span className="recent-text">
                    <b>{r.guest_name}</b>
                    <small>{titleOf(r)}</small>
                  </span>
                  <time dateTime={r.created_at}>{ago(r.created_at)}</time>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="quick-title">
          <div className="panel-head">
            <h2 id="quick-title">Atalhos</h2>
          </div>
          <div className="quick">
            <Link to="/admin/itens?novo=1" className="quick-link">
              <span className="tile">
                <FaPlus aria-hidden="true" />
              </span>
              <span>
                <b>Novo item</b>
                <small>Cadastre presentes com foto, preço e link</small>
              </span>
            </Link>
            <Link to="/admin/itens" className="quick-link">
              <span className="tile">
                <FaBoxOpen aria-hidden="true" />
              </span>
              <span>
                <b>Gerenciar itens</b>
                <small>Edite preços, textos e remova presentes</small>
              </span>
            </Link>
            <Link to="/" className="quick-link">
              <span className="tile">
                <FaUpRightFromSquare aria-hidden="true" />
              </span>
              <span>
                <b>Ver o site</b>
                <small>Veja como os convidados enxergam a lista</small>
              </span>
            </Link>
          </div>
        </section>
      </div>
    </>
  )
}
