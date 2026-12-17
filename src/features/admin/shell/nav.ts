import type { IconType } from 'react-icons'
import { FaBoxOpen, FaGift, FaHouse, FaLink } from 'react-icons/fa6'

export type NavItem = { to: string; label: string; hint: string; Icon: IconType; end?: boolean }

/** Áreas do painel: a sidebar, o dock e a gaveta leem esta lista. */
export const NAV: NavItem[] = [
  { to: '/admin', label: 'Visão geral', hint: 'Números e últimas reservas', Icon: FaHouse, end: true },
  { to: '/admin/itens', label: 'Itens', hint: 'Presentes da lista', Icon: FaBoxOpen },
  { to: '/admin/importar', label: 'Importar links', hint: 'Adicionar presentes por link', Icon: FaLink },
  { to: '/admin/reservas', label: 'Reservas', hint: 'Quem escolheu o quê', Icon: FaGift },
]
