import { useState } from 'react'
import { FaImage, FaTriangleExclamation, FaXmark } from 'react-icons/fa6'
import { supabase } from '../../lib/supabase'
import { parsePriceToCents } from '../../lib/price'
import type { ExtractedItem } from '../../types'

export type Draft = {
  key: string
  sourceUrl: string
  status: ExtractedItem['status']
  error?: string
  include: boolean
  title: string
  description: string
  priceText: string
  images: string[]
  videoUrl: string | null
  confirmNoPrice: boolean
}

const MAX_BYTES = 5 * 1024 * 1024
const EXT: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
const STATUS_LABEL = { ok: ['Pronto', 'badge-ok'], partial: ['Revisar', 'badge-warn'], failed: ['Falhou', 'badge-bad'] } as const

export const centsToText = (c: number | null) => (c == null ? '' : (c / 100).toFixed(2).replace('.', ','))

export function ReviewCard({ draft, onChange }: { draft: Draft; onChange: (patch: Partial<Draft>) => void }) {
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [label, cls] = STATUS_LABEL[draft.status]
  const hasPrice = parsePriceToCents(draft.priceText) != null
  const canInclude = draft.title.trim().length > 0

  async function upload(file: File | undefined) {
    if (!file) return
    setUploadError(null)
    if (!EXT[file.type] || file.size > MAX_BYTES) {
      setUploadError('Apenas imagens (JPG, PNG ou WebP) de até 5 MB.')
      return
    }
    setUploading(true)
    const path = `items/${crypto.randomUUID()}.${EXT[file.type]}`
    const { error } = await supabase.storage.from('item-images').upload(path, file, { contentType: file.type, upsert: false })
    setUploading(false)
    if (error) return setUploadError('Não foi possível enviar a foto.')
    const url = supabase.storage.from('item-images').getPublicUrl(path).data.publicUrl
    onChange({ images: [...draft.images, url] })
  }

  const setMain = (i: number) => onChange({ images: [draft.images[i], ...draft.images.filter((_, j) => j !== i)] })
  const remove = (i: number) => onChange({ images: draft.images.filter((_, j) => j !== i) })

  return (
    <article className={`review-card ${draft.status === 'failed' ? 'is-failed' : ''}`}>
      <div className="admin-actions">
        <span className={`badge ${cls}`}>{label}</span>
        <small className="admin-note">{draft.sourceUrl}</small>
      </div>
      {draft.status !== 'ok' && (
        <p className="form-alert">
          <FaTriangleExclamation aria-hidden="true" /> {draft.error ?? 'Confira os dados: alguns campos não vieram da loja.'}
          {draft.status === 'partial' && ' Confira os dados antes de publicar.'}
        </p>
      )}

      <label className="form-field">
        <span>Título</span>
        <input type="text" maxLength={200} value={draft.title} onChange={(e) => onChange({ title: e.target.value })} />
      </label>
      <label className="form-field">
        <span>Descrição</span>
        <textarea maxLength={2000} value={draft.description} onChange={(e) => onChange({ description: e.target.value })} />
      </label>
      <label className="form-field">
        <span>Preço (R$)</span>
        <input type="text" inputMode="decimal" placeholder="ex.: 1.299,90" value={draft.priceText} onChange={(e) => onChange({ priceText: e.target.value })} />
      </label>

      <div className="review-images">
        {draft.images.map((src, i) => (
          <figure key={src} className={i === 0 ? 'is-main' : ''}>
            <img src={src} alt="" />
            <button type="button" aria-label={`Remover foto ${i + 1}`} onClick={() => remove(i)}>
              <FaXmark aria-hidden="true" />
            </button>
            {i > 0 && (
              <button type="button" className="main-btn" aria-label={`Usar foto ${i + 1} como principal`} onClick={() => setMain(i)}>
                1ª
              </button>
            )}
          </figure>
        ))}
        <label className="btn btn-ghost btn-sm upload-btn">
          <FaImage aria-hidden="true" /> {uploading ? 'Enviando…' : 'Enviar foto'}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="visually-hidden" aria-label="Enviar foto" onChange={(e) => void upload(e.target.files?.[0])} />
        </label>
      </div>
      {uploadError && <p role="alert" className="field-error">{uploadError}</p>}

      <label className="checkline">
        <input type="checkbox" aria-label="Publicar este item" checked={draft.include && canInclude} disabled={!canInclude} onChange={(e) => onChange({ include: e.target.checked })} />
        <span>Publicar este item</span>
      </label>
      {draft.include && canInclude && !hasPrice && (
        <label className="checkline">
          <input type="checkbox" aria-label="Publicar mesmo sem preço" checked={draft.confirmNoPrice} onChange={(e) => onChange({ confirmNoPrice: e.target.checked })} />
          <span>Publicar mesmo sem preço (aparece por último nas ordenações por preço)</span>
        </label>
      )}
    </article>
  )
}
