export const siteConfig = {
  couple: { a: 'Davi', b: 'Nicoly' },
  dateLabel: 'abril de 2027',
  // Contato mostrado ao convidado após reservar (definir com os noivos).
  contact: { label: 'Fale com os noivos', href: 'mailto:contato@example.com' },
  // Texto genérico de agradecimento; trocar pelo texto final dos noivos.
  thanks: {
    title: 'Muito obrigado!',
    body: 'Deus abençoe você. Sua presença e seu carinho fazem parte da nossa história. Estamos muito felizes por ter você nesse momento tão especial.',
  },
  // Textos da abertura animada (editar aqui; sem mexer na animação).
  // O envelope diz "Para: {texto}" com o texto do convite (link /c/<código>, criado no painel); sem texto, usa `guestFallback`.
  intro: {
    to: 'Para:',
    guestFallback: 'você',
    hint: 'Toque no lacre para abrir',
    letterKicker: 'Com carinho, convidamos você',
    letterNote: 'Sua presença é o nosso maior presente.',
    story: 'Nossa história',
    list: 'Ver lista de presentes',
    framesDavi: 'Antes de sermos nós…',
    framesNicoly: '…já combinávamos.',
    framesCoupleKicker: 'hoje, vamos nos casar',
    framesNote: 'Se quiser nos presentear, preparamos uma lista com muito carinho.',
    cta: 'Ver a lista de presentes',
    skip: 'Pular',
    back: 'Voltar ao início',
    next: 'Continuar',
  },
  privacyRetentionNote:
    'Seus dados ficam visíveis apenas para os noivos e são apagados depois do casamento.',
} as const
