import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { lazy, Suspense, useCallback, useState } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AccessChecking, AccessPage } from './features/access/AccessPage'
import { InviteProvider, useInviteContext } from './features/access/InviteContext'
import { InstallGate } from './features/install/InstallGate'
import { Intro } from './features/intro/Intro'
import { useIntroSeen } from './features/intro/useIntroSeen'
import { useInvite } from './hooks/useInvite'
import { ListPage } from './features/guest/ListPage'
import { PrivacyPage } from './features/guest/PrivacyPage'
import { RsvpCard } from './features/rsvp/RsvpCard'
import { RsvpDeclined } from './features/rsvp/RsvpDeclined'
import { maskPhone } from './lib/phone'

// O painel é usado por 2 pessoas: fica fora do pacote que os convidados baixam.
const AdminLayout = lazy(() => import('./features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const DashboardPage = lazy(() => import('./features/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const NewItemsPage = lazy(() => import('./features/admin/NewItemsPage').then((m) => ({ default: m.NewItemsPage })))
const ItemsPage = lazy(() => import('./features/admin/ItemsPage').then((m) => ({ default: m.ItemsPage })))
const Login = lazy(() => import('./features/admin/Login').then((m) => ({ default: m.Login })))
const ReservationsPage = lazy(() => import('./features/admin/ReservationsPage').then((m) => ({ default: m.ReservationsPage })))
const PasswordPage = lazy(() => import('./features/admin/PasswordPage').then((m) => ({ default: m.PasswordPage })))
const InvitesPage = lazy(() => import('./features/admin/InvitesPage').then((m) => ({ default: m.InvitesPage })))

/** Camada atual conforme a resposta do convite: lista (vai), confirmação (pendente) ou despedida (não vai). */
function Stage({ onReplay, onDenied }: { onReplay: () => void; onDenied: () => void }) {
  const { state, refresh } = useInviteContext()
  // Quem recusou e tocou em "Mudei de ideia": volta ao cartão de confirmação com as pessoas que já tinha informado.
  const [changing, setChanging] = useState(false)
  const done = useCallback(() => {
    setChanging(false)
    void refresh()
  }, [refresh])
  const reduced = useReducedMotion() ?? false

  const layer = state.rsvp === 'going' ? 'list' : state.rsvp === 'pending' || changing ? 'rsvp' : 'declined'
  const rep = state.guests.find((g) => g.isRep)
  const initial = {
    repName: state.kind === 'family' ? (rep?.name ?? '') : '',
    companions: state.guests.filter((g) => !g.isRep).map((g) => ({ id: g.id, name: g.name, phone: g.phone ? maskPhone(g.phone.slice(2)) : '' })),
  }

  return (
    <motion.div key={layer} initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
      {layer === 'list' && <ListPage onReplay={onReplay} onDenied={onDenied} />}
      {layer === 'rsvp' && <RsvpCard onConfirmed={done} initial={state.rsvp === 'declined' ? initial : undefined} />}
      {layer === 'declined' && <RsvpDeclined onChangeMind={() => setChanging(true)} />}
    </motion.div>
  )
}

/** A abertura e o que vem depois dela: só existem para quem chegou por um link de convite válido (já conferido em `InviteGate`). */
function Opening({ label, onDenied }: { label: string; onDenied: () => void }) {
  const [seen, markSeen] = useIntroSeen()
  // 'first': a abertura da primeira visita; 'replay': o convidado voltou ao início (a lista fica montada por baixo e preserva o estado)
  const [intro, setIntro] = useState<'first' | 'replay' | null>(seen ? null : 'first')
  return (
    <>
      {seen && (
        <div inert={intro === 'replay' ? true : undefined}>
          <Stage onReplay={() => setIntro('replay')} onDenied={onDenied} />
        </div>
      )}
      <AnimatePresence>
        {intro && (
          <Intro
            key={intro}
            guest={label}
            replay={intro === 'replay'}
            onDone={() => {
              markSeen()
              setIntro(null)
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}

/** /c/<código>: confere o convite no banco antes de mostrar qualquer coisa. Sem convite válido, só a página de acesso. */
function InviteGate() {
  const { code = '' } = useParams()
  const { invite, retry, refresh } = useInvite(code)
  // Guarda de qual código veio a recusa: outro link volta a ser conferido do zero.
  const [revoked, setRevoked] = useState<string | null>(null)
  const onDenied = useCallback(() => setRevoked(code), [code])

  if (revoked === code || invite.status === 'invalid') return <AccessPage reason="invalid" />
  if (invite.status === 'unreachable') return <AccessPage reason="offline" onRetry={retry} />
  if (invite.status === 'checking') return <AccessChecking />
  return (
    <InviteProvider code={code} state={invite.state} refresh={refresh}>
      <InstallGate code={code}>
        <Opening label={invite.state.label} onDenied={onDenied} />
      </InstallGate>
    </InviteProvider>
  )
}

export default function App() {
  return (
    <Suspense fallback={<p role="status" className="admin-loading">Carregando…</p>}>
    <Routes>
      <Route path="/" element={<AccessPage reason="none" />} />
      <Route path="/c/:code" element={<InviteGate />} />
      <Route path="/privacidade" element={<PrivacyPage />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="itens" element={<ItemsPage />} />
        <Route path="novo" element={<NewItemsPage />} />
        <Route path="importar" element={<Navigate to="/admin/novo" replace />} />
        <Route path="reservas" element={<ReservationsPage />} />
        <Route path="convites" element={<InvitesPage />} />
        <Route path="senha" element={<PasswordPage />} />
      </Route>
      <Route path="*" element={<AccessPage reason="none" />} />
    </Routes>
    </Suspense>
  )
}
