import type { IconType } from 'react-icons'
import { FaBoxOpen, FaEnvelope, FaGift, FaHouse, FaLock, FaPlus } from 'react-icons/fa6'

export type NavItem = { to: string; label: string; hint: string; Icon: IconType; end?: boolean }

/** Áreas do painel: a sidebar, o dock e a gaveta leem esta lista. */
export const NAV: NavItem[] = [
  { to: '/admin', label: 'Visão geral', hint: 'Números e últimas reservas', Icon: FaHouse, end: true },
  { to: '/admin/itens', label: 'Itens', hint: 'Presentes da lista', Icon: FaBoxOpen },
  { to: '/admin/novo', label: 'Novo item', hint: 'Cadastrar presentes na lista', Icon: FaPlus },
  { to: '/admin/reservas', label: 'Reservas', hint: 'Quem escolheu o quê', Icon: FaGift },
  { to: '/admin/convites', label: 'Convites', hint: 'Links com o nome de cada convidado', Icon: FaEnvelope },
  { to: '/admin/senha', label: 'Senha', hint: 'Trocar a senha de acesso', Icon: FaLock },
]
