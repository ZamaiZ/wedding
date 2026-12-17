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

const INSTALL_MS = siteConfig.install.installSeconds * 1000
/** Curva do progresso: arranca rápido, anda devagar no meio e acelera no fim, para parecer uma instalação de verdade. */
const STOPS: [number, number][] = [[0, 0], [0.1, 0.16], [0.4, 0.46], [0.62, 0.64], [0.85, 0.86], [1, 1]]
function curve(t: number) {
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, p1] = STOPS[i]
    if (t <= t1) {
      const [t0, p0] = STOPS[i - 1]
      const k = (t - t0) / (t1 - t0)
      return p0 + (p1 - p0) * (k * k * (3 - 2 * k) * 0.35 + k * 0.65)
    }
  }
  return 1
}
const stageOf = (p: number) => (p < 0.35 ? 0 : p < 0.72 ? 1 : p < 0.95 ? 2 : 3)

/** Tela de instalação: lacre com anel de progresso, etapas e aviso para não fechar. */
function InstallProgress({ progress }: { progress: number }) {
  const stage = stageOf(progress)
  const R = 58
  const C = 2 * Math.PI * R
  const pct = Math.min(100, Math.floor(progress * 100))
  return (
    <>
      <div className="inst-seal" aria-hidden="true">
        <svg viewBox="0 0 132 132" className="inst-ring">
          <circle cx="66" cy="66" r={R} className="inst-ring-bg" />
          <circle cx="66" cy="66" r={R} className="inst-ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} />
        </svg>
        <WaxSeal size={92} monogram={monogram} />
        <span className="inst-orbit" />
      </div>
      <div key={stage} className="install-swap">
        <h2 id="install-title">{siteConfig.install.stageTitles[stage]}<span className="inst-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></h2>
        <p>{siteConfig.install.installingBody}</p>
      </div>
      <div className="inst-pct" aria-hidden="true">{pct}<small>%</small></div>
      <div className="inst-bar" role="progressbar" aria-label="Progresso da instalação" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>
      <ol className="inst-steps" aria-hidden="true">
        {siteConfig.install.stageLabels.map((label, i) => (
          <li key={label} className={i < stage ? 'is-done' : i === stage ? 'is-now' : ''}>
            <span className="inst-dot">
              <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" /></svg>
            </span>
            {label}
          </li>
        ))}
      </ol>
      <p className="inst-keep" role="status">{siteConfig.install.keepOpen}</p>
    </>
  )
}

/** Tela final: selo estampado com o visto desenhado e brilhos dourados. */
function InstallDone() {
  return (
    <>
      <div className="inst-seal inst-seal-done" aria-hidden="true">
        <WaxSeal size={92} monogram={monogram} />
        <span className="inst-check">
          <svg viewBox="0 0 24 24"><path d="M5.5 12.8l4.2 4.2 8.8-9.6" /></svg>
        </span>
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} className="inst-spark" style={{ ['--a' as string]: `${i * 36}deg`, ['--d' as string]: `${(i % 3) * 0.08}s` }} />
        ))}
      </div>
      <div className="install-swap">
        <h2 id="install-title">{siteConfig.install.doneTitle}</h2>
        <p>{siteConfig.install.doneBody}</p>
      </div>
    </>
  )
}

/**
 * Antes do envelope: no Chrome do celular/tablet (e só nele, quando o app ainda não está instalado), pergunta se o convidado quer instalar o app.
 * Em qualquer outro caso (computador, app já instalado, iPhone, outro navegador) não aparece nada e o envelope abre direto.
 */
export function InstallGate({ code, children }: { code: string; children: ReactNode }) {
  const [step, setStep] = useState<'wait' | 'ask' | 'installing' | 'installed' | 'done'>(() => (canPrompt() ? 'wait' : 'done'))
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (step === 'done' || step === 'installed' || step === 'installing') return
    const onPrompt = (e: Event) => {
      e.preventDefault()
      setPrompt(e as InstallPromptEvent) // se o convidado fechar o convite do Chrome sem instalar, o Chrome pode mandar outro evento: o diálogo continua
      setStep('ask')
    }
    const onInstalled = () => setStep((s) => (s === 'installing' ? s : 'installed')) // durante a instalação animada, quem encerra é o relógio
    const id = window.setTimeout(() => setStep((s) => (s === 'wait' ? 'done' : s)), WAIT_MS)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.clearTimeout(id)
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [step])

  // Instalação animada: o Chrome já instala na hora; isto só dá ao convidado tempo e um respiro bonito antes de ir para a tela inicial.
  useEffect(() => {
    if (step !== 'installing') return
    let raf = 0
    let lock: { release: () => Promise<void> } | null = null
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / INSTALL_MS)
      setProgress(curve(t))
      if (t < 1) raf = requestAnimationFrame(tick)
      else setStep('installed')
    }
    raf = requestAnimationFrame(tick)
    // mantém a tela acesa enquanto instala (se o aparelho deixar)
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock
    wl?.request('screen').then((l) => (lock = l)).catch(() => {})
    return () => {
      cancelAnimationFrame(raf)
      void lock?.release().catch(() => {})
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
      if (outcome === 'accepted') setStep('installing')
      else window.location.reload() // o evento já foi gasto: recarregar traz um novo, e o diálogo volta
    } catch {
      window.location.reload()
    }
  }

  if (step === 'done') return children
  return (
    <>
      <AccessChecking />
      {step !== 'wait' && (
        <Modal onClose={() => {}} closeOnBackdrop={false} labelledBy="install-title" className="thanks-modal install-modal">
          {step === 'installing' ? (
            <InstallProgress progress={progress} />
          ) : step === 'installed' ? (
            <InstallDone />
          ) : (
            <>
              <div className="thanks-seal" aria-hidden="true">
                <WaxSeal size={92} monogram={monogram} />
              </div>
              <div className="install-swap">
                <h2 id="install-title">{siteConfig.install.title}</h2>
                <p>{siteConfig.install.body}</p>
                <div className="install-actions">
                  <button type="button" className="btn btn-primary" data-autofocus disabled={!prompt} onClick={install}>
                    {siteConfig.install.cta}
                  </button>
                </div>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  )
}
