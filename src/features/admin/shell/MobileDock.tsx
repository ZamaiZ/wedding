import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { FaArrowRightFromBracket, FaBars, FaCheck, FaHouse, FaUser, FaUpRightFromSquare } from 'react-icons/fa6'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ThemeLabel, ThemeSwitch } from '../theme/ThemeSwitch'
import { NAV } from './nav'
import { Sheet } from './Sheet'

type Panel = 'nav' | 'account' | null

const EASE = [0.23, 1, 0.32, 1] as const
/** Distância (px) de arraste para cima, a partir do botão Navegar, que abre a gaveta. */
const PULL_UP = 24

/**
 * Dock flutuante do celular: Conta | Início | Navegar. "Conta" e "Navegar" abrem uma gaveta inferior com alça;
 * puxar o botão Navegar para cima também abre a gaveta de navegação.
 */
export function MobileDock({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [panel, setPanel] = useState<Panel>(null)
  const { pathname } = useLocation()
  const reduced = useReducedMotion() ?? false

  // trocou de área: a gaveta fecha sozinha
  useEffect(() => setPanel(null), [pathname])

  return (
    <>
      <motion.nav
        aria-label="Acesso rápido"
        className="dock"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0.12 } : { type: 'spring', duration: 0.5, bounce: 0.12 }}
      >
        <button type="button" className="dock-btn" aria-haspopup="dialog" aria-expanded={panel === 'account'} onClick={() => setPanel('account')}>
          <FaUser aria-hidden="true" />
          <span>Conta</span>
        </button>
        <NavLink to="/admin" end className="dock-home" aria-label="Início: visão geral">
          <FaHouse aria-hidden="true" />
        </NavLink>
        <motion.button
          type="button"
          className="dock-btn dock-pull"
          aria-haspopup="dialog"
          aria-expanded={panel === 'nav'}
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={{ duration: 0.14, ease: EASE }}
          onClick={() => setPanel('nav')}
          onPanEnd={(_, info) => {
            if (info.offset.y < -PULL_UP && Math.abs(info.offset.y) > Math.abs(info.offset.x)) setPanel('nav')
          }}
        >
          <FaBars aria-hidden="true" />
          <span>Navegar</span>
        </motion.button>
      </motion.nav>

      <Sheet open={panel === 'nav'} onClose={() => setPanel(null)} title="Navegação" description="Escolha uma área do painel.">
        <NavList onPick={() => setPanel(null)} reduced={reduced} />
      </Sheet>

      <Sheet open={panel === 'account'} onClose={() => setPanel(null)} title="Conta" description="Quem está logado neste painel.">
        <div className="sheet-account">
          <div className="avatar" aria-hidden="true">
            {initials(email)}
          </div>
          <p className="sheet-email">{email || 'Administrador'}</p>
          <div className="sheet-theme">
            <ThemeLabel />
            <ThemeSwitch />
          </div>
          <Link className="sheet-action" to="/" onClick={() => setPanel(null)}>
            <FaUpRightFromSquare aria-hidden="true" /> Ver o site
          </Link>
          <button type="button" className="sheet-action is-danger" onClick={onSignOut}>
            <FaArrowRightFromBracket aria-hidden="true" /> Sair
          </button>
        </div>
      </Sheet>
    </>
  )
}

function NavList({ onPick, reduced }: { onPick: () => void; reduced: boolean }) {
  return (
    <motion.nav
      aria-label="Áreas do painel"
      className="sheet-nav"
      initial="hidden"
      animate="visible"
      variants={{ hidden: {}, visible: { transition: { delayChildren: reduced ? 0 : 0.06, staggerChildren: reduced ? 0 : 0.045 } } }}
    >
      {NAV.map(({ to, label, hint, Icon, end }) => (
        <motion.div
          key={to}
          variants={{
            hidden: reduced ? { opacity: 0 } : { opacity: 0, y: 10 },
            visible: { opacity: 1, y: 0, transition: { duration: reduced ? 0.1 : 0.22, ease: EASE } },
          }}
        >
          <NavLink to={to} end={end} className="sheet-link" onClick={onPick}>
            {({ isActive }) => (
              <>
                <span className="tile">
                  <Icon aria-hidden="true" />
                </span>
                <span className="text">
                  <b>{label}</b>
                  <small>{isActive ? 'Área atual' : hint}</small>
                </span>
                {isActive && (
                  <span className="check">
                    <FaCheck aria-hidden="true" />
                  </span>
                )}
              </>
            )}
          </NavLink>
        </motion.div>
      ))}
    </motion.nav>
  )
}

export function initials(email: string) {
  const name = email.split('@')[0] ?? ''
  const parts = name.split(/[._\-+\s]+/).filter(Boolean)
  if (parts.length === 0) return 'AD'
  return (parts[0][0] + (parts[1]?.[0] ?? parts[0][1] ?? '')).toUpperCase()
}
