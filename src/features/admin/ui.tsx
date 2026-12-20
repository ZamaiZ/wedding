import { motion } from 'motion/react'
import type { KeyboardEvent, ReactNode } from 'react'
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

type TabDef<T extends string> = { id: T; label: string; count?: number }

/** Abas com indicador deslizante e setas do teclado. Cada aba controla o painel `panel-<id>`. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const i = tabs.findIndex((t) => t.id === value)
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
    onChange(tabs[next].id)
    requestAnimationFrame(() => document.getElementById(`tab-${tabs[next].id}`)?.focus())
  }
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t) => {
        const active = t.id === value
        return (
          <button key={t.id} id={`tab-${t.id}`} type="button" role="tab" aria-selected={active} aria-controls={`panel-${t.id}`} tabIndex={active ? 0 : -1} className="tab-btn" onClick={() => onChange(t.id)}>
            {active && <motion.span layoutId="tab-pill" className="tab-pill" transition={{ type: 'spring', duration: 0.45, bounce: 0.14 }} />}
            <span className="tab-text">{t.label}</span>
            {t.count != null && <span className="tab-count">{t.count}</span>}
          </button>
        )
      })}
    </div>
  )
}
