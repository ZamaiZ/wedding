import { useCallback, useState } from 'react'
import { FaCopy, FaWhatsapp } from 'react-icons/fa6'
import { useLongPress } from '../../hooks/useLongPress'
import { PasteMenu } from './PasteMenu'

type Props = { name: string; href: string; onCopy: () => Promise<boolean> }

const LABELS = {
  idle: ['Copiar link do WhatsApp', 'Em vez de abrir a conversa'],
  ok: ['Link copiado', 'Pronto para colar'],
  empty: ['Não foi possível copiar', 'Tente de novo'],
} satisfies Record<string, [string, string]>

/** Botão do WhatsApp do convite: toque abre a conversa em nova aba; segurar (ou botão direito) abre o menu para copiar o link. */
export function WhatsappAction({ name, href, onCopy }: Props) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const { handlers, guardClick } = useLongPress((x, y) => setMenu({ x, y }))
  const close = useCallback(() => setMenu(null), [])

  return (
    <>
      <a
        {...handlers}
        className="icon-btn is-whats wa-action"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Enviar o convite de ${name} pelo WhatsApp (abre em nova aba). Segure para copiar o link.`}
        title="Enviar pelo WhatsApp · segure para copiar o link"
        onClick={guardClick}
      >
        <FaWhatsapp aria-hidden="true" />
      </a>
      {menu && <PasteMenu x={menu.x} y={menu.y} Icon={FaCopy} labels={LABELS} aria="Ações do link do WhatsApp" onPaste={onCopy} onClose={close} />}
    </>
  )
}
