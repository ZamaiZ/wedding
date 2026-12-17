import { useEffect, useState } from 'react'
import { formatPhoneBR } from '../lib/phone'
import { supabase } from '../lib/supabase'

/** WhatsApp do convite (já com máscara) para preencher o formulário de reserva; '' se o convite não tem ou a consulta falha. */
export function useInvitePhone(code: string): string {
  const [phone, setPhone] = useState('')
  useEffect(() => {
    let alive = true
    void supabase.rpc('invite_phone', { p_code: code }).then(
      ({ data, error }) => {
        if (alive && !error && typeof data === 'string') setPhone(formatPhoneBR(data))
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [code])
  return phone
}
