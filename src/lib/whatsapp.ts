import { siteConfig } from '../config/site'

/** Texto da mensagem: troca {nome} e {link} em `siteConfig.inviteWhatsapp.message`. */
export function inviteMessage(name: string, link: string): string {
  return siteConfig.inviteWhatsapp.message.replaceAll('{nome}', name).replaceAll('{link}', link)
}

/** Link do WhatsApp (wa.me) com a mensagem pronta. `phone` já vem sem máscara e com 55. */
export function whatsappUrl(phone: string, name: string, link: string): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(inviteMessage(name, link))}`
}
