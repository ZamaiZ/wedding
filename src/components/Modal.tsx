import { useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialogFocus } from '../hooks/useDialogFocus'

type Props = { onClose: () => void; labelledBy: string; children: ReactNode; className?: string; closeOnBackdrop?: boolean }

/** Diálogo acessível: foco preso, Esc fecha, devolve o foco e trava o scroll do fundo. */
export function Modal({ onClose, labelledBy, children, className = '', closeOnBackdrop = true }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useDialogFocus(ref, onClose)

  return createPortal(
    <div className="modal-backdrop" onMouseDown={(e) => closeOnBackdrop && e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} className={`modal ${className}`}>
        {children}
      </div>
    </div>,
    document.body,
  )
}
