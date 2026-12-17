import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { DEFAULT_INVITE_MESSAGE } from '../../lib/whatsapp'

const KEY = 'invite_whatsapp_message'

/** Texto da mensagem do WhatsApp: o salvo no banco (compartilhado entre os admins) ou, sem nada salvo, o padrão. */
export function useInviteMessage() {
  const [template, setTemplate] = useState(DEFAULT_INVITE_MESSAGE)

  useEffect(() => {
    let alive = true
    void supabase
      .from('app_settings')
      .select('value')
      .eq('key', KEY)
      .maybeSingle()
      .then(({ data }) => {
        if (alive && data?.value) setTemplate(data.value)
      })
    return () => {
      alive = false
    }
  }, [])

  /** Grava o texto. Igual ao padrão: apaga o ajuste, voltando a seguir o padrão do código. Devolve `false` se falhar. */
  const save = useCallback(async (next: string) => {
    const { error } =
      next === DEFAULT_INVITE_MESSAGE
        ? await supabase.from('app_settings').delete().eq('key', KEY)
        : await supabase.from('app_settings').upsert({ key: KEY, value: next, updated_at: new Date().toISOString() })
    if (error) return false
    setTemplate(next)
    return true
  }, [])

  return { template, save }
}
