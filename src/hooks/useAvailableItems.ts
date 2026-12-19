import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { PublicItem } from '../types'

/** 'locked': o convite existe, mas a resposta dele deixou de ser "vou" (mudou em outro lugar): quem usa deve atualizar o convite. */
type Status = 'loading' | 'ready' | 'error' | 'denied' | 'locked'

/**
 * Itens disponíveis + atualização em tempo real (canal Broadcast "items": só {item_id, status}).
 * A lista só sai do banco com o código de um convite válido; se o convite deixar de existir, o status vira 'denied'.
 */
export function useAvailableItems(code: string): { items: PublicItem[]; status: Status; refetch: () => Promise<void>; markTaken: (id: string) => void } {
  const [items, setItems] = useState<PublicItem[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const loaded = useRef(false)

  const refetch = useCallback(async () => {
    const { data, error } = await supabase.rpc('available_items', { p_code: code })
    if (error && error.code === '42501') {
      setStatus('denied')
      return
    }
    if (error && error.code === 'P0403') {
      setStatus('locked')
      return
    }
    if (error || !data) {
      if (!loaded.current) setStatus('error')
      return
    }
    loaded.current = true
    setItems(data as PublicItem[])
    setStatus('ready')
  }, [code])

  useEffect(() => {
    void refetch()
    const channel = supabase
      .channel('items')
      .on('broadcast', { event: 'item_changed' }, (msg: { payload: { item_id: string; status: string } }) => {
        const { item_id, status: s } = msg.payload
        if (s === 'reserved') setItems((prev) => prev.filter((i) => i.id !== item_id))
        else void refetch()
      })
      .subscribe((s: string) => {
        // Cobre o intervalo entre o 1º fetch e a conexão, e qualquer reconexão.
        if (s === 'SUBSCRIBED') void refetch()
      })
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refetch()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [refetch])

  /** Tira o item da lista na hora (alguém levou antes) e confere com o banco em seguida. */
  const markTaken = useCallback(
    (id: string) => {
      setItems((prev) => prev.filter((i) => i.id !== id))
      void refetch()
    },
    [refetch],
  )

  return { items, status, refetch, markTaken }
}
