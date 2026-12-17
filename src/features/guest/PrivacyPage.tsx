import { siteConfig } from '../../config/site'
import './guest.css'

export function PrivacyPage() {
  return (
    <main className="list-page privacy">
      <h1>Aviso de privacidade</h1>
      <p>
        Este site é a lista de presentes do casamento de {siteConfig.couple.a} e {siteConfig.couple.b}. Ao escolher um presente, você nos
        informa seu nome, e-mail e telefone.
      </p>
      <ul>
        <li>
          <strong>Para quê:</strong> saber quem escolheu cada presente e poder entrar em contato, se necessário.
        </li>
        <li>
          <strong>Quem vê:</strong> somente os noivos. Outros convidados nunca veem quem escolheu o quê.
        </li>
        <li>
          <strong>Por quanto tempo:</strong> {siteConfig.privacyRetentionNote}
        </li>
        <li>
          <strong>Seus direitos:</strong> pedir acesso, correção ou exclusão dos seus dados falando com os noivos:{' '}
          <a href={siteConfig.contact.href}>{siteConfig.contact.label}</a>.
        </li>
      </ul>
      {/* O link do formulário abre esta página em outra aba: só há para onde voltar se houver histórico. */}
      {window.history.length > 1 && (
        <p>
          <button type="button" className="link-btn" onClick={() => window.history.back()}>
            Voltar
          </button>
        </p>
      )}
    </main>
  )
}
