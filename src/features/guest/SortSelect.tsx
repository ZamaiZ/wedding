import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { useBackClose } from '../../hooks/useBackClose'
import type { SortMode } from '../../types'

const OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'az', label: 'A–Z' },
  { value: 'price-asc', label: 'Menor preço' },
  { value: 'price-desc', label: 'Maior preço' },
]

export function SortSelect({ value, onChange }: { value: SortMode; onChange: (m: SortMode) => void }) {
  const uid = useId()
  const labelId = `${uid}-label`
  const buttonId = `${uid}-button`
  const listId = `${uid}-list`
  const optionId = (i: number) => `${uid}-opt-${i}`

  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const typed = useRef({ text: '', at: 0 })

  const selected = Math.max(0, OPTIONS.findIndex((o) => o.value === value))
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(selected)
  useBackClose(open, () => setOpen(false))

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open])

  const openList = () => {
    setActive(selected)
    setOpen(true)
  }

  const choose = (i: number) => {
    onChange(OPTIONS[i].value)
    setOpen(false)
    buttonRef.current?.focus()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = OPTIONS.length - 1
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        if (!open) openList()
        else setActive((a) => Math.min(a + 1, last))
        return
      case 'ArrowUp':
        e.preventDefault()
        if (!open) openList()
        else setActive((a) => Math.max(a - 1, 0))
        return
      case 'Home':
        if (open) {
          e.preventDefault()
          setActive(0)
        }
        return
      case 'End':
        if (open) {
          e.preventDefault()
          setActive(last)
        }
        return
      case 'Enter':
      case ' ':
        e.preventDefault()
        if (open) choose(active)
        else openList()
        return
      case 'Escape':
        if (open) {
          e.preventDefault()
          setOpen(false)
        }
        return
      case 'Tab':
        setOpen(false)
        return
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const now = Date.now()
      const t = typed.current
      t.text = now - t.at > 600 ? e.key.toLowerCase() : t.text + e.key.toLowerCase()
      t.at = now
      const hit = OPTIONS.findIndex((o) => o.label.toLowerCase().startsWith(t.text))
      if (hit >= 0) {
        if (!open) setOpen(true)
        setActive(hit)
      }
    }
  }

  return (
    <div className="sort" ref={rootRef} data-open={open || undefined}>
      <span
        id={labelId}
        className="sort-label"
        onClick={() => {
          buttonRef.current?.focus()
          if (open) setOpen(false)
          else openList()
        }}
      >
        Ordenar por
      </span>

      <div className="sort-field">
        <button
          ref={buttonRef}
          id={buttonId}
          type="button"
          className="sort-trigger"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-labelledby={`${labelId} ${buttonId}`}
          aria-activedescendant={open ? optionId(active) : undefined}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onKeyDown}
        >
          <span className="sort-value">{OPTIONS[selected].label}</span>
          <svg className="sort-chevron" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
            <path d="M1 1.5 6 6.5l5-5" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <ul id={listId} className="sort-list" role="listbox" aria-labelledby={labelId} aria-hidden={!open}>
          {OPTIONS.map((o, i) => (
            <li
              key={o.value}
              id={optionId(i)}
              role="option"
              aria-selected={i === selected}
              className="sort-option"
              data-active={(open && i === active) || undefined}
              style={{ '--i': i } as CSSProperties}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              <span className="sort-option-text">{o.label}</span>
              <svg className="sort-check" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                <path d="M6 1 11 6 6 11 1 6Z" fill="currentColor" />
              </svg>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
