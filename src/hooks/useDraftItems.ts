import { useCallback, useEffect, useRef, useState } from 'react'
import { ImageError, isHttpUrl, rehostImageUrl, removeStoredImage, uploadImageFile } from '../lib/imageUpload'

export const MAX_DRAFTS = 30
export const MAX_IMAGES = 8
const KEY = 'admin-new-items'

export type DraftImage = { id: string; url: string | null; preview: string; status: 'uploading' | 'ok' | 'error'; error?: string }
export type ItemDraft = {
  id: string
  title: string
  description: string
  sourceUrl: string
  priceCents: number | null
  /** Confirma que o item pode ser publicado sem preço. */
  noPrice: boolean
  images: DraftImage[]
  open: boolean
}
export type DraftState = 'uploading' | 'ready' | 'draft'

const uid = () => crypto.randomUUID()
export const emptyDraft = (): ItemDraft => ({ id: uid(), title: '', description: '', sourceUrl: '', priceCents: null, noPrice: false, images: [], open: true })

export const hasContent = (d: ItemDraft) => !!(d.title.trim() || d.description.trim() || d.sourceUrl.trim() || d.priceCents != null || d.images.length)

/** O que ainda falta para o item poder ser publicado (lista vazia = pronto). */
export function missingOf(d: ItemDraft): string[] {
  const out: string[] = []
  if (!d.images.some((i) => i.status === 'ok')) out.push('imagem')
  if (!d.title.trim()) out.push('título')
  if (d.priceCents == null && !d.noPrice) out.push('preço')
  if (d.sourceUrl.trim() && !isHttpUrl(d.sourceUrl.trim())) out.push('link válido')
  return out
}
export const stateOf = (d: ItemDraft): DraftState =>
  d.images.some((i) => i.status === 'uploading') ? 'uploading' : missingOf(d).length === 0 ? 'ready' : 'draft'

type Saved = { v: 1; savedAt: number; drafts: ItemDraft[] }

function load(): { drafts: ItemDraft[]; savedAt: number | null } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null
    if (saved?.v === 1 && Array.isArray(saved.drafts) && saved.drafts.length > 0) {
      return { drafts: saved.drafts.map((d) => ({ ...emptyDraft(), ...d, images: (d.images ?? []).filter((i) => i.status === 'ok' && i.url) })), savedAt: saved.savedAt }
    }
  } catch {
    /* rascunho corrompido: começa do zero */
  }
  return { drafts: [emptyDraft()], savedAt: null }
}

/** Lista de rascunhos de itens: autosave no navegador, upload de imagens (arquivo ou link) e limpeza do Storage. */
export function useDraftItems() {
  const initial = useRef(load())
  const [drafts, setDrafts] = useState<ItemDraft[]>(initial.current.drafts)
  const [savedAt, setSavedAt] = useState<number | null>(initial.current.savedAt)
  const [restored, setRestored] = useState(initial.current.savedAt != null)
  const draftsRef = useRef(drafts)
  draftsRef.current = drafts

  // autosave com debounce: guarda só imagens já enviadas (URL pública)
  useEffect(() => {
    const t = setTimeout(() => {
      const meaningful = drafts.filter(hasContent)
      if (meaningful.length === 0) {
        localStorage.removeItem(KEY)
        setSavedAt(null)
        return
      }
      const now = Date.now()
      const clean = meaningful.map((d) => ({ ...d, images: d.images.filter((i) => i.status === 'ok' && i.url) }))
      try {
        localStorage.setItem(KEY, JSON.stringify({ v: 1, savedAt: now, drafts: clean } satisfies Saved))
        setSavedAt(now)
      } catch {
        /* armazenamento cheio ou bloqueado: segue sem salvar */
      }
    }, 500)
    return () => clearTimeout(t)
  }, [drafts])

  // avisa antes de sair com itens ainda não publicados
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (draftsRef.current.some(hasContent)) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])

  const patch = useCallback((id: string, p: Partial<ItemDraft>) => setDrafts((all) => all.map((d) => (d.id === id ? { ...d, ...p } : d))), [])
  const patchImage = useCallback(
    (id: string, imgId: string, p: Partial<DraftImage>) =>
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: d.images.map((i) => (i.id === imgId ? { ...i, ...p } : i)) } : d))),
    [],
  )

  const addImage = useCallback(
    (id: string, preview: string, job: () => Promise<string>) => {
      const current = draftsRef.current.find((d) => d.id === id)
      if (!current || current.images.length >= MAX_IMAGES) return
      const imgId = uid()
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: [...d.images, { id: imgId, url: null, preview, status: 'uploading' }] } : d)))
      job().then(
        (url) => {
          if (preview.startsWith('blob:')) URL.revokeObjectURL(preview)
          // o cartão ou a imagem podem ter sido removidos enquanto subia: então apaga o arquivo recém-enviado
          const still = draftsRef.current.find((d) => d.id === id)?.images.some((i) => i.id === imgId)
          if (!still) return void removeStoredImage(url)
          patchImage(id, imgId, { url, preview: url, status: 'ok', error: undefined })
        },
        (e: unknown) => patchImage(id, imgId, { status: 'error', error: e instanceof ImageError ? e.message : 'Não foi possível enviar a imagem.' }),
      )
    },
    [patchImage],
  )

  const addFiles = useCallback(
    (id: string, files: File[]) => files.forEach((f) => addImage(id, URL.createObjectURL(f), () => uploadImageFile(f))),
    [addImage],
  )
  /** Link de imagem: o servidor baixa e hospeda. Devolve false se o texto não for um link http(s). */
  const addUrl = useCallback(
    (id: string, url: string): boolean => {
      const u = url.trim()
      if (!isHttpUrl(u)) return false
      addImage(id, u, () => rehostImageUrl(u))
      return true
    },
    [addImage],
  )

  const removeImage = useCallback(
    (id: string, imgId: string) => {
      const img = draftsRef.current.find((d) => d.id === id)?.images.find((i) => i.id === imgId)
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: d.images.filter((i) => i.id !== imgId) } : d)))
      // não apaga do Storage se outro cartão (cópia) ainda usa a mesma imagem
      const shared = draftsRef.current.some((d) => d.images.some((i) => i.url === img?.url && !(d.id === id && i.id === imgId)))
      if (img?.url && !shared) void removeStoredImage(img.url)
    },
    [],
  )
  const makeMain = useCallback(
    (id: string, imgId: string) =>
      setDrafts((all) => all.map((d) => (d.id === id ? { ...d, images: [...d.images.filter((i) => i.id === imgId), ...d.images.filter((i) => i.id !== imgId)] } : d))),
    [],
  )

  const addCard = useCallback(() => setDrafts((all) => (all.length >= MAX_DRAFTS ? all : [...all.map((d) => ({ ...d, open: false })), emptyDraft()])), [])
  const duplicate = useCallback(
    (id: string) =>
      setDrafts((all) => {
        const i = all.findIndex((d) => d.id === id)
        if (i < 0 || all.length >= MAX_DRAFTS) return all
        // a cópia usa as mesmas URLs: ao remover uma imagem de um cartão, as do outro seguem válidas (só apagamos do Storage no descarte total)
        const copy: ItemDraft = { ...all[i], id: uid(), title: all[i].title ? `${all[i].title} (cópia)` : '', images: all[i].images.filter((x) => x.status === 'ok').map((x) => ({ ...x, id: uid() })), open: true }
        return [...all.slice(0, i + 1), copy, ...all.slice(i + 1)]
      }),
    [],
  )
  const removeCard = useCallback((id: string) => {
    const d = draftsRef.current.find((x) => x.id === id)
    setDrafts((all) => {
      const rest = all.filter((x) => x.id !== id)
      return rest.length ? rest : [emptyDraft()]
    })
    // não apaga do Storage se outro cartão (cópia) usa a mesma imagem
    const others = new Set(draftsRef.current.filter((x) => x.id !== id).flatMap((x) => x.images.map((i) => i.url)))
    d?.images.forEach((i) => i.url && !others.has(i.url) && void removeStoredImage(i.url))
  }, [])
  const setAllOpen = useCallback((open: boolean) => setDrafts((all) => all.map((d) => ({ ...d, open }))), [])

  const discardAll = useCallback(() => {
    draftsRef.current.forEach((d) => d.images.forEach((i) => i.url && void removeStoredImage(i.url)))
    localStorage.removeItem(KEY)
    setSavedAt(null)
    setRestored(false)
    setDrafts([emptyDraft()])
  }, [])

  /** Depois de publicar: tira os itens publicados da lista, sem apagar as imagens (agora fazem parte dos itens). */
  const removePublished = useCallback((ids: string[]) => {
    setDrafts((all) => {
      const rest = all.filter((d) => !ids.includes(d.id))
      return rest.length ? rest : [emptyDraft()]
    })
  }, [])

  return { drafts, savedAt, restored, dismissRestored: () => setRestored(false), patch, addFiles, addUrl, removeImage, makeMain, addCard, duplicate, removeCard, setAllOpen, discardAll, removePublished }
}
