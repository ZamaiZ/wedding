import { Modal } from '../../components/Modal'
import { siteConfig } from '../../config/site'
import { WaxSeal } from '../intro/WaxSeal'

export function ThanksModal({ onClose }: { onClose: () => void }) {
  const { thanks, contact } = siteConfig
  return (
    <Modal onClose={onClose} labelledBy="thanks-title" className="thanks-modal">
      <div className="thanks-seal" aria-hidden="true">
        <WaxSeal size={92} monogram={`${siteConfig.couple.a[0]}&${siteConfig.couple.b[0]}`} />
      </div>
      <h2 id="thanks-title">{thanks.title}</h2>
      <p>{thanks.body}</p>
      <p className="thanks-contact">
        Qualquer dúvida ou ajuste: <a href={contact.href}>{contact.label}</a>.
      </p>
      <button type="button" className="btn btn-primary" data-autofocus onClick={onClose}>
        Voltar à lista
      </button>
    </Modal>
  )
}
