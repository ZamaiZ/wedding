import { motion, useReducedMotion } from 'motion/react'
import { FaArrowUpRightFromSquare, FaGift, FaImages, FaPen, FaTrash } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'

export type Item = { id: string; title: string; description: string | null; price_cents: number | null; images: string[]; source_url: string | null; status: 'available' | 'reserved' }

type Props = { item: Item; giver?: string; index: number; onEdit: () => void; onDelete: () => void }

/** Cartão de presente: foto grande, selo de situação, preço em destaque e ações que aparecem ao passar o mouse. */
export function GiftCard({ item, giver, index, onEdit, onDelete }: Props) {
  const reduced = useReducedMotion() ?? false
  const reserved = item.status === 'reserved'
  const cover = item.images[0]
  return (
    <motion.article
      className={`gift ${reserved ? 'is-reserved' : ''}`}
      layout={reduced ? false : 'position'}
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : Math.min(index, 12) * 0.03 }}
    >
      <div className="gift-media">
        {cover ? <img src={cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span className="gift-ph" aria-hidden="true"><FaGift /></span>}
        <span className={`gift-badge ${reserved ? 'is-reserved' : 'is-free'}`}>{reserved ? 'Reservado' : 'Disponível'}</span>
        {item.images.length > 1 && (
          <span className="gift-count" title={`${item.images.length} fotos`}>
            <FaImages aria-hidden="true" /> {item.images.length}
          </span>
        )}
        <div className="gift-tools">
          {item.source_url && (
            <a className="gift-tool" href={item.source_url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Abrir link de referência de ${item.title}`} title="Abrir link de referência">
              <FaArrowUpRightFromSquare aria-hidden="true" />
            </a>
          )}
          <button type="button" className="gift-tool is-danger" aria-label={`Excluir ${item.title}`} title="Excluir" onClick={onDelete}>
            <FaTrash aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="gift-body">
        <h3 className="gift-title">
          <button type="button" className="gift-hit" onClick={onEdit} aria-label={`Editar ${item.title}`}>
            {item.title}
          </button>
        </h3>
        {item.description && <p className="gift-desc">{item.description}</p>}
        <div className="gift-foot">
          <strong className="gift-price">{item.price_cents != null ? formatBRL(item.price_cents) : <span className="gift-noprice">Sem preço</span>}</strong>
          {reserved && giver ? (
            <span className="gift-giver" title={`Reservado por ${giver}`}>
              por {giver}
            </span>
          ) : (
            <span className="gift-edit" aria-hidden="true">
              <FaPen /> Editar
            </span>
          )}
        </div>
      </div>
    </motion.article>
  )
}
