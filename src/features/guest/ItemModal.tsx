import { useState } from 'react'
import { FaArrowUpRightFromSquare, FaMagnifyingGlassPlus, FaXmark } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { MediaViewer, type Slide } from './MediaViewer'
import type { PublicItem } from '../../types'

const DIRECT_VIDEO = /\.(mp4|webm|ogg)(\?|$)/i

export function ItemModal({ item, onClose, onReserve }: { item: PublicItem; onClose: () => void; onReserve: (item: PublicItem) => void }) {
  const [current, setCurrent] = useState(0)
  const [viewing, setViewing] = useState(false)
  const image = item.images[current]
  const slides: Slide[] = item.images.map((src) => ({ kind: 'image', src }))
  if (item.video_url && DIRECT_VIDEO.test(item.video_url)) slides.push({ kind: 'video', src: item.video_url })
  return (
    <Modal onClose={onClose} labelledBy="item-title" className="item-modal">
      <button type="button" className="modal-close" aria-label="Fechar" onClick={onClose}>
        <FaXmark aria-hidden="true" />
      </button>
      {image && (
        <button type="button" className="item-hero-btn" aria-label="Ampliar foto" onClick={() => setViewing(true)}>
          <img className="item-hero" src={image} alt={item.title} />
          <span className="hero-zoom" aria-hidden="true">
            <FaMagnifyingGlassPlus />
          </span>
        </button>
      )}
      {item.images.length > 1 && (
        <div className="thumbs">
          {item.images.map((src, i) => (
            <button key={src} type="button" className={i === current ? 'is-active' : ''} aria-label={`Foto ${i + 1}`} onClick={() => setCurrent(i)}>
              <img src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {item.video_url && DIRECT_VIDEO.test(item.video_url) && <video className="item-video" src={item.video_url} controls preload="none" playsInline />}
      <h2 id="item-title">{item.title}</h2>
      {item.description && <p className="item-desc">{item.description}</p>}
      <button type="button" className="btn btn-primary" data-autofocus onClick={() => onReserve(item)}>
        Presentear
      </button>
      {item.source_url && /^https?:\/\//i.test(item.source_url) && (
        <a className="item-ref" href={item.source_url} target="_blank" rel="noopener noreferrer nofollow">
          Ver na loja <FaArrowUpRightFromSquare aria-hidden="true" />
        </a>
      )}
      {viewing && (
        <MediaViewer
          slides={slides}
          start={current}
          title={item.title}
          onClose={() => setViewing(false)}
          onReserve={() => onReserve(item)}
          onIndexChange={(i) => i < item.images.length && setCurrent(i)}
        />
      )}
    </Modal>
  )
}
