import { useEffect, useMemo, useRef, useState } from 'react'
import { FaCheck, FaGift, FaMagnifyingGlass, FaXmark } from 'react-icons/fa6'
import { useAvailableItems } from '../../hooks/useAvailableItems'
import { siteConfig } from '../../config/site'
import { useInviteContext } from '../access/InviteContext'
import { BackButton } from '../intro/BackButton'
import { MyPresenceSheet } from '../rsvp/MyPresenceSheet'
import { sortItems } from '../../lib/sort'
import type { PublicItem, SortMode } from '../../types'
import { EmptyState } from './EmptyState'
import { ItemCard } from './ItemCard'
import { ItemModal } from './ItemModal'
import { MediaViewer, viewerSlides } from './MediaViewer'
import { ReserveForm } from './ReserveForm'
import { SortSelect } from './SortSelect'
import { ThanksModal } from './ThanksModal'
import './guest.css'

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
const NOTICE_MS = 9000
const TAKEN ='Esse presente acabou de ser escolhido por outra pessoa. Que tal escolher outro?'
type View = { kind: 'none' } | { kind: 'media'; item: PublicItem } | { kind: 'detail'; item: PublicItem } | { kind: 'form'; item: PublicItem } | { kind: 'thanks'; giver: string | null }

export function ListPage({ onReplay, onDenied }: { onReplay: () => void; onDenied: () => void }) {
  const { code, state, refresh } = useInviteContext()
  const [sheet, setSheet] = useState(false)
  const { items, status, refetch, markTaken } = useAvailableItems(code)
  const [mode, setMode] = useState<SortMode>('az')
  const [view, setView] = useState<View>({ kind: 'none' })
  const [notice, setNotice] = useState<string | null>(null)
  const submitting = useRef(false) // reserva em andamento: o item sumir da lista nesse intervalo pode ser a nossa própria reserva
  // o aviso some sozinho
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), NOTICE_MS)
    return () => window.clearTimeout(id)
  }, [notice])

  const grid = useRef<HTMLUListElement>(null)
  const [reordering, setReordering] = useState(false)
  const reorderTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(reorderTimer.current), [])

  // Troca de ordenação: os cartões partem em onda; se a lista está rolada para baixo, sobe até o início dela.
  function changeMode(next: SortMode) {
    if (next === mode) return
    setReordering(true)
    window.clearTimeout(reorderTimer.current)
    reorderTimer.current = window.setTimeout(() => setReordering(false), 1200)
    setMode(next)
    const top = grid.current?.getBoundingClientRect().top ?? 0
    if (top < 0) grid.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const sorted = useMemo(() => sortItems(items, mode), [items, mode])
  // Busca por nome: sem diferenciar maiúsculas nem acentos; cada palavra digitada precisa aparecer no nome.
  const [query, setQuery] = useState('')
  const visible = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean)
    if (!words.length) return sorted
    return sorted.filter((i) => {
      const t = fold(i.title)
      return words.every((w) => t.includes(w))
    })
  }, [sorted, query])

  // O convite deixou de existir enquanto o convidado estava aqui: volta para a página de acesso.
  useEffect(() => {
    if (status === 'denied') onDenied()
  }, [status, onDenied])

  // A resposta do convite mudou em outro lugar (outra aba, painel dos noivos): atualiza o estado e a tela volta para a confirmação.
  useEffect(() => {
    if (status === 'locked') void refresh()
  }, [status, refresh])

  // Item aberto (detalhe ou formulário) sumiu da lista: outra pessoa escolheu. Fecha e avisa com gentileza.
  useEffect(() => {
    if ((view.kind === 'media' || view.kind === 'detail' || view.kind === 'form') && !submitting.current && status === 'ready' && !items.some((i) => i.id === view.item.id)) {
      setView({ kind: 'none' })
      setNotice(TAKEN)
    }
  }, [items, view, status])

  return (
    <main className="list-page">
      <header className="list-head">
        <div className="list-back">
          <BackButton onClick={onReplay} />
        </div>
        <span className="head-mono" aria-hidden="true">
          {siteConfig.couple.a[0]}&amp;{siteConfig.couple.b[0]}
        </span>
        <p className="couple">
          {siteConfig.couple.a} &amp; {siteConfig.couple.b}
        </p>
        <h1>Lista de presentes</h1>
        <svg className="head-rule" viewBox="0 0 120 10" fill="none" stroke="currentColor" strokeWidth="0.8" aria-hidden="true">
          <path d="M2 5h42M76 5h42" />
          <path d="M60 1l4 4-4 4-4-4z" fill="currentColor" stroke="none" />
        </svg>
        <p className="lede">Escolha com carinho. Quando você escolhe um presente, ele sai da lista para os outros convidados.</p>
        <button type="button" className="presence-chip" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <FaCheck aria-hidden="true" />
          <span>{state.guests.length > 1 ? siteConfig.rsvp.chip.many.replace('$n', String(state.guests.length)) : siteConfig.rsvp.chip.one}</span>
        </button>
      </header>

      {status === 'loading' && (
        <ul className="grid" aria-busy="true" aria-label="Carregando presentes">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="skeleton" />
          ))}
        </ul>
      )}

      {status === 'error' && (
        <div className="empty">
          <h2>Não consegui carregar a lista</h2>
          <p>Verifique sua conexão e tente novamente.</p>
          <button type="button" className="btn btn-primary" onClick={() => void refetch()}>
            Tentar de novo
          </button>
        </div>
      )}

      {status === 'ready' && sorted.length === 0 && <EmptyState />}

      {status === 'ready' && sorted.length > 0 && (
        <>
          <div className="toolbar">
            <div className="search">
              <FaMagnifyingGlass className="search-icon" aria-hidden="true" />
              <input
                type="search"
                className="search-input"
                placeholder="Buscar presente"
                aria-label="Buscar presente pelo nome"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
                enterKeyHint="search"
              />
              {query && (
                <button type="button" className="search-clear" aria-label="Limpar busca" onClick={() => setQuery('')}>
                  <FaXmark aria-hidden="true" />
                </button>
              )}
            </div>
            <SortSelect value={mode} onChange={changeMode} />
          </div>
          <p role="status" className="search-count">
            {query.trim() ? (visible.length === 1 ? '1 presente encontrado' : `${visible.length} presentes encontrados`) : ''}
          </p>
          {visible.length === 0 ? (
            <div className="empty">
              <h2>Nenhum presente encontrado</h2>
              <p>Tente outra palavra.</p>
              <button type="button" className="btn btn-ghost" onClick={() => setQuery('')}>
                Limpar busca
              </button>
            </div>
          ) : (
            <ul className="grid" ref={grid}>
              {visible.map((item, i) => (
                <ItemCard key={item.id} item={item} index={i} reorder={reordering} onOpen={(it) => setView({ kind: 'detail', item: it })} onZoom={(it) => setView({ kind: 'media', item: it })} />
              ))}
            </ul>
          )}
        </>
      )}

      {view.kind === 'media' && (
        <MediaViewer
          slides={viewerSlides(view.item)}
          start={0}
          title={view.item.title}
          onClose={() => setView({ kind: 'none' })}
          onReserve={() => setView({ kind: 'detail', item: view.item })}
        />
      )}
      {view.kind === 'detail' && (
        <ItemModal item={view.item} onClose={() => setView({ kind: 'none' })} onReserve={(it) => setView({ kind: 'form', item: it })} />
      )}
      {view.kind === 'form' && (
        <ReserveForm
          item={view.item}
          onCancel={() => setView({ kind: 'detail', item: view.item })}
          onDone={(giver) => setView({ kind: 'thanks', giver })}
          onSubmitting={(v) => (submitting.current = v)}
          onConflict={() => {
            setView({ kind: 'none' })
            setNotice(TAKEN)
            markTaken(view.item.id) // some da lista na hora e confere com o banco
          }}
        />
      )}
      {/* aviso gentil: flutua sobre a lista (visível mesmo rolada) e some sozinho */}
      <div className="toast-region" role="status" aria-live="polite">
        {notice && (
          <div className="toast" key={notice} style={{ ['--toast-ms' as string]: `${NOTICE_MS}ms` }}>
            <FaGift aria-hidden="true" />
            <p>{notice}</p>
            <button type="button" className="toast-ok" onClick={() => setNotice(null)}>
              Entendi
            </button>
          </div>
        )}
      </div>
      {sheet && <MyPresenceSheet onClose={() => setSheet(false)} />}
      {view.kind === 'thanks' && <ThanksModal giverName={view.giver} onClose={() => setView({ kind: 'none' })} />}
    </main>
  )
}
