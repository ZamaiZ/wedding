import { useEffect, useState, type ReactNode } from 'react'
import { AccessChecking } from '../access/AccessPage'
import { Modal } from '../../components/Modal'
import { siteConfig } from '../../config/site'
import { usePwa } from '../../hooks/usePwa'
import { WaxSeal } from '../intro/WaxSeal'

/** O evento do Chrome que permite abrir o convite de instalação (ainda fora dos tipos do DOM). */
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

/** Quanto esperar o Chrome avisar que o app é instalável antes de seguir direto para o envelope. */
const WAIT_MS = 2500

const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
// Só em aparelhos de toque (celular/tablet): no computador o convite abre direto, sem pedir instalação.
const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches
const canPrompt = () => 'onbeforeinstallprompt' in window && isTouchDevice() && !isInstalled()
const monogram = `${siteConfig.couple.a[0]}&${siteConfig.couple.b[0]}`

/**
 * Antes do envelope: no Chrome do celular/tablet (e só nele, quando o app ainda não está instalado), pergunta se o convidado quer instalar o app.
 * Em qualquer outro caso (computador, app já instalado, iPhone, outro navegador) não aparece nada e o envelope abre direto.
 */
export function InstallGate({ code, children }: { code: string; children: ReactNode }) {
  const [step, setStep] = useState<'wait' | 'ask' | 'installed' | 'done'>(() => (canPrompt() ? 'wait' : 'done'))
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    if (step === 'done' || step === 'installed') return
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as InstallPromptEvent) // se o convidado fechar o convite do Chrome sem instalar, o Chrome pode mandar outro evento: o diálogo continua
      setStep('ask')
    }
    const onInstalled = () => setStep('installed')
    const id = window.setTimeout(() => setStep((s) => (s === 'wait' ? 'done' : s)), WAIT_MS)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [step])

  usePwa({
    manifest: `/api/manifest?code=${encodeURIComponent(code)}`,
    icon: '/img/pwa/apple-touch-180.png',
    title: siteConfig.install.appName,
  })

  async function install() {
    if (!prompt) return
    setPrompt(null) // o evento só vale para uma chamada
    try {
      await prompt.prompt()
      const { outcome } = await prompt.userChoice
      if (outcome === 'accepted') setStep('installed')
      else window.location.reload() // o evento já foi gasto: recarregar traz um novo, e o diálogo volta
    } catch {
      window.location.reload()
    }
  }

  if (step === 'done') return children
  return (
    <>
      <AccessChecking />
      {(step === 'ask' || step === 'installed') && (
        <Modal onClose={() => {}} closeOnBackdrop={false} labelledBy="install-title" className="thanks-modal">
          <div className="thanks-seal" aria-hidden="true">
            <WaxSeal size={92} monogram={monogram} />
          </div>
          {/* a chave refaz o bloco: a troca da mensagem entra com animação, sem fechar o diálogo */}
          <div key={step} className="install-swap">
            <h2 id="install-title">{step === 'installed' ? siteConfig.install.doneTitle : siteConfig.install.title}</h2>
            <p>{step === 'installed' ? siteConfig.install.doneBody : siteConfig.install.body}</p>
            {step === 'ask' && (
              <div className="install-actions">
                <button type="button" className="btn btn-primary" data-autofocus disabled={!prompt} onClick={install}>
                  {siteConfig.install.cta}
                </button>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  )
}
