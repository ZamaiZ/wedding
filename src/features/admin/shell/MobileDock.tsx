import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { AccountPanel, initials } from './AccountMenu'
import { NAV } from './nav'
import { Sheet } from './Sheet'

type Props = { email: string; onPassword: () => void; onSignOut: () => void }

/** Barra flutuante do celular: as áreas do painel e o avatar, que abre a gaveta da conta. */
export function MobileDock({ email, onPassword, onSignOut }: Props) {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const reduced = useReducedMotion() ?? false

  // trocou de área: a gaveta fecha sozinha
  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      <motion.nav
        aria-label="Navegação"
        className="tabbar"
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduced ? { duration: 0.12 } : { type: 'spring', duration: 0.5, bounce: 0.12 }}
      >
        {NAV.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="tab">
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button type="button" className="tab tab-account" aria-haspopup="dialog" aria-expanded={open} aria-label="Conta e preferências" onClick={() => setOpen(true)}>
          <span className="avatar" aria-hidden="true">
            {initials(email)}
          </span>
          <span>Conta</span>
        </button>
      </motion.nav>

      <Sheet open={open} onClose={() => setOpen(false)} title="Conta" description="Preferências e acesso ao painel.">
        <AccountPanel
          email={email}
          onNavigate={() => setOpen(false)}
          onPassword={() => {
            setOpen(false)
            onPassword()
          }}
          onSignOut={onSignOut}
        />
      </Sheet>
    </>
  )
}
