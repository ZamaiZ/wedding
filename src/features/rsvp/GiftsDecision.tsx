import { Modal } from '../../components/Modal'
import { siteConfig } from '../../config/site'

const t = siteConfig.rsvp.decision

/** Quem vai deixar de ir e já escolheu presentes: mantém reservados ou devolve à lista? */
export function GiftsDecision({ count, pending, onKeep, onRelease, onCancel }: { count: number; pending?: boolean; onKeep: () => void; onRelease: () => void; onCancel: () => void }) {
  return (
    <Modal onClose={onCancel} labelledBy="decision-title" className="decision-modal" closeOnBackdrop={!pending}>
      <h2 id="decision-title">{count === 1 ? t.titleOne : t.titleMany.replace('$n', String(count))}</h2>
      <p>{t.body}</p>
      <div className="decision-actions">
        <button type="button" className="btn btn-primary" data-autofocus disabled={pending} onClick={onKeep}>
          {t.keep}
        </button>
        <button type="button" className="btn btn-ghost" disabled={pending} onClick={onRelease}>
          {t.release}
        </button>
        <button type="button" className="btn btn-link" disabled={pending} onClick={onCancel}>
          {t.cancel}
        </button>
      </div>
    </Modal>
  )
}
