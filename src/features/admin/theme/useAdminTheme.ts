import { useEffect, useLayoutEffect, useSyncExternalStore } from 'react'

export type AdminTheme = 'light' | 'dark'

const KEY = 'admin-theme'
const COLORS: Record<AdminTheme, string> = { light: '#f6f3ee', dark: '#171614' }
const listeners = new Set<() => void>()
const media = window.matchMedia('(prefers-color-scheme: dark)')

function read(): AdminTheme {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* armazenamento bloqueado: segue o sistema */
  }
  return media.matches ? 'dark' : 'light'
}

let current = read()
const emit = () => listeners.forEach((l) => l())

/** Grava a escolha e avisa quem está ouvindo. A pintura (e a animação) é de `transitionTheme`. */
export function setAdminTheme(next: AdminTheme) {
  current = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* sem persistência: vale só nesta visita */
  }
  emit()
}

// Sem escolha salva, acompanha o sistema.
media.addEventListener('change', () => {
  let saved: string | null = null
  try {
    saved = localStorage.getItem(KEY)
  } catch {
    /* ignora */
  }
  if (saved === 'light' || saved === 'dark') return
  current = media.matches ? 'dark' : 'light'
  emit()
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

export const getAdminTheme = (): AdminTheme => current

export const useAdminTheme = (): AdminTheme => useSyncExternalStore(subscribe, () => current, () => 'light')

/**
 * Liga o tema do painel enquanto a tela do admin está montada: marca o <html> e a cor da barra do navegador.
 * Ao sair do painel tudo volta ao que era (o convite não tem tema escuro).
 */
export function useAdminThemeHost() {
  const theme = useAdminTheme()

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.adminTheme = theme
    return () => {
      delete root.dataset.adminTheme
    }
  }, [theme])

  useEffect(() => {
    const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) return
    const before = meta.content
    meta.content = COLORS[theme]
    return () => {
      meta.content = before
    }
  }, [theme])
}
