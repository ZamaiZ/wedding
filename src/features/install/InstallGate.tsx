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
const canPrompt = () => 'onbeforeinstallprompt' in window && !isInstalled()
const monogram = `${siteConfig.couple.a[0]}&${siteConfig.couple.b[0]}`

/**
 * Antes do envelope: no Chrome (e só nele, quando o app ainda não está instalado), pergunta se o convidado quer instalar o app.
 * Em qualquer outro caso (app já instalado, iPhone, outro navegador) não aparece nada e o envelope abre direto.
 */
export function InstallGate({ code, children }: { code: string; children: ReactNode }) {
  const [step, setStep] = useState<'wait' | 'ask' | 'done'>(() => (canPrompt() ? 'wait' : 'done'))
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null)

  useEffect(() => {
    if (step === 'done') return
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as InstallPromptEvent)
      setStep((s) => (s === 'wait' ? 'ask' : s))
    }
    const onInstalled = () => setStep('done')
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
    setStep('done')
    if (!prompt) return
    try {
      await prompt.prompt()
      await prompt.userChoice
    } catch {
      /* o convidado fechou o convite do Chrome: segue para o envelope */
    }
  }

  if (step === 'done') return children
  return (
    <>
      <AccessChecking />
      {step === 'ask' && (
        <Modal onClose={() => setStep('done')} labelledBy="install-title" className="thanks-modal">
          <div className="thanks-seal" aria-hidden="true">
            <WaxSeal size={92} monogram={monogram} />
          </div>
          <h2 id="install-title">{siteConfig.install.title}</h2>
          <p>{siteConfig.install.body}</p>
          <div className="install-actions">
            <button type="button" className="btn btn-primary" data-autofocus onClick={install}>
              {siteConfig.install.cta}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setStep('done')}>
              {siteConfig.install.skip}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
