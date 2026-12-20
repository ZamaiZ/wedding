import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FaXmark } from 'react-icons/fa6'
import { useDialogFocus } from '../../hooks/useDialogFocus'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: ReactNode
  /** `full` ocupa a tela toda; `panel` é um cartão grande centralizado. */
  variant?: 'full' | 'panel'
  /** Botões ao lado do X no cabeçalho. */
  tools?: ReactNode
  footer?: ReactNode
  children: ReactNode
}

const EASE = [0.22, 1, 0.36, 1] as const

/** Diálogo de tela cheia do painel: sobe com fade, fundo desfocado, foco preso, Esc e voltar do celular fecham. */
export function FullscreenDialog({ open, ...rest }: Props) {
  return createPortal(<AnimatePresence>{open && <Panel key="fs" {...rest} />}</AnimatePresence>, document.body)
}

function Panel({ onClose, title, subtitle, variant = 'full', tools, footer, children }: Omit<Props, 'open'>) {
  const ref = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion() ?? false
  useDialogFocus(ref, onClose)
  const t = { duration: reduced ? 0.12 : 0.34, ease: EASE }
  return (
    <div className="admin-app fs-root">
      <motion.div className="fs-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0.1 : 0.28 }} onClick={variant === 'panel' ? onClose : undefined} />
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="fs-title"
        tabIndex={-1}
        className={`fs fs-${variant}`}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 48, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, y: 32, scale: 0.99 }}
        transition={t}
      >
        <header className="fs-head">
          <div className="fs-titles">
            <h2 id="fs-title">{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <div className="fs-tools">
            {tools}
            <button type="button" className="fs-close" aria-label="Fechar" title="Fechar (Esc)" onClick={onClose}>
              <FaXmark aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="fs-body">
          <div className="fs-inner">{children}</div>
        </div>
        {footer && <footer className="fs-foot">{footer}</footer>}
      </motion.div>
    </div>
  )
}
