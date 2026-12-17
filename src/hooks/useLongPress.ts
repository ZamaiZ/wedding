import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

const HOLD_MS = 450
const SLOP = 10

/**
 * Toque longo (dedo) e botão direito (mouse) abrem o mesmo menu de contexto.
 * `onClick` do elemento deve passar por `guardClick`: o clique que o navegador solta ao fim do toque longo é engolido.
 */
export function useLongPress(open: (x: number, y: number) => void) {
  const press = useRef<{ id: number; x: number; y: number; timer: number } | null>(null)
  const fired = useRef(0)
  const openRef = useRef(open)
  openRef.current = open

  const cancel = useCallback(() => {
    if (press.current) window.clearTimeout(press.current.timer)
    press.current = null
  }, [])
  useEffect(() => cancel, [cancel])

  return {
    handlers: {
      onPointerDown(e: PointerEvent) {
        if (e.pointerType !== 'touch') return
        cancel()
        const { clientX: x, clientY: y, pointerId: id } = e
        press.current = {
          id, x, y,
          timer: window.setTimeout(() => {
            press.current = null
            fired.current = Date.now()
            navigator.vibrate?.(12)
            openRef.current(x, y)
          }, HOLD_MS),
        }
      },
      onPointerMove(e: PointerEvent) {
        const p = press.current
        if (p && e.pointerId === p.id && Math.hypot(e.clientX - p.x, e.clientY - p.y) > SLOP) cancel()
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onContextMenu(e: MouseEvent) {
        e.preventDefault()
        cancel()
        fired.current = Date.now()
        openRef.current(e.clientX, e.clientY)
      },
    },
    /** Use no `onClick`: devolve `true` (e cancela o clique) se ele veio do fim de um toque longo. */
    guardClick(e: MouseEvent) {
      if (Date.now() - fired.current < 700) {
        e.preventDefault()
        return true
      }
      return false
    },
  }
}
