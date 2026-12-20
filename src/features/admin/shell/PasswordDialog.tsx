import { FaXmark } from 'react-icons/fa6'
import { Modal } from '../../../components/Modal'
import { PasswordForm } from '../PasswordForm'

/** Troca de senha num diálogo, aberta pelo menu da conta. */
export function PasswordDialog({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} labelledBy="pw-title" className="admin-app admin-modal pw-modal">
      <button type="button" className="modal-x" aria-label="Fechar" onClick={onClose}>
        <FaXmark aria-hidden="true" />
      </button>
      <PasswordForm onDone={onClose} />
    </Modal>
  )
}
