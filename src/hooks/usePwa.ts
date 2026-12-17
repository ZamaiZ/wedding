import { useEffect } from 'react'

export type PwaHead = { manifest: string; icon: string; title: string; themeColor?: string }

/** Escolhe, por tela, qual app pode ser instalado (convidado ou admin): grava manifest, ícone e título no <head> e desfaz ao sair. */
export function usePwa({ manifest, icon, title, themeColor }: PwaHead) {
  useEffect(() => {
    const head = document.head
    const undo: Array<() => void> = []
    const put = (selector: string, make: () => HTMLElement, set: (el: HTMLElement) => void) => {
      let el = head.querySelector<HTMLElement>(selector)
      if (el) {
        const prev = el.cloneNode() as HTMLElement
        set(el)
        undo.push(() => {
          for (const a of Array.from(el!.attributes)) el!.removeAttribute(a.name)
          for (const a of Array.from(prev.attributes)) el!.setAttribute(a.name, a.value)
        })
      } else {
        el = make()
        set(el)
        head.appendChild(el)
        undo.push(() => el!.remove())
      }
    }
    const link = (rel: string, href: string) => put(`link[rel="${rel}"]`, () => Object.assign(document.createElement('link'), { rel }), (el) => el.setAttribute('href', href))
    const meta = (name: string, content: string) => put(`meta[name="${name}"]`, () => Object.assign(document.createElement('meta'), { name }), (el) => el.setAttribute('content', content))

    link('manifest', manifest)
    // O manifest é buscado sem cookies por padrão; com credenciais ele também carrega atrás de uma proteção de acesso (ex.: Vercel Authentication em prévias).
    head.querySelector('link[rel="manifest"]')?.setAttribute('crossorigin', 'use-credentials')
    link('apple-touch-icon', icon)
    meta('apple-mobile-web-app-capable', 'yes')
    meta('mobile-web-app-capable', 'yes')
    meta('apple-mobile-web-app-title', title)
    if (themeColor) meta('theme-color', themeColor)
    return () => undo.reverse().forEach((f) => f())
  }, [manifest, icon, title, themeColor])
}
