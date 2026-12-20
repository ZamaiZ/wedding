import { useState } from 'react'
import { FaGift } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import { isHttpUrl } from '../../lib/imageUpload'
import { FullscreenDialog } from './FullscreenDialog'
import type { Item } from './GiftCard'
import { PriceInput } from './PriceInput'

export type ItemPatch = { title: string; description: string | null; price_cents: number | null; source_url: string | null }
type Props = { item: Item | null; onClose: () => void; onSave: (patch: ItemPatch) => Promise<string | null> }

/** Edição de um presente: formulário à esquerda e, no desktop, a prévia do cartão como o painel mostra. */
export function EditItemDialog({ item, onClose, onSave }: Props) {
  // `item` some ao fechar, mas a animação de saída ainda precisa do conteúdo: guarda o último
  const [last, setLast] = useState(item)
  if (item && item !== last) setLast(item)
  const shown = item ?? last
  return (
    <FullscreenDialog open={!!item} onClose={onClose} title="Editar item" subtitle={shown?.title} variant="panel">
      {shown && <Form key={shown.id} item={shown} onClose={onClose} onSave={onSave} />}
    </FullscreenDialog>
  )
}

function Form({ item, onClose, onSave }: { item: Item; onClose: () => void; onSave: Props['onSave'] }) {
  const [title, setTitle] = useState(item.title)
  const [description, setDescription] = useState(item.description ?? '')
  const [price, setPrice] = useState<number | null>(item.price_cents)
  const [link, setLink] = useState(item.source_url ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const cover = item.images[0]
  const badLink = link.trim() !== '' && !isHttpUrl(link.trim())

  async function submit() {
    if (!title.trim() || badLink || saving) return
    setSaving(true)
    const err = await onSave({ title: title.trim(), description: description.trim() || null, price_cents: price, source_url: link.trim() || null })
    setSaving(false)
    if (err) setError(err)
  }

  return (
    <form className="edit-grid" onSubmit={(e) => { e.preventDefault(); void submit() }} noValidate>
      <div className="form-grid">
        {error && <p role="alert" className="form-alert">{error}</p>}
        <label className="form-field">
          <span>Título</span>
          <input type="text" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} data-autofocus />
        </label>
        <label className="form-field">
          <span>Descrição</span>
          <textarea maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
          <small className="field-hint counter">{description.length}/2000</small>
        </label>
        <div className="form-row">
          <label className="form-field">
            <span>Preço</span>
            <PriceInput value={price} onChange={setPrice} />
          </label>
          <label className="form-field">
            <span>Link de referência (opcional)</span>
            <input type="url" inputMode="url" maxLength={2000} placeholder="https://loja.com/produto" value={link} onChange={(e) => setLink(e.target.value)} aria-invalid={badLink} />
            {badLink && <small role="alert" className="field-error">Informe um link completo, com http:// ou https://</small>}
          </label>
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={!title.trim() || badLink || saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </div>
      <aside className="edit-preview" aria-label="Prévia">
        <span className="edit-preview-label">Prévia</span>
        <div className="gift is-static">
          <div className="gift-media">{cover ? <img src={cover} alt="" referrerPolicy="no-referrer" /> : <span className="gift-ph" aria-hidden="true"><FaGift /></span>}</div>
          <div className="gift-body">
            <h3 className="gift-title"><span>{title.trim() || 'Sem título'}</span></h3>
            {description.trim() && <p className="gift-desc">{description}</p>}
            <div className="gift-foot"><strong className="gift-price">{price != null ? formatBRL(price) : <span className="gift-noprice">Sem preço</span>}</strong></div>
          </div>
        </div>
      </aside>
    </form>
  )
}
