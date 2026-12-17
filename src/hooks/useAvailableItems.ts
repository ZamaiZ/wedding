import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { PublicItem } from '../types'

type Status = 'loading' | 'ready' | 'error'
const COLUMNS = 'id,title,description,price_cents,images,video_url,source_url'

/** Itens disponíveis + atualização em tempo real (canal Broadcast "items": só {item_id, status}). */
export function useAvailableItems(): { items: PublicItem[]; status: Status; refetch: () => Promise<void> } {
  const [items, setItems] = useState<PublicItem[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const loaded = useRef(false)

  const refetch = useCallback(async () => {
    const { data, error } = await supabase.from('public_items').select(COLUMNS)
    if (error || !data) {
      if (!loaded.current) setStatus('error')
      return
    }
    loaded.current = true
    setItems(data as PublicItem[])
    setStatus('ready')
  }, [])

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

  return { items, status, refetch }
}
