import { FaAnglesLeft, FaAnglesRight, FaArrowRightFromBracket, FaUpRightFromSquare } from 'react-icons/fa6'
import { Link, NavLink } from 'react-router-dom'
import { initials } from './MobileDock'
import { ThemeLabel, ThemeSwitch } from '../theme/ThemeSwitch'
import { NAV } from './nav'

type Props = { collapsed: boolean; onToggle: () => void; email: string; onSignOut: () => void }

/** Sidebar do desktop: recolhe para só ícones (tooltip no hover/foco). Alça na borda e atalho Ctrl/Cmd + B. */
export function Sidebar({ collapsed, onToggle, email, onSignOut }: Props) {
  const tip = (label: string) => (collapsed ? label : undefined)
  return (
    <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''}`} aria-label="Menu lateral">
      <button
        type="button"
        className="sidebar-toggle"
        aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
        aria-expanded={!collapsed}
        title={`${collapsed ? 'Expandir' : 'Recolher'} (Ctrl+B)`}
        onClick={onToggle}
      >
        {collapsed ? <FaAnglesRight aria-hidden="true" /> : <FaAnglesLeft aria-hidden="true" />}
      </button>

      <Link to="/admin" className="brand" aria-label="Painel dos noivos: visão geral">
        <span className="brand-mark">D&amp;N</span>
        <span className="brand-name">
          <b>Painel dos noivos</b>
          <small>Lista de presentes</small>
        </span>
      </Link>

      <p className="side-label">Navegação</p>
      <nav aria-label="Áreas do painel" className="side-nav">
        {NAV.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="side-link" data-tip={tip(label)} aria-label={label}>
            <Icon aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="side-foot">
        <Link to="/" className="side-link" data-tip={tip('Ver o site')} aria-label="Ver o site">
          <FaUpRightFromSquare aria-hidden="true" />
          <span>Ver o site</span>
        </Link>
        <button type="button" className="side-link" onClick={onSignOut} data-tip={tip('Sair')} aria-label="Sair">
          <FaArrowRightFromBracket aria-hidden="true" />
          <span>Sair</span>
        </button>
        <div className="side-theme">
          <ThemeLabel />
          <ThemeSwitch compact={collapsed} />
        </div>
        <div className="side-account" title={email}>
          <span className="avatar" aria-hidden="true">
            {initials(email)}
          </span>
          <span className="side-email">{email || 'Administrador'}</span>
        </div>
      </div>
    </aside>
  )
}
