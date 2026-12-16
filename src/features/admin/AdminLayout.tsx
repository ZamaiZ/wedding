import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { FaArrowRightFromBracket, FaBoxOpen, FaGift, FaLink } from 'react-icons/fa6'
import { supabase } from '../../lib/supabase'
import { Guard } from './Guard'
import './admin.css'

export function AdminLayout() {
  const navigate = useNavigate()
  return (
    <Guard>
      <div className="admin">
        <header className="admin-bar">
          <strong>Painel dos noivos</strong>
          <nav aria-label="Seções">
            <NavLink to="/admin/itens"><FaBoxOpen aria-hidden="true" /> Itens</NavLink>
            <NavLink to="/admin/importar"><FaLink aria-hidden="true" /> Importar links</NavLink>
            <NavLink to="/admin/reservas"><FaGift aria-hidden="true" /> Reservas</NavLink>
          </nav>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={async () => {
              await supabase.auth.signOut()
              navigate('/admin/login')
            }}
          >
            <FaArrowRightFromBracket aria-hidden="true" /> Sair
          </button>
        </header>
        <div className="admin-body">
          <Outlet />
        </div>
      </div>
    </Guard>
  )
}
