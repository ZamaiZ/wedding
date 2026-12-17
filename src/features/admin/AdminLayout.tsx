import { Guard } from './Guard'
import { AdminShell } from './shell/AdminShell'
import './admin.css'

export function AdminLayout() {
  return (
    <Guard>
      <AdminShell />
    </Guard>
  )
}
