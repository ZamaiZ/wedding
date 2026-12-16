import { siteConfig } from '../../config/site'

/** "Voltar ao início": leva de volta à carta e ao envelope fechado. Usado na carta, nos quadros e na lista de presentes. */
export function BackButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" className={`back-intro ${className}`} onClick={onClick}>
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M11 6 3.5 12 11 18ZM20.5 6 13 12l7.5 6Z" />
      </svg>
      <span>{siteConfig.intro.back}</span>
    </button>
  )
}
