import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { FaArrowRightFromBracket, FaChevronUp, FaKey, FaUpRightFromSquare } from 'react-icons/fa6'
import { Link } from 'react-router-dom'
import { ThemeLabel, ThemeSwitch } from '../theme/ThemeSwitch'

export function initials(email: string) {
  const name = email.split('@')[0] ?? ''
  const parts = name.split(/[._\-+\s]+/).filter(Boolean)
  if (parts.length === 0) return 'AD'
  return (parts[0][0] + (parts[1]?.[0] ?? parts[0][1] ?? '')).toUpperCase()
}

type PanelProps = { email: string; onPassword: () => void; onSignOut: () => void; onNavigate?: () => void }

/** Conteúdo da conta (popover no desktop, gaveta no celular): quem é, tema, senha, site e sair. */
export function AccountPanel({ email, onPassword, onSignOut, onNavigate }: PanelProps) {
  return (
    <div className="acct-panel">
      <div className="acct-who">
        <span className="avatar avatar-lg" aria-hidden="true">
          {initials(email)}
        </span>
        <span className="acct-id">
          <b>Administrador</b>
          <small title={email}>{email || 'Conectado'}</small>
        </span>
      </div>
      <div className="acct-theme">
        <ThemeLabel />
        <ThemeSwitch />
      </div>
      <div className="acct-list">
        <button type="button" className="acct-item" onClick={onPassword}>
          <FaKey aria-hidden="true" /> Alterar senha
        </button>
        <Link className="acct-item" to="/" onClick={onNavigate}>
          <FaUpRightFromSquare aria-hidden="true" /> Ver o site
        </Link>
        <button type="button" className="acct-item is-danger" onClick={onSignOut}>
          <FaArrowRightFromBracket aria-hidden="true" /> Sair
        </button>
      </div>
    </div>
  )
}

type MenuProps = PanelProps & { collapsed: boolean }

/** Avatar clicável do rodapé da sidebar: abre o popover da conta. */
export function AccountMenu({ email, collapsed, onPassword, onSignOut }: MenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const reduced = useReducedMotion() ?? false

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        root.current?.querySelector<HTMLElement>('.acct-trigger')?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="acct" ref={root}>
      <button
        type="button"
        className={`acct-trigger ${open ? 'is-open' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Conta e preferências"
        data-tip={collapsed ? 'Conta' : undefined}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="avatar" aria-hidden="true">
          {initials(email)}
        </span>
        <span className="acct-label">
          <b>Administrador</b>
          <small>{email || 'Conectado'}</small>
        </span>
        <FaChevronUp className="acct-chev" aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Conta"
            className={`acct-pop ${collapsed ? 'is-side' : ''}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.97 }}
            transition={{ duration: reduced ? 0.1 : 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <AccountPanel
              email={email}
              onNavigate={() => setOpen(false)}
              onPassword={() => {
                setOpen(false)
                onPassword()
              }}
              onSignOut={onSignOut}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
