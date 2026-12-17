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
  // Página de acesso: aparece sem link de convite, com link inválido ou sem conexão (editar aqui; sem mexer na animação).
  access: {
    kicker: 'Convite pessoal',
    // sem link
    title: 'Acesse pelo link do seu convite',
    body: 'Cada convite tem um link só seu. Abra a mensagem em que o enviamos e toque nele.',
    note: 'Ainda não recebeu? Aguarde: em breve ele chega até você.',
    // link com código que não existe
    invalidTitle: 'Esse link não está valendo',
    invalidBody: 'Confira se ele foi copiado por inteiro. Se continuar assim, fale com os noivos.',
    // sem conexão
    offlineTitle: 'Não conseguimos abrir agora',
    offlineBody: 'Verifique sua conexão e tente de novo.',
    retry: 'Tentar de novo',
    checking: 'Abrindo o seu convite',
  },
  // Mensagem padrão do WhatsApp em /admin/convites (o painel permite editar; isto é o texto de partida). $nome = texto do convite, $link = link de acesso.
  inviteWhatsapp: {
    message: 'Olá, $nome. Estamos muito felizes em lhe convidar e aqui está seu link de acesso: $link',
  },
  // Convite para instalar o app (só aparece no Chrome, antes do envelope).
  install: {
    appName: 'Presentes',
    title: 'Instale o nosso app',
    body: 'Deixe a lista de presentes na tela inicial do seu celular e abra com um toque, sempre que quiser.',
    cta: 'Instalar o app',
    // Instalação animada (22 s): títulos por etapa, lista de etapas e aviso para não sair da tela.
    installSeconds: 12,
    stageTitles: ['Baixando o app', 'Instalando', 'Preparando tudo', 'Finalizando'],
    stageLabels: ['Baixar', 'Instalar', 'Preparar'],
    installingBody: 'Só mais alguns instantes. Estamos deixando tudo pronto para você.',
    keepOpen: 'Guarde o celular e não feche esta tela até terminar.',
    doneTitle: 'Aplicativo instalado!',
    doneBody: 'Pode ir para a tela inicial do seu celular e abrir o aplicativo. Você vai encontrá-lo por lá, certinho.',
  },
  privacyRetentionNote:
    'Seus dados ficam visíveis apenas para os noivos e são apagados depois do casamento.',
} as const
