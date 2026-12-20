import { FaAnglesLeft, FaAnglesRight, FaUpRightFromSquare } from 'react-icons/fa6'
import { Link, NavLink } from 'react-router-dom'
import { AccountMenu } from './AccountMenu'
import { NAV } from './nav'

type Props = { collapsed: boolean; onToggle: () => void; email: string; onPassword: () => void; onSignOut: () => void }

/** Sidebar do desktop: recolhe para só ícones (tooltip no hover/foco). Alça na borda e atalho Ctrl/Cmd + B. */
export function Sidebar({ collapsed, onToggle, email, onPassword, onSignOut }: Props) {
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
        <AccountMenu email={email} collapsed={collapsed} onPassword={onPassword} onSignOut={onSignOut} />
      </div>
    </aside>
  )
}
