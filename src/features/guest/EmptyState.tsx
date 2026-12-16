import { FaGift } from 'react-icons/fa6'

export function EmptyState() {
  return (
    <div className="empty">
      <FaGift aria-hidden="true" />
      <h2>Nenhum presente disponível agora</h2>
      <p>Em breve teremos novos presentes por aqui. Volte mais tarde, com carinho.</p>
    </div>
  )
}
