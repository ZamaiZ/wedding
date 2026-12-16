import { motion } from 'motion/react'
import { FaGift } from 'react-icons/fa6'
import { formatBRL } from '../../lib/format'
import type { PublicItem } from '../../types'

export function ItemCard({ item, index, onOpen }: { item: PublicItem; index: number; onOpen: (item: PublicItem) => void }) {
  const image = item.images[0]
  return (
    <motion.li
      className="card-wrap"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{ duration: 0.5, delay: Math.min(index % 3, 2) * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      <article className="card">
        <div className="card-media">
          {image ? <img src={image} alt="" loading="lazy" decoding="async" width={480} height={480} /> : <FaGift aria-hidden="true" />}
        </div>
        <h3 className="card-title">{item.title}</h3>
        {item.price_cents != null && <p className="card-price">{formatBRL(item.price_cents)}</p>}
        <button type="button" className="btn btn-primary card-cta" aria-label={`Presentear: ${item.title}`} onClick={() => onOpen(item)}>
          Presentear
        </button>
      </article>
    </motion.li>
  )
}
