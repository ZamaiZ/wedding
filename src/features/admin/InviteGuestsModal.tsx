import { useState } from 'react'
import { FaPlus, FaTrash, FaFloppyDisk } from 'react-icons/fa6'
import { Modal } from '../../components/Modal'
import { inviteWhatsapp, maskPhone } from '../../lib/phone'
import { headcount, MAX_EXTRA, rsvpBadge } from '../../lib/rsvp'
import { supabase } from '../../lib/supabase'
import type { InviteKind, Rsvp } from '../../types'

export type AdminGuest = { id: string; name: string; phone: string | null; is_rep: boolean; position: number }
export type AdminReservation = { id: string; guest_id: string | null; guest_name: string; released_at: string | null; items: { title: string } | { title: string }[] | null }
export type AdminInvite = {
  id: string
  code: string
  label: string
  phone: string | null
  kind: InviteKind
  rsvp: Rsvp
  rsvp_changes: number
  rsvp_changed_at: string | null
  invite_guests: AdminGuest[]
  reservations: AdminReservation[]
}

export const giftTitle = (r: AdminReservation) => (Array.isArray(r.items) ? r.items[0]?.title : r.items?.title) ?? 'Item removido'
const toneClass = { ok: 'badge-ok', no: 'badge-bad', wait: 'badge-warn' } as const
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

export const sortedGuests = (i: Pick<AdminInvite, 'invite_guests'>) => [...i.invite_guests].sort((a, b) => Number(b.is_rep) - Number(a.is_rep) || a.position - b.position)

/** Pessoas e presentes de um convite, e a resposta dos noivos em nome dele (admin_set_rsvp). */
export function InviteGuestsModal({ invite, onClose, onChanged }: { invite: AdminInvite; onClose: () => void; onChanged: () => void }) {
  const guests = sortedGuests(invite)
  const active = invite.reservations.filter((r) => !r.released_at)
  const badge = rsvpBadge({ rsvp: invite.rsvp, changes: invite.rsvp_changes })
  const max = MAX_EXTRA[invite.kind]
  const people = headcount({ rsvp: invite.rsvp, guests })
  const extras = guests.filter((g) => !g.is_rep).length
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [askGifts, setAskGifts] = useState(false)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [edits, setEdits] = useState<Record<string, { name: string; phone: string }>>({})

  async function run(job: () => PromiseLike<{ error: { message: string; code?: string } | null }>, fail: string) {
    setBusy(true)
    setError(null)
    const { error: err } = await job()
    setBusy(false)
    if (err) {
      setError(err.message.includes('too_many_companions') || err.code === '23514' ? `Limite atingido: este convite aceita até ${max} acompanhante${max === 1 ? '' : 's'}.` : fail)
      return false
    }
    onChanged()
    return true
  }

  async function setRsvp(next: Rsvp, release?: boolean) {
    setBusy(true)
    setError(null)
    const { data, error: err } = await supabase.rpc('admin_set_rsvp', { p_invite_id: invite.id, p_rsvp: next, p_release_gifts: release ?? null })
    setBusy(false)
    if (err) return setError('Não foi possível salvar a resposta.')
    const status = (data as { status?: string } | null)?.status
    if (status === 'gifts_decision') return setAskGifts(true)
    if (status !== 'ok') return setError('Não foi possível salvar a resposta.')
    setAskGifts(false)
    onChanged()
  }

  const draft = (g: AdminGuest) => edits[g.id] ?? { name: g.name, phone: g.phone ? maskPhone(g.phone.slice(2)) : '' }
  const dirty = (g: AdminGuest) => {
    const d = draft(g)
    return d.name !== g.name || d.phone !== (g.phone ? maskPhone(g.phone.slice(2)) : '')
  }

  async function saveGuest(g: AdminGuest) {
    const d = draft(g)
    const name = clean(d.name)
    const phone = d.phone.trim() ? inviteWhatsapp(d.phone) : null
    if (name.length < 2 || (d.phone.trim() && !phone)) return setError('Confira o nome (2 letras ou mais) e o WhatsApp (DDD + 9 dígitos).')
    if (await run(() => supabase.from('invite_guests').update({ name, phone }).eq('id', g.id), 'Não foi possível salvar a pessoa.')) setEdits(({ [g.id]: _, ...rest }) => rest)
  }

  async function addGuest() {
    const name = clean(newName)
    const phone = newPhone.trim() ? inviteWhatsapp(newPhone) : null
    if (name.length < 2 || (newPhone.trim() && !phone)) return setError('Confira o nome (2 letras ou mais) e o WhatsApp (DDD + 9 dígitos).')
    const position = guests.reduce((m, g) => Math.max(m, g.position), 0) + 1
    if (await run(() => supabase.from('invite_guests').insert({ invite_id: invite.id, name, phone, is_rep: false, position }), 'Não foi possível adicionar.')) {
      setNewName('')
      setNewPhone('')
    }
  }

  const removeGuest = (g: AdminGuest) => run(() => supabase.from('invite_guests').delete().eq('id', g.id), 'Não foi possível remover a pessoa.')

  return (
    <Modal onClose={onClose} labelledBy="guests-title" className="admin-app admin-modal guests-modal" closeOnBackdrop={!busy}>
      <h2 id="guests-title">{invite.label}</h2>
      <p className="guests-sub">
        <span className={`badge ${toneClass[badge.tone]}`}>{badge.label}</span>
        {badge.changed && <span className="badge inv-changed">Mudou de ideia{invite.rsvp_changes > 1 ? ` · ${invite.rsvp_changes}×` : ''}</span>}
        <span>
          {invite.kind === 'family' ? 'Família' : 'Pessoa'} · {people} {people === 1 ? 'pessoa confirmada' : 'pessoas confirmadas'}
        </span>
      </p>
      {error && (
        <p role="alert" className="form-alert">
          {error}
        </p>
      )}

      <div className="guests-block">
        <h3>Resposta do convite</h3>
        <div className="chips" role="group" aria-label="Resposta do convite">
          {([['pending', 'Pendente'], ['going', 'Vai'], ['declined', 'Não vai']] as const).map(([v, label]) => (
            <button key={v} type="button" className="chip" aria-pressed={invite.rsvp === v} disabled={busy || invite.rsvp === v} onClick={() => void setRsvp(v)}>
              {label}
            </button>
          ))}
        </div>
        {askGifts && (
          <div className="guests-ask" role="alert">
            <p>
              Este convite tem {active.length} {active.length === 1 ? 'presente reservado' : 'presentes reservados'}. Manter ou devolver à lista?
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setAskGifts(false)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void setRsvp('declined', false)}>
                Manter
              </button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void setRsvp('declined', true)}>
                Devolver à lista
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="guests-block">
        <h3>Pessoas ({guests.length || 0})</h3>
        {guests.length === 0 ? (
          <p className="field-hint">Ainda ninguém respondeu por este convite.</p>
        ) : (
          <ul className="guest-list">
            {guests.map((g) => {
              const d = draft(g)
              const gifts = active.filter((r) => r.guest_id === g.id)
              return (
                <li key={g.id} className="guest-row">
                  <div className="guest-fields">
                    <input type="text" maxLength={100} aria-label={`Nome de ${g.name}`} value={d.name} onChange={(e) => setEdits({ ...edits, [g.id]: { ...d, name: e.target.value } })} />
                    <input type="text" inputMode="numeric" autoComplete="off" placeholder="WhatsApp (opcional)" aria-label={`WhatsApp de ${g.name}`} value={d.phone} onChange={(e) => setEdits({ ...edits, [g.id]: { ...d, phone: maskPhone(e.target.value) } })} />
                  </div>
                  <div className="row-actions">
                    {g.is_rep && <span className="badge">Representante</span>}
                    <button type="button" className="icon-btn" aria-label={`Salvar ${g.name}`} disabled={busy || !dirty(g)} onClick={() => void saveGuest(g)}>
                      <FaFloppyDisk aria-hidden="true" />
                    </button>
                    {!g.is_rep && (
                      <button type="button" className="icon-btn is-danger" aria-label={`Remover ${g.name}`} title={gifts.length ? 'Os presentes passam para o representante' : 'Remover'} disabled={busy} onClick={() => void removeGuest(g)}>
                        <FaTrash aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  {gifts.length > 0 && <p className="guest-gifts">{gifts.map(giftTitle).join(' · ')}</p>}
                </li>
              )
            })}
          </ul>
        )}
        {guests.length > 0 &&
          (extras < max ? (
            <div className="guest-add">
              <input type="text" maxLength={100} placeholder="Nome de quem vai junto" aria-label="Nome de quem vai junto" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <input type="text" inputMode="numeric" autoComplete="off" placeholder="WhatsApp (opcional)" aria-label="WhatsApp de quem vai junto" value={newPhone} onChange={(e) => setNewPhone(maskPhone(e.target.value))} />
              <button type="button" className="btn btn-ghost" disabled={busy || !clean(newName)} onClick={() => void addGuest()}>
                <FaPlus aria-hidden="true" /> Adicionar
              </button>
            </div>
          ) : (
            <p className="field-hint">Limite de {max} acompanhante{max === 1 ? '' : 's'} neste convite.</p>
          ))}
      </div>

      {active.filter((r) => !r.guest_id).length > 0 && (
        <div className="guests-block">
          <h3>Presentes sem pessoa</h3>
          <p className="guest-gifts">{active.filter((r) => !r.guest_id).map((r) => `${giftTitle(r)} (${r.guest_name})`).join(' · ')}</p>
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-primary" data-autofocus onClick={onClose}>
          Fechar
        </button>
      </div>
    </Modal>
  )
}
