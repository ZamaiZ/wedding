import { useCallback, useRef, useState } from 'react'
import { submitRsvp } from '../../lib/api'
import type { RsvpInput, RsvpResult } from '../../types'
import { useInviteContext } from '../access/InviteContext'

/** Envia a resposta de presença do convite atual. Toque duplo enquanto envia é ignorado (devolve `null`). */
export function useSubmitRsvp(): { submit: (input: Omit<RsvpInput, 'code' | 'website'>) => Promise<RsvpResult | null>; pending: boolean } {
  const { code } = useInviteContext()
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const submit = useCallback(
    async (input: Omit<RsvpInput, 'code' | 'website'>) => {
      if (busy.current) return null
      busy.current = true
      setPending(true)
      try {
        return await submitRsvp({ ...input, code, website: '' })
      } finally {
        busy.current = false
        setPending(false)
      }
    },
    [code],
  )
  return { submit, pending }
}
