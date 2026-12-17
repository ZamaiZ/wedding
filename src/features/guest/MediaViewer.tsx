import { useEffect, useState } from 'react'
import { FaChevronLeft, FaChevronRight, FaXmark } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'

export type Slide = { kind: 'image' | 'video'; src: string }

type Props = { slides: Slide[]; start: number; title: string; onClose: () => void; onReserve: () => void; onIndexChange?: (i: number) => void }

/** Visualizador em tela cheia das mídias do presente: sem scroll, setas/teclas ← → para navegar. */
export function MediaViewer({ slides, start, title, onClose, onReserve, onIndexChange }: Props) {
  const [index, setIndex] = useState(Math.min(start, slides.length - 1))
  const many = slides.length > 1
  const slide = slides[index]

  const go = (delta: number) =>
    setIndex((i) => {
      const next = (i + delta + slides.length) % slides.length
      onIndexChange?.(next)
      return next
    })

  useEffect(() => {
    if (!many) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [many, slides.length])

  if (!slide) return null
  return (
    <Modal onClose={onClose} labelledBy="viewer-title" className="media-viewer">
      <h2 id="viewer-title" className="sr-only">
        {title}
      </h2>
      <button type="button" className="modal-close" aria-label="Fechar" data-autofocus onClick={onClose}>
        <FaXmark aria-hidden="true" />
      </button>
      <div className="viewer-stage" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {slide.kind === 'video' ? (
          <video key={slide.src} src={slide.src} controls autoPlay playsInline />
        ) : (
          <img key={slide.src} src={slide.src} alt={`${title} — foto ${index + 1}`} draggable={false} />
        )}
      </div>
      <button type="button" className="btn btn-primary viewer-cta" onClick={onReserve}>
        Presentear
      </button>
      {many && (
        <>
          <button type="button" className="viewer-nav viewer-prev" aria-label="Anterior" onClick={() => go(-1)}>
            <FaChevronLeft aria-hidden="true" />
          </button>
          <button type="button" className="viewer-nav viewer-next" aria-label="Próxima" onClick={() => go(1)}>
            <FaChevronRight aria-hidden="true" />
          </button>
          <p className="viewer-count" aria-live="polite">
            {index + 1} / {slides.length}
          </p>
        </>
      )}
    </Modal>
  )
}
