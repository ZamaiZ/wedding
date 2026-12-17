import { usePwa } from '../../hooks/usePwa'
import { ADMIN_PWA } from './pwa'
import { Guard } from './Guard'
import { AdminShell } from './shell/AdminShell'
import './admin.css'

export function AdminLayout() {
  usePwa(ADMIN_PWA)
  return (
    <Guard>
      <AdminShell />
    </Guard>
  )
}
