import type { PwaHead } from '../../hooks/usePwa'

/** O painel é um app instalável à parte (ícone escuro, abre em /admin). */
export const ADMIN_PWA: PwaHead = { manifest: '/admin.webmanifest', icon: '/img/pwa/admin-apple-touch-180.png', title: 'Admin', themeColor: '#2b2a28' }
