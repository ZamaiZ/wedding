import { AnimatePresence } from 'motion/react'
import { lazy, Suspense, useCallback, useState } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AccessChecking, AccessPage } from './features/access/AccessPage'
import { InviteProvider } from './features/access/InviteContext'
import { InstallGate } from './features/install/InstallGate'
import { Intro } from './features/intro/Intro'
import { useIntroSeen } from './features/intro/useIntroSeen'
import { useInvite } from './hooks/useInvite'
import { ListPage } from './features/guest/ListPage'
import { PrivacyPage } from './features/guest/PrivacyPage'

// O painel é usado por 2 pessoas: fica fora do pacote que os convidados baixam.
const AdminLayout = lazy(() => import('./features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const DashboardPage = lazy(() => import('./features/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const NewItemsPage = lazy(() => import('./features/admin/NewItemsPage').then((m) => ({ default: m.NewItemsPage })))
const ItemsPage = lazy(() => import('./features/admin/ItemsPage').then((m) => ({ default: m.ItemsPage })))
const Login = lazy(() => import('./features/admin/Login').then((m) => ({ default: m.Login })))
const ReservationsPage = lazy(() => import('./features/admin/ReservationsPage').then((m) => ({ default: m.ReservationsPage })))
const PasswordPage = lazy(() => import('./features/admin/PasswordPage').then((m) => ({ default: m.PasswordPage })))
const InvitesPage = lazy(() => import('./features/admin/InvitesPage').then((m) => ({ default: m.InvitesPage })))

/** A abertura e a lista: só existem para quem chegou por um link de convite válido (já conferido em `InviteGate`). */
function Opening({ label, onDenied }: { label: string; onDenied: () => void }) {
  const [seen, markSeen] = useIntroSeen()
  // 'first': a abertura da primeira visita; 'replay': o convidado voltou ao início (a lista fica montada por baixo e preserva o estado)
  const [intro, setIntro] = useState<'first' | 'replay' | null>(seen ? null : 'first')
  return (
    <>
      {seen && (
        <div inert={intro === 'replay' ? true : undefined}>
          <ListPage onReplay={() => setIntro('replay')} onDenied={onDenied} />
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
  const { invite, retry } = useInvite(code)
  // Guarda de qual código veio a recusa: outro link volta a ser conferido do zero.
  const [revoked, setRevoked] = useState<string | null>(null)
  const onDenied = useCallback(() => setRevoked(code), [code])

  if (revoked === code || invite.status === 'invalid') return <AccessPage reason="invalid" />
  if (invite.status === 'unreachable') return <AccessPage reason="offline" onRetry={retry} />
  if (invite.status === 'checking') return <AccessChecking />
  return (
    <InviteProvider code={code} label={invite.label}>
      <InstallGate code={code}>
        <Opening label={invite.label} onDenied={onDenied} />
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
