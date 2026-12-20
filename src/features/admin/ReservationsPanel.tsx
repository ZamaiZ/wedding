import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { FaChevronDown, FaClockRotateLeft, FaDownload, FaEnvelope, FaGift, FaWhatsapp } from 'react-icons/fa6'
import { downloadCsv, toCsv } from '../../lib/csv'
import { formatBRL } from '../../lib/format'
import { EmptyState } from './ui'
import { ago, coverOf, giverOf, inviteOf, nameInitials, phoneOf, priceOf, titleOf, when, type Reservation } from './reservations'

type Props = { rows: Reservation[]; onRelease: (r: Reservation) => void }

/** Aba "Reservas": quem escolheu o quê, com contato direto, e o histórico das liberadas. */
export function ReservationsPanel({ rows, onRelease }: Props) {
  const [showHistory, setShowHistory] = useState(false)
  const reduced = useReducedMotion() ?? false
  const active = rows.filter((r) => !r.released_at)
  const history = rows.filter((r) => r.released_at)

  function exportCsv() {
    downloadCsv(
      'reservas.csv',
      toCsv(rows.map((r) => ({ Item: titleOf(r), Convite: inviteOf(r), 'Dado por': giverOf(r), Nome: r.guest_name, Telefone: r.guest_phone ?? '', Email: r.guest_email ?? '', Data: when(r.created_at), Situacao: r.released_at ? 'Liberado' : 'Ativa' }))),
    )
  }

  if (rows.length === 0) {
    return (
      <div className="panel">
        <EmptyState Icon={FaGift} title="Nenhuma reserva ainda">
          Quando alguém escolher um presente, ele aparece aqui na hora.
        </EmptyState>
      </div>
    )
  }

  return (
    <>
      <div className="section-bar">
        <h2>
          {active.length} {active.length === 1 ? 'reserva ativa' : 'reservas ativas'}
        </h2>
        <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv}>
          <FaDownload aria-hidden="true" /> Exportar CSV
        </button>
      </div>

      {active.length === 0 ? (
        <div className="panel">
          <EmptyState Icon={FaGift} title="Nenhuma reserva ativa">
            Todas as reservas foram liberadas. Veja o histórico abaixo.
          </EmptyState>
        </div>
      ) : (
        <div className="res-grid">
          <AnimatePresence initial={false}>
            {active.map((r, i) => {
              const cover = coverOf(r)
              const price = priceOf(r)
              const phone = phoneOf(r)
              return (
                <motion.article
                  key={r.id}
                  className="res"
                  layout={reduced ? false : 'position'}
                  initial={reduced ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1], delay: reduced ? 0 : Math.min(i, 10) * 0.035 }}
                >
                  <div className="res-item">
                    <span className="res-thumb">{cover ? <img src={cover} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <FaGift aria-hidden="true" />}</span>
                    <span className="res-item-text">
                      <small>Presente</small>
                      <b>{titleOf(r)}</b>
                      {price != null && <span className="res-price">{formatBRL(price)}</span>}
                    </span>
                  </div>
                  <div className="res-giver">
                    <span className="avatar avatar-md" aria-hidden="true">
                      {nameInitials(giverOf(r))}
                    </span>
                    <span className="res-giver-text">
                      <small>Dado por</small>
                      <b>{giverOf(r)}</b>
                      <span className="res-invite">{inviteOf(r)}</span>
                    </span>
                  </div>
                  {(phone || r.guest_email) && (
                    <div className="res-contact">
                      {phone && r.guest_phone && (
                        <a className="res-chip is-whats" href={`https://wa.me/${r.guest_phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${giverOf(r)}`}>
                          <FaWhatsapp aria-hidden="true" /> {phone}
                        </a>
                      )}
                      {r.guest_email && (
                        <a className="res-chip" href={`mailto:${r.guest_email}`}>
                          <FaEnvelope aria-hidden="true" /> {r.guest_email}
                        </a>
                      )}
                    </div>
                  )}
                  <div className="res-foot">
                    <time dateTime={r.created_at} title={when(r.created_at)}>
                      {ago(r.created_at)}
                    </time>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRelease(r)}>
                      Liberar item
                    </button>
                  </div>
                </motion.article>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {history.length > 0 && (
        <section className="history">
          <button type="button" className="history-toggle" aria-expanded={showHistory} onClick={() => setShowHistory((s) => !s)}>
            <FaClockRotateLeft aria-hidden="true" /> Histórico ({history.length}) <FaChevronDown className="chev" aria-hidden="true" />
          </button>
          <AnimatePresence initial={false}>
            {showHistory && (
              <motion.ol
                className="timeline"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: reduced ? 0 : 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                {history.map((r) => (
                  <li key={r.id} className="tl-row">
                    <span className="tl-dot" aria-hidden="true" />
                    <div className="tl-card">
                      <b>{titleOf(r)}</b>
                      <span>
                        {giverOf(r)} · reservado {when(r.created_at)}
                      </span>
                      <small>liberado {when(r.released_at!)}</small>
                    </div>
                  </li>
                ))}
              </motion.ol>
            )}
          </AnimatePresence>
        </section>
      )}
    </>
  )
}
