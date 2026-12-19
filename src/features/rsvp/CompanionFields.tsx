import { FaPlus, FaXmark } from 'react-icons/fa6'
import { siteConfig } from '../../config/site'
import { maskPhone } from '../../lib/phone'
import { MAX_EXTRA, type CompanionDraft } from '../../lib/rsvp'
import type { InviteKind } from '../../types'

const t = siteConfig.rsvp

/** Lista editável de acompanhantes: nome e WhatsApp (opcional) de cada um, até o limite do tipo de convite. */
export function CompanionFields({
  kind,
  value,
  onChange,
  errors,
}: {
  kind: InviteKind
  value: CompanionDraft[]
  onChange: (next: CompanionDraft[]) => void
  errors: Record<number, 'name' | 'phone'>
}) {
  const max = MAX_EXTRA[kind]
  const set = (i: number, patch: Partial<CompanionDraft>) => onChange(value.map((d, j) => (j === i ? { ...d, ...patch } : d)))
  return (
    <div className="rsvp-people">
      {value.map((d, i) => (
        <fieldset key={d.id ?? i} className="rsvp-person">
          <legend>{t.personN.replace('$n', String(i + 1))}</legend>
          <button type="button" className="rsvp-remove" aria-label={`${t.removePerson} ${t.personN.replace('$n', String(i + 1))}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
            <FaXmark aria-hidden="true" />
          </button>
          <label>
            <span>{t.companionName}</span>
            <input
              type="text"
              autoComplete="off"
              autoCapitalize="words"
              maxLength={100}
              value={d.name}
              onChange={(e) => set(i, { name: e.target.value })}
              aria-invalid={errors[i] === 'name'}
              aria-describedby={errors[i] === 'name' ? `rsvp-err-${i}` : undefined}
              data-autofocus={i === value.length - 1 && d.name === '' ? true : undefined}
            />
          </label>
          <label>
            <span>
              {t.companionPhone} <em className="opt">{t.optional}</em>
            </span>
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              placeholder="(11) 99999-8888"
              value={d.phone}
              onChange={(e) => set(i, { phone: maskPhone(e.target.value) })}
              aria-invalid={errors[i] === 'phone'}
              aria-describedby={errors[i] === 'phone' ? `rsvp-err-${i}` : undefined}
            />
          </label>
          {errors[i] && (
            <small id={`rsvp-err-${i}`} className="field-error" role="alert">
              {errors[i] === 'name' ? t.nameRowError : t.phoneRowError}
            </small>
          )}
        </fieldset>
      ))}
      {value.length < max ? (
        <button type="button" className="btn btn-ghost rsvp-add" onClick={() => onChange([...value, { name: '', phone: '' }])}>
          <FaPlus aria-hidden="true" /> {t.addPerson}
        </button>
      ) : (
        <p className="rsvp-limit">{t.limit.replace('$n', String(max + 1))}</p>
      )}
    </div>
  )
}
