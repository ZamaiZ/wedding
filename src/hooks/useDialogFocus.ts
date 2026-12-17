import { useEffect, useRef, type RefObject } from 'react'
import { useBackClose } from './useBackClose'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

const openDialogs: HTMLElement[] = [] // diálogos empilhados: só o do topo trata o teclado

/** Comportamento de diálogo acessível: foco preso dentro de `ref`, Esc fecha, devolve o foco e trava o scroll do fundo. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, onClose: () => void) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useBackClose(true, onClose) // voltar do celular/navegador fecha o diálogo em vez de navegar

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const node = ref.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ;(node.querySelector<HTMLElement>('[data-autofocus]') ?? node.querySelector<HTMLElement>(FOCUSABLE) ?? node).focus()

    openDialogs.push(node)
    const onKey = (e: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== node) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) return e.preventDefault()
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || !node.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !node.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      const i = openDialogs.indexOf(node)
      if (i >= 0) openDialogs.splice(i, 1)
      document.body.style.overflow = overflow
      previous?.focus?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}
