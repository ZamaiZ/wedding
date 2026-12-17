import { useState } from 'react'
import { FaAnglesDown, FaAnglesUp, FaCircleCheck, FaPlus, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { Modal } from '../../components/Modal'
import { MAX_DRAFTS, stateOf, useDraftItems } from '../../hooks/useDraftItems'
import { supabase } from '../../lib/supabase'
import { ItemDraftCard } from './ItemDraftCard'
import { EmptyState, PageHeader } from './ui'
import './admin.css'

const time = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Cadastro de vários itens de uma vez: imagem (colar, arrastar ou link), título, descrição, link e preço. */
export function NewItemsPage() {
  const d = useDraftItems()
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [publishedCount, setPublishedCount] = useState(0)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const ready = d.drafts.filter((x) => stateOf(x) === 'ready')
  const uploading = d.drafts.filter((x) => stateOf(x) === 'uploading').length
  const incomplete = d.drafts.length - ready.length - uploading
  const allOpen = d.drafts.every((x) => x.open)

  async function publish() {
    if (ready.length === 0 || publishing) return
    setPublishing(true)
    setError(null)
    const rows = ready.map((x) => ({
      title: x.title.trim(),
      description: x.description.trim() || null,
      price_cents: x.priceCents,
      images: x.images.filter((i) => i.status === 'ok' && i.url).map((i) => i.url as string),
      source_url: x.sourceUrl.trim() || null,
    }))
    const { error: err } = await supabase.from('items').insert(rows)
    setPublishing(false)
    if (err) {
      setError(`Não foi possível publicar. Confira os dados e tente de novo. [${err.code ?? 'erro'}${err.message ? ` · ${err.message}` : ''}]`)
      return
    }
    d.removePublished(ready.map((x) => x.id))
    setPublishedCount((n) => n + rows.length)
  }

  const pristine = d.drafts.length === 1 && !d.drafts[0].title && d.drafts[0].images.length === 0 && !d.drafts[0].description && d.drafts[0].priceCents == null && !d.drafts[0].sourceUrl

  return (
    <>
      <PageHeader
        title="Novo item"
        subtitle="Adicione vários presentes de uma vez. O rascunho é salvo automaticamente neste navegador."
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => d.setAllOpen(!allOpen)} disabled={d.drafts.length < 2}>
              {allOpen ? <FaAnglesUp aria-hidden="true" /> : <FaAnglesDown aria-hidden="true" />} {allOpen ? 'Recolher tudo' : 'Expandir tudo'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={d.addCard} disabled={d.drafts.length >= MAX_DRAFTS}>
              <FaPlus aria-hidden="true" /> Adicionar item
            </button>
          </>
        }
      />

      {publishedCount > 0 && (
        <div className="panel pad success-banner" role="status">
          <FaCircleCheck aria-hidden="true" />
          <span>
            <b>
              {publishedCount} {publishedCount === 1 ? 'item publicado' : 'itens publicados'}
            </b>{' '}
            e já aparecem na lista dos convidados.
          </span>
          <Link className="btn btn-ghost btn-sm" to="/admin/itens">
            Ver itens
          </Link>
        </div>
      )}

      {d.restored && !pristine && (
        <div className="panel pad restore-banner" role="status">
          <FaRotateLeft aria-hidden="true" />
          <span>
            Rascunho recuperado ({d.drafts.length} {d.drafts.length === 1 ? 'item' : 'itens'}).
          </span>
          <span className="spacer" />
          <button type="button" className="btn btn-ghost btn-sm" onClick={d.dismissRestored}>
            Continuar
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDiscard(true)}>
            Descartar
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      {pristine && publishedCount > 0 ? (
        <div className="panel">
          <EmptyState Icon={FaCircleCheck} title="Tudo publicado" action={<button type="button" className="btn btn-primary" onClick={() => setPublishedCount(0)}>Adicionar mais itens</button>}>
            Quer cadastrar outros presentes? Comece um novo lote.
          </EmptyState>
        </div>
      ) : (
        <div className="drafts">
          {d.drafts.map((x, i) => (
            <ItemDraftCard
              key={x.id}
              draft={x}
              index={i}
              canRemove={d.drafts.length > 1 || !pristine}
              onPatch={(p) => d.patch(x.id, p)}
              onFiles={(f) => d.addFiles(x.id, f)}
              onUrl={(u) => d.addUrl(x.id, u)}
              onRemoveImage={(imgId) => d.removeImage(x.id, imgId)}
              onMain={(imgId) => d.makeMain(x.id, imgId)}
              onDuplicate={() => d.duplicate(x.id)}
              onRemove={() => d.removeCard(x.id)}
            />
          ))}
          <button type="button" className="add-card" onClick={d.addCard} disabled={d.drafts.length >= MAX_DRAFTS}>
            <FaPlus aria-hidden="true" /> Adicionar outro item
          </button>
          {!pristine && (
            <button type="button" className="discard-link" onClick={() => setConfirmDiscard(true)} disabled={publishing}>
              <FaTrash aria-hidden="true" /> Descartar rascunho
            </button>
          )}
        </div>
      )}

      {!(pristine && publishedCount > 0) && (
        <div className="sticky-actions publish-bar">
          <div className="publish-info" aria-live="polite">
            <b>{ready.length}</b> {ready.length === 1 ? 'pronto' : 'prontos'}
            {incomplete > 0 && <> · {incomplete} {incomplete === 1 ? 'incompleto' : 'incompletos'}</>}
            {uploading > 0 && <> · {uploading} enviando</>}
            {d.savedAt && <small>Rascunho salvo às {time(d.savedAt)}</small>}
          </div>
          <button type="button" className="btn btn-primary" disabled={publishing || ready.length === 0 || uploading > 0} onClick={() => void publish()}>
            {publishing ? 'Publicando…' : `Publicar ${ready.length > 0 ? `(${ready.length})` : ''}`.trim()}
          </button>
        </div>
      )}

      {confirmDiscard && <DiscardModal onCancel={() => setConfirmDiscard(false)} onConfirm={() => { d.discardAll(); setConfirmDiscard(false) }} />}
    </>
  )
}


function DiscardModal({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal onClose={onCancel} labelledBy="discard-title" className="admin-app admin-modal">
      <h2 id="discard-title">Descartar o rascunho?</h2>
      <p>Todos os itens em preparo e as imagens já enviadas serão apagados. Isso não pode ser desfeito.</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="btn btn-danger" data-autofocus onClick={onConfirm}>
          Descartar
        </button>
      </div>
    </Modal>
  )
}
