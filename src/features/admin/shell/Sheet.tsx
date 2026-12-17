import { AnimatePresence, motion, useDragControls, useIsPresent, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'motion/react'
import { useRef, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FaXmark } from 'react-icons/fa6'
import { useDialogFocus } from '../../../hooks/useDialogFocus'

/** Distância (px) ou velocidade (px/s) de arraste para baixo que fecha a gaveta. */
const CLOSE_DISTANCE = 110
const CLOSE_VELOCITY = 500

type Props = { open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode }

/** Gaveta inferior com alça de puxar: arraste a alça (ou o cabeçalho) para baixo para fechar. */
export function Sheet({ open, onClose, title, description, children }: Props) {
  return createPortal(<AnimatePresence>{open && <SheetPanel key="sheet" onClose={onClose} title={title} description={description}>{children}</SheetPanel>}</AnimatePresence>, document.body)
}

function SheetPanel({ onClose, title, description, children }: Omit<Props, 'open'>) {
  const ref = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  const reduced = useReducedMotion() ?? false
  const present = useIsPresent()
  const y = useMotionValue(0)
  // o fundo clareia conforme a gaveta desce
  const shade = useTransform(y, (v) => (typeof v === 'number' ? Math.max(0.15, 1 - v / 360) : 1))
  useDialogFocus(ref, onClose)

  // só a alça e o cabeçalho arrastam: o conteúdo continua rolando normalmente
  const startDrag = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return
    controls.start(e)
  }
  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > CLOSE_DISTANCE || info.velocity.y > CLOSE_VELOCITY) onClose()
  }

  const spring = reduced ? { duration: 0.12 } : { type: 'spring' as const, stiffness: 420, damping: 40, mass: 0.9 }
  return (
    <div className="admin-app sheet-root" style={{ pointerEvents: present ? 'auto' : 'none' }}>
      <motion.div
        className="sheet-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reduced ? 0.1 : 0.25 }}
        onClick={onClose}
      >
        <motion.div className="sheet-shade" style={{ opacity: shade }} />
      </motion.div>
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        tabIndex={-1}
        className="sheet"
        style={{ y }}
        initial={{ y: '105%' }}
        animate={{ y: 0 }}
        exit={{ y: '105%' }}
        transition={spring}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.04, bottom: 0.6 }}
        onDragEnd={onDragEnd}
      >
        <div className="sheet-grab" onPointerDown={startDrag}>
          <span className="sheet-handle" aria-hidden="true" />
          <div className="sheet-head">
            <div>
              <h2 id="sheet-title">{title}</h2>
              {description && <p>{description}</p>}
            </div>
            <button type="button" className="sheet-close" aria-label="Fechar" onClick={onClose}>
              <FaXmark aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="sheet-body">{children}</div>
      </motion.div>
    </div>
  )
}
