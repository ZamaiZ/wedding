import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { FaChevronDown, FaClone, FaImage, FaTrash } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import { isHttpUrl } from '../../lib/imageUpload'
import { missingOf, stateOf, type ItemDraft } from '../../hooks/useDraftItems'
import { ImageField } from './ImageField'
import { PriceInput } from './PriceInput'

type Props = {
  draft: ItemDraft
  index: number
  canRemove: boolean
  onPatch: (p: Partial<ItemDraft>) => void
  onFiles: (files: File[]) => void
  onUrl: (url: string) => boolean
  onRemoveImage: (imgId: string) => void
  onMain: (imgId: string) => void
  onDuplicate: () => void
  onRemove: () => void
}

const STATE = {
  uploading: ['Enviando imagem…', 'badge-warn'],
  ready: ['Pronto', 'badge-ok'],
  draft: ['Rascunho', ''],
} as const

/** Cartão de um item em preparo: cabeçalho recolhível (miniatura, título, preço, estado) e o formulário completo. */
export function ItemDraftCard({ draft, index, canRemove, onPatch, onFiles, onUrl, onRemoveImage, onMain, onDuplicate, onRemove }: Props) {
  const reduced = useReducedMotion() ?? false
  const state = stateOf(draft)
  const missing = missingOf(draft)
  const [label, cls] = STATE[state]
  const cover = draft.images.find((i) => i.status !== 'error')
  const panelId = `draft-${draft.id}`
  const refInvalid = draft.sourceUrl.trim() !== '' && !isHttpUrl(draft.sourceUrl.trim())

  // imagem colada de qualquer ponto do cartão (menos texto, que segue normal nos campos)
  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith('image/'))
    if (!files.length) return
    e.preventDefault()
    onFiles(files)
  }

  return (
    <article className={`draft ${draft.open ? 'is-open' : ''} state-${state}`} onPaste={onPaste}>
      <header className="draft-head">
        <button type="button" className="draft-toggle" aria-expanded={draft.open} aria-controls={panelId} onClick={() => onPatch({ open: !draft.open })}>
          <span className="draft-thumb" aria-hidden="true">
            {cover ? <img src={cover.preview} alt="" referrerPolicy="no-referrer" /> : <FaImage />}
          </span>
          <span className="draft-summary">
            <b>{draft.title.trim() || `Item ${index + 1}`}</b>
            <small>
              {draft.priceCents != null ? formatBRL(draft.priceCents) : draft.noPrice ? 'Sem preço' : 'Preço não informado'}
              {state === 'draft' && missing.length > 0 && ` · falta: ${missing.join(', ')}`}
            </small>
          </span>
          <span className={`badge ${cls}`}>{label}</span>
          <FaChevronDown className="draft-chevron" aria-hidden="true" />
        </button>
        <div className="draft-tools">
          <button type="button" className="icon-btn" aria-label={`Duplicar item ${index + 1}`} title="Duplicar" onClick={onDuplicate}>
            <FaClone aria-hidden="true" />
          </button>
          <button type="button" className="icon-btn is-danger" aria-label={`Remover item ${index + 1}`} title="Remover" disabled={!canRemove} onClick={onRemove}>
            <FaTrash aria-hidden="true" />
          </button>
        </div>
      </header>

      <AnimatePresence initial={false}>
        {draft.open && (
          <motion.div
            id={panelId}
            key="body"
            className="draft-body-wrap"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="draft-body">
              <ImageField images={draft.images} onFiles={onFiles} onUrl={onUrl} onRemove={onRemoveImage} onMain={onMain} />

              <label className="form-field">
                <span>Título</span>
                <input type="text" maxLength={200} value={draft.title} onChange={(e) => onPatch({ title: e.target.value })} placeholder="ex.: Jogo de panelas antiaderente" />
              </label>
              <label className="form-field">
                <span>Descrição</span>
                <textarea maxLength={2000} value={draft.description} onChange={(e) => onPatch({ description: e.target.value })} placeholder="Opcional: cor, tamanho, voltagem…" />
                <small className="field-hint counter">{draft.description.length}/2000</small>
              </label>
              <div className="form-row">
                <label className="form-field">
                  <span>Preço</span>
                  <PriceInput value={draft.priceCents} onChange={(c) => onPatch({ priceCents: c, noPrice: c != null ? false : draft.noPrice })} />
                </label>
                <label className="form-field">
                  <span>Link de referência (opcional)</span>
                  <input type="url" inputMode="url" maxLength={2000} value={draft.sourceUrl} onChange={(e) => onPatch({ sourceUrl: e.target.value })} placeholder="https://loja.com/produto" aria-invalid={refInvalid} />
                  {refInvalid && (
                    <small role="alert" className="field-error">
                      Informe um link completo, com http:// ou https://
                    </small>
                  )}
                </label>
              </div>
              {draft.priceCents == null && (
                <label className="checkline">
                  <input type="checkbox" checked={draft.noPrice} onChange={(e) => onPatch({ noPrice: e.target.checked })} />
                  Publicar sem preço
                </label>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  )
}
