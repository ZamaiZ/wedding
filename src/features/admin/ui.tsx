import type { ReactNode } from 'react'
import type { IconType } from 'react-icons'

/** Cabeçalho de página: título, subtítulo e ações à direita (quebram para baixo no celular). */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  )
}

export function StatCard({ label, value, hint, Icon, tone = 'gold' }: { label: string; value: ReactNode; hint?: string; Icon: IconType; tone?: 'gold' | 'sage' | 'rose' }) {
  return (
    <div className={`stat tone-${tone}`}>
      <span className="stat-icon">
        <Icon aria-hidden="true" />
      </span>
      <div>
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value}</strong>
        {hint && <small className="stat-hint">{hint}</small>}
      </div>
    </div>
  )
}

export function EmptyState({ Icon, title, children, action }: { Icon: IconType; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="a-empty">
      <span className="empty-icon">
        <Icon aria-hidden="true" />
      </span>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

/** Esqueleto de carregamento: `rows` linhas cinzas pulsando (movimento reduzido: paradas). */
export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="a-skeleton" role="status" aria-label="Carregando">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="a-skeleton-row" />
      ))}
    </div>
  )
}
