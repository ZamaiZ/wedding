import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { FaGift } from 'react-icons/fa6'
import type { PublicItem } from '../../types'

type Props = { item: PublicItem; index: number; reorder: boolean; onOpen: (item: PublicItem) => void; onZoom: (item: PublicItem) => void }

/** Cartão da lista. Ao mudar a ordem, desliza (mola) até o novo lugar; na troca de ordenação os primeiros partem primeiro, em onda. */
export function ItemCard({ item, index, reorder, onOpen, onZoom }: Props) {
  const image = item.images[0]
  const reduced = useReducedMotion() ?? false
  const [flying, setFlying] = useState(false)
  return (
    <motion.li
      className="card-wrap"
      layout={reduced ? false : 'position'}
      data-flying={flying || undefined}
      onLayoutAnimationStart={() => setFlying(true)}
      onLayoutAnimationComplete={() => setFlying(false)}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -40px 0px' }}
      transition={{
        duration: 0.5,
        delay: Math.min(index % 3, 2) * 0.06,
        ease: [0.22, 1, 0.36, 1],
        layout: { type: 'spring', stiffness: 260, damping: 30, mass: 0.9, delay: reorder ? Math.min(index, 14) * 0.02 : 0 },
      }}
    >
      <article className="card">
        {image ? (
          <button type="button" className="card-media card-media-btn" aria-label={`Ampliar foto: ${item.title}`} onClick={() => onZoom(item)}>
            <img src={image} alt="" loading="lazy" decoding="async" width={480} height={480} />
          </button>
        ) : (
          <div className="card-media">
            <FaGift aria-hidden="true" />
          </div>
        )}
        <h3 className="card-title">{item.title}</h3>
        <button type="button" className="btn btn-primary card-cta" aria-label={`Presentear: ${item.title}`} onClick={() => onOpen(item)}>
          Presentear
        </button>
      </article>
    </motion.li>
  )
}
