import type { IconType } from 'react-icons'
import { FaBoxOpen, FaEnvelope, FaHouse } from 'react-icons/fa6'

export type NavItem = { to: string; label: string; hint: string; Icon: IconType; end?: boolean }

/** Áreas do painel: a sidebar e a barra do celular leem esta lista. */
export const NAV: NavItem[] = [
  { to: '/admin', label: 'Visão geral', hint: 'Números e últimas reservas', Icon: FaHouse, end: true },
  { to: '/admin/itens', label: 'Itens', hint: 'Presentes e reservas', Icon: FaBoxOpen },
  { to: '/admin/convites', label: 'Convites', hint: 'Links e presenças dos convidados', Icon: FaEnvelope },
]
