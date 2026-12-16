import { useCallback, useState } from 'react'

const KEY = 'intro-seen'

function read(): boolean {
  try {
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** A abertura toca uma vez por sessão do navegador. */
export function useIntroSeen(): [seen: boolean, markSeen: () => void] {
  const [seen, setSeen] = useState(read)
  const markSeen = useCallback(() => {
    try {
      sessionStorage.setItem(KEY, '1')
    } catch {
      /* modo privado: segue sem persistir */
    }
    setSeen(true)
  }, [])
  return [seen, markSeen]
}
