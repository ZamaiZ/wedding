import { Modal } from '../../components/Modal'
import { siteConfig } from '../../config/site'
import { WaxSeal } from '../intro/WaxSeal'

/** `giverName`: quem da casa deu o presente (só quando o convite tem mais de uma pessoa). */
export function ThanksModal({ onClose, giverName = null }: { onClose: () => void; giverName?: string | null }) {
  const { thanks, contact } = siteConfig
  return (
    <Modal onClose={onClose} labelledBy="thanks-title" className="thanks-modal">
      <div className="thanks-seal" aria-hidden="true">
        <WaxSeal size={92} monogram={`${siteConfig.couple.a[0]}&${siteConfig.couple.b[0]}`} />
      </div>
      <h2 id="thanks-title">{thanks.title}</h2>
      <p>{thanks.body}</p>
      {giverName && <p className="thanks-giver">{siteConfig.rsvp.giverThanks.replace('$nome', giverName)}</p>}
      <p className="thanks-contact">
        Qualquer dúvida ou ajuste, {contact.label}.
      </p>
      <button type="button" className="btn btn-primary" data-autofocus onClick={onClose}>
        Voltar à lista
      </button>
    </Modal>
  )
}
