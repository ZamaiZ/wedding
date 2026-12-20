import { usePwa } from '../../hooks/usePwa'
import { useAdminThemeHost } from './theme/useAdminTheme'
import { ADMIN_PWA } from './pwa'
import { Guard } from './Guard'
import { AdminShell } from './shell/AdminShell'
import './admin.css'
import './admin-premium.css'

export function AdminLayout() {
  usePwa(ADMIN_PWA)
  useAdminThemeHost()
  return (
    <Guard>
      <AdminShell />
    </Guard>
  )
}
