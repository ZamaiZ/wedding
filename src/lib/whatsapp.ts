import { siteConfig } from '../config/site'

/** Variáveis aceitas no texto da mensagem. */
export const MESSAGE_VARS = ['$nome', '$link'] as const

export const DEFAULT_INVITE_MESSAGE: string = siteConfig.inviteWhatsapp.message
export const MAX_MESSAGE = 1000

/** Preenche $nome e $link no texto (função como substituto: "$&" e afins no texto do usuário não têm significado especial). */
export function inviteMessage(template: string, name: string, link: string): string {
  return template.replace(/\$nome/g, () => name).replace(/\$link/g, () => link)
}

/** Link do WhatsApp (wa.me) com a mensagem pronta. `phone` já vem sem máscara e com 55. */
export function whatsappUrl(template: string, phone: string, name: string, link: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(inviteMessage(template, name, link))}`
}
