import { AnimatePresence } from 'motion/react'
import { lazy, Suspense, useState } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import { Intro, readGuest } from './features/intro/Intro'
import { useIntroSeen } from './features/intro/useIntroSeen'
import { useInviteLabel } from './hooks/useInviteLabel'
import { ListPage } from './features/guest/ListPage'
import { PrivacyPage } from './features/guest/PrivacyPage'

// O painel é usado por 2 pessoas: fica fora do pacote que os convidados baixam.
const AdminLayout = lazy(() => import('./features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const DashboardPage = lazy(() => import('./features/admin/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const NewItemsPage = lazy(() => import('./features/admin/NewItemsPage').then((m) => ({ default: m.NewItemsPage })))
const ItemsPage = lazy(() => import('./features/admin/ItemsPage').then((m) => ({ default: m.ItemsPage })))
const Login = lazy(() => import('./features/admin/Login').then((m) => ({ default: m.Login })))
const ReservationsPage = lazy(() => import('./features/admin/ReservationsPage').then((m) => ({ default: m.ReservationsPage })))
const InvitesPage = lazy(() => import('./features/admin/InvitesPage').then((m) => ({ default: m.InvitesPage })))

function Home() {
  const [seen, markSeen] = useIntroSeen()
  // 'first': a abertura da primeira visita; 'replay': o convidado voltou ao início (a lista fica montada por baixo e preserva o estado)
  const [intro, setIntro] = useState<'first' | 'replay' | null>(seen ? null : 'first')
  // Link de convite (/c/<código>): o texto do envelope vem do banco; a abertura espera a resposta para não trocar "você" por outro texto no meio.
  const { code } = useParams()
  const invite = useInviteLabel(code)
  const guest = invite.label || readGuest(window.location.search)
  return (
    <>
      {seen && (
        <div inert={intro === 'replay' ? true : undefined}>
          <ListPage onReplay={() => setIntro('replay')} />
        </div>
      )}
      <AnimatePresence>
        {intro && invite.ready && (
          <Intro
            key={intro}
            guest={guest}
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

export default function App() {
  return (
    <Suspense fallback={<p role="status" className="admin-loading">Carregando…</p>}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/c/:code" element={<Home />} />
      <Route path="/privacidade" element={<PrivacyPage />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="itens" element={<ItemsPage />} />
        <Route path="novo" element={<NewItemsPage />} />
        <Route path="importar" element={<Navigate to="/admin/novo" replace />} />
        <Route path="reservas" element={<ReservationsPage />} />
        <Route path="convites" element={<InvitesPage />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
