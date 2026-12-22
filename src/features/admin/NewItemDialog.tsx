import { useState } from 'react'
import { FaAnglesDown, FaAnglesUp, FaPlus, FaRotateLeft, FaTrash } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { MAX_DRAFTS, stateOf, type useDraftItems } from '../../hooks/useDraftItems'
import { supabase } from '../../lib/supabase'
import { FullscreenDialog } from './FullscreenDialog'
import { ItemDraftCard } from './ItemDraftCard'

type Drafts = ReturnType<typeof useDraftItems>
type Props = { open: boolean; onClose: () => void; d: Drafts; onPublished: (count: number) => void }

const time = (ms: number) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

/** Cadastro de vários itens de uma vez, em tela cheia: imagem (colar, arrastar ou link), título, descrição, link e preço. */
export function NewItemDialog({ open, onClose, d, onPublished }: Props) {
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const ready = d.drafts.filter((x) => stateOf(x) === 'ready')
  const uploading = d.drafts.filter((x) => stateOf(x) === 'uploading').length
  const incomplete = d.drafts.length - ready.length - uploading
  const allOpen = d.drafts.every((x) => x.open)
  const first = d.drafts[0]
  const pristine = d.drafts.length === 1 && !first.title && first.images.length === 0 && !first.description && first.priceCents == null && !first.sourceUrl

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
    const left = d.drafts.length - ready.length
    d.removePublished(ready.map((x) => x.id))
    onPublished(rows.length)
    if (left === 0) onClose()
  }

  return (
    <>
      <FullscreenDialog
        open={open}
        onClose={onClose}
        title="Novo item"
        subtitle="Adicione vários presentes de uma vez. O rascunho é salvo sozinho neste navegador."
        tools={
          <>
            <button type="button" className="btn btn-ghost btn-sm" aria-label={allOpen ? 'Recolher tudo' : 'Expandir tudo'} title={allOpen ? 'Recolher tudo' : 'Expandir tudo'} onClick={() => d.setAllOpen(!allOpen)} disabled={d.drafts.length < 2}>
              {allOpen ? <FaAnglesUp aria-hidden="true" /> : <FaAnglesDown aria-hidden="true" />} <span className="fs-hide-sm">{allOpen ? 'Recolher tudo' : 'Expandir tudo'}</span>
            </button>
          </>
        }
        footer={
          <>
            <div className="publish-info" aria-live="polite">
              <b>{ready.length}</b> {ready.length === 1 ? 'pronto' : 'prontos'}
              {incomplete > 0 && <> · {incomplete} {incomplete === 1 ? 'incompleto' : 'incompletos'}</>}
              {uploading > 0 && <> · {uploading} enviando</>}
              {d.savedAt && <small>Rascunho salvo às {time(d.savedAt)}</small>}
            </div>
            {!pristine && (
              <button type="button" className="btn btn-ghost" aria-label="Descartar rascunho" onClick={() => setConfirmDiscard(true)} disabled={publishing}>
                <FaTrash aria-hidden="true" /> <span className="fs-hide-sm">Descartar</span>
              </button>
            )}
            <button type="button" className="btn btn-primary" disabled={publishing || ready.length === 0 || uploading > 0} onClick={() => void publish()}>
              {publishing ? 'Publicando…' : `Publicar ${ready.length > 0 ? `(${ready.length})` : ''}`.trim()}
            </button>
          </>
        }
      >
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
          </div>
        )}
        {error && (
          <p role="alert" className="form-alert">
            {error}
          </p>
        )}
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
        </div>
      </FullscreenDialog>

      {confirmDiscard && (
        <Modal onClose={() => setConfirmDiscard(false)} labelledBy="discard-title" className="admin-app admin-modal">
          <h2 id="discard-title">Descartar o rascunho?</h2>
          <p>Todos os itens em preparo e as imagens já enviadas serão apagados. Isso não pode ser desfeito.</p>
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDiscard(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              data-autofocus
              onClick={() => {
                d.discardAll()
                setConfirmDiscard(false)
              }}
            >
              Descartar
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
