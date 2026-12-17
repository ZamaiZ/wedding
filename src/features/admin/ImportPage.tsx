import { useState } from 'react'
import { FaCheck, FaCircleCheck } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { extractLinks, MAX_URLS, parseUrlLines } from '../../lib/extractClient'
import { parsePriceToCents } from '../../lib/price'
import { supabase } from '../../lib/supabase'
import type { ExtractedItem } from '../../types'
import { centsToText, ReviewCard, type Draft } from './ReviewCard'
import { EmptyState, PageHeader } from './ui'
import './admin.css'

type Phase = 'input' | 'reading' | 'review' | 'done'

const toDraft = (e: ExtractedItem, i: number): Draft => ({
  key: `${i}-${e.sourceUrl}`,
  sourceUrl: e.sourceUrl,
  status: e.status,
  error: e.error,
  include: e.status !== 'failed' && !!e.title,
  title: e.title ?? '',
  description: e.description ?? '',
  priceText: centsToText(e.priceCents),
  images: e.images,
  videoUrl: e.videoUrl,
  confirmNoPrice: false,
})

export function ImportPage() {
  const [text, setText] = useState('')
  const [phase, setPhase] = useState<Phase>('input')
  const [progress, setProgress] = useState<[number, number]>([0, 0])
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [published, setPublished] = useState(0)

  const { urls, invalid } = parseUrlLines(text)
  const tooMany = urls.length > MAX_URLS

  async function read() {
    setError(null)
    setPhase('reading')
    setProgress([0, urls.length])
    const { data } = await supabase.auth.getSession()
    const results = await extractLinks(urls, data.session?.access_token ?? '', (done, total) => setProgress([done, total]))
    setDrafts(results.map(toDraft))
    setPhase('review')
  }

  const selected = drafts.filter((d) => d.include && d.title.trim())
  const missingPriceUnconfirmed = selected.some((d) => parsePriceToCents(d.priceText) == null && !d.confirmNoPrice)

  async function publish() {
    setPublishing(true)
    setError(null)
    const rows = selected.map((d) => ({
      title: d.title.trim(),
      description: d.description.trim() || null,
      price_cents: parsePriceToCents(d.priceText),
      images: d.images,
      video_url: d.videoUrl,
      source_url: d.sourceUrl,
    }))
    const { error: err } = await supabase.from('items').insert(rows)
    setPublishing(false)
    if (err) return setError('Não foi possível publicar. Confira os dados e tente novamente.')
    setPublished(rows.length)
    setPhase('done')
  }

  const reset = () => {
    setText('')
    setDrafts([])
    setPhase('input')
  }

  const stepNo = phase === 'input' || phase === 'reading' ? 1 : phase === 'review' ? 2 : 3
  const pct = progress[1] > 0 ? Math.round((progress[0] / progress[1]) * 100) : 0

  return (
    <>
      <PageHeader title="Importar links" subtitle="Cole os links das lojas, revise e publique na lista." />
      <ol className="steps" aria-label="Etapas">
        {['Colar links', 'Revisar', 'Publicado'].map((label, i) => (
          <li key={label} className={stepNo === i + 1 ? 'is-current' : stepNo > i + 1 ? 'is-done' : ''} aria-current={stepNo === i + 1 ? 'step' : undefined}>
            <span className="step-dot">{stepNo > i + 1 ? <FaCheck aria-hidden="true" /> : i + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      {(phase === 'input' || phase === 'reading') && (
        <div className="panel pad">
          <label className="form-field">
            <span>Links dos produtos (um por linha)</span>
            <textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="https://www.mercadolivre.com.br/…&#10;https://www.amazon.com.br/…" disabled={phase === 'reading'} />
          </label>
          <p className="admin-note">
            {urls.length} link{urls.length === 1 ? '' : 's'} válido{urls.length === 1 ? '' : 's'}
            {invalid.length > 0 && ` · ${invalid.length} linha(s) ignorada(s) por não ser um link http(s)`}
          </p>
          {tooMany && (
            <p role="alert" className="form-alert">
              Máximo de {MAX_URLS} links por vez. Remova alguns e envie o restante depois.
            </p>
          )}
          {phase === 'reading' && (
            <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Lendo links">
              <span style={{ width: `${pct}%` }} />
            </div>
          )}
          <div className="admin-actions">
            <button type="button" className="btn btn-primary" disabled={urls.length === 0 || tooMany || phase === 'reading'} onClick={() => void read()}>
              {phase === 'reading' ? `Lendo… ${progress[0]} de ${progress[1]}` : 'Ler links'}
            </button>
          </div>
        </div>
      )}

      {phase === 'review' && (
        <>
          <p className="admin-note">Revise cada item. Só os marcados serão publicados.</p>
          <div className="review-grid">
            {drafts.map((d) => (
              <ReviewCard key={d.key} draft={d} onChange={(patch) => setDrafts((all) => all.map((x) => (x.key === d.key ? { ...x, ...patch } : x)))} />
            ))}
          </div>
          {error && (
            <p role="alert" className="form-alert">
              {error}
            </p>
          )}
          <div className="admin-actions sticky-actions">
            <button type="button" className="btn btn-primary" disabled={publishing || selected.length === 0 || missingPriceUnconfirmed} onClick={() => void publish()}>
              {publishing ? 'Publicando…' : `Publicar selecionados (${selected.length})`}
            </button>
            <button type="button" className="btn btn-ghost" onClick={reset}>
              Começar de novo
            </button>
          </div>
        </>
      )}

      {phase === 'done' && (
        <div className="panel" role="status">
          <EmptyState Icon={FaCircleCheck} title={`${published} ${published === 1 ? 'item publicado' : 'itens publicados'}`} action={<div className="admin-actions center"><Link className="btn btn-primary" to="/admin/itens">Ver itens</Link><button type="button" className="btn btn-ghost" onClick={reset}>Importar mais</button></div>}>
            Os presentes já aparecem na lista dos convidados.
          </EmptyState>
        </div>
      )}
    </>
  )
}
