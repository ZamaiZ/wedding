import { AnimatePresence } from 'motion/react'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Intro } from './features/intro/Intro'
import { useIntroSeen } from './features/intro/useIntroSeen'
import { ListPage } from './features/guest/ListPage'
import { PrivacyPage } from './features/guest/PrivacyPage'

// O painel é usado por 2 pessoas: fica fora do pacote que os convidados baixam.
const AdminLayout = lazy(() => import('./features/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })))
const ImportPage = lazy(() => import('./features/admin/ImportPage').then((m) => ({ default: m.ImportPage })))
const ItemsPage = lazy(() => import('./features/admin/ItemsPage').then((m) => ({ default: m.ItemsPage })))
const Login = lazy(() => import('./features/admin/Login').then((m) => ({ default: m.Login })))
const ReservationsPage = lazy(() => import('./features/admin/ReservationsPage').then((m) => ({ default: m.ReservationsPage })))

function Home() {
  const [seen, markSeen] = useIntroSeen()
  return (
    <>
      {seen && <ListPage />}
      <AnimatePresence>{!seen && <Intro key="intro" onDone={markSeen} />}</AnimatePresence>
    </>
  )
}

export default function App() {
  return (
    <Suspense fallback={<p role="status" className="admin-loading">Carregando…</p>}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/privacidade" element={<PrivacyPage />} />
      <Route path="/admin/login" element={<Login />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="itens" replace />} />
        <Route path="itens" element={<ItemsPage />} />
        <Route path="importar" element={<ImportPage />} />
        <Route path="reservas" element={<ReservationsPage />} />
      </Route>
    </Routes>
    </Suspense>
  )
}
