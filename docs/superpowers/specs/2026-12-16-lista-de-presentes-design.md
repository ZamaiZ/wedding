# Lista de presentes — Davi & Nicoly (design)

Data: 2026-12-16 · Status: aguardando aprovação · Idioma do produto: pt-BR

## 1. Intenção e porquê

Presente de um amigo para o casamento de Davi e Nicoly (abril de 2027). É a "peça de resistência" do presente: uma lista de presentes que seja uma experiência, não um formulário. O convidado recebe um link, vê uma abertura animada com os dois de criança vestidos de noivinhos, e cai em uma lista limpa onde escolhe um item, informa nome, telefone e e-mail, e recebe um agradecimento. Os noivos montam a lista colando links de lojas e veem quem escolheu o quê.

O porquê por trás das decisões: tem que ser **muito bem feito, rápido, seguro e barato de manter**. A emoção vem da abertura e da fluidez; a confiança vem de nada vazar e nada quebrar.

## 2. Objetivos

- G1. Abertura animada de alto nível (referências: envelope com lacre e scroll narrativo do vídeo; polaroids do "Noa & Omer"; paleta e detalhes do "Rafael & Bruna").
- G2. Lista de itens sem categorias, com ordenação: A–Z (padrão), menor preço, maior preço.
- G3. Reserva de item por convidado (nome, telefone, e-mail), atômica, com modal de agradecimento.
- G4. Convidados **nunca** veem itens já reservados nem quem reservou. Item reservado some da lista em tempo real.
- G5. Painel admin para exatamente 2 e-mails (os noivos): cadastrar itens colando links (vários de uma vez), revisar/editar, ver reservas com nome, telefone e e-mail, liberar reserva.
- G6. Extração automática de título, descrição, preço, imagens e vídeo a partir de qualquer link de loja.
- G7. Mobile-first (o link circula por WhatsApp). Rápido de verdade, acessível, respeita `prefers-reduced-motion`.
- G8. Segurança: sem vazamento de dados pessoais, sem exploits conhecidos (SSRF, XSS, IDOR, spam de reservas).
- G9. Custo ~zero (planos gratuitos), sem código de pagamento.

## 3. Não-objetivos

- Pagamento, checkout, links de compra ou sugestão de lojas para o convidado.
- Categorias, busca, filtros além da ordenação.
- Contas de convidados, login de convidado.
- RSVP, recados, padrinhos, mapa, cronograma (o escopo é só a lista).
- Outros idiomas.
- Editar textos pelo painel (o texto de agradecimento fica em arquivo de config, trocável por deploy).

## 4. Anti-objetivos (falha mesmo que "funcione")

- Convidado conseguir ver, por qualquer meio (UI, rede, realtime, API), quem reservou ou o que foi reservado.
- Abertura que trava, demora ou impede de chegar à lista em celular médio.
- Extração que falha em silêncio e publica item com dados errados.
- Dois convidados ficarem com o mesmo item.
- Aparência de "template genérico".

## 5. Restrições

- Stack definida pelo usuário: **Supabase** (banco, auth, realtime, storage) + **Vercel** (hospedagem). Ícones: **react-icons, família Font Awesome 6 (`react-icons/fa6`)**.
- Começa do zero (sem repositório). Pasta de trabalho: `C:\Users\Eduardo Zamai\Documents\wedding`.
- Fotos de origem são scans/fotos de papel (baixa resolução, reflexo, moldura).
- Evento em abril de 2027; o site precisa estar de pé e estável até lá.

## 6. Abordagens consideradas

### 6.1 Como os dois aparecem juntos (escolhido pelo usuário: A + detalhes do C)

- **A. Foto real recortada.** Recorte do Davi e da Nicoly a partir das fotos (ele já de terno bege, ela de vestido branco), compostos lado a lado em cena de papel, com sombra, grão e cor combinando. Camadas separadas permitem animação. Risco: qualidade da fonte.
- **B. Ilustração com rostos em molduras.** Visual mais "convite de luxo", mas exige ilustração que não existe.
- **C. Mistura.** A para os dois juntos, com folhas, laço e corações desenhados em SVG.

**Decisão:** A, com os detalhes em SVG do C. B descartada por depender de arte inexistente.

### 6.2 Arquitetura do app (minha decisão, não discutida)

- **Vite + React + TypeScript (SPA) + funções serverless da Vercel** para o que precisa de segredo (extração de links, reserva com captcha).
- Alternativa: Next.js. Descartada: a lista é pública mas dinâmica e em realtime, não precisa de SSR, e a SPA deixa a abertura animada mais simples e rápida de carregar.

### 6.3 Extração de links (minha decisão)

- **Escolhido:** fetch no servidor, leitura de Open Graph/Twitter cards, JSON-LD `Product` e microdata, com tela de revisão obrigatória antes de publicar. Fallback: o noivo edita ou preenche à mão e sobe imagens.
- Alternativas: serviço pago de scraping (custo, dependência) e LLM para ler HTML (custo, latência). Ficam como upgrade se a taxa de acerto em Mercado Livre, Amazon, Magalu e Fast Shop for baixa nos testes reais.

## 7. Decisões de como (minhas, a validar na leitura)

### 7.1 Experiência do convidado

1. **Abertura** (uma vez por sessão; botão "Pular" sempre visível):
   - Envelope bege com lacre "D&N". Toque/clique quebra o lacre.
   - Duas polaroids caem inclinadas (Davi e Nicoly crianças), legenda manuscrita.
   - Deslizam para o centro e se fundem na cena dos dois de noivinhos.
   - Mensagens entram uma a uma com transições suaves; fecha com "abril de 2027" e botão "Ver a lista".
2. **Lista:** grade de cards (foto, título, preço). Seletor de ordenação (A–Z padrão; menor→maior; maior→menor). Cards entram com animação no scroll. Sem categorias.
3. **Detalhe do item:** modal com fotos/vídeo, título, descrição curta, preço. Botão "Presentear". Sem link de loja.
4. **Reserva:** formulário nome, telefone, e-mail, aceite do aviso de privacidade. Envia. Sucesso: modal de agradecimento (texto genérico em config) com animação leve. O item some da lista.
5. **Conflito:** se outro convidado reservou antes, mensagem amigável ("esse presente acabou de ser escolhido") e a lista se atualiza.
6. Reservas não têm cancelamento pelo convidado. Quem reservou por engano ou desistiu fala com os noivos, que liberam no painel. A confirmação para o convidado mostra o contato dos noivos (a definir, ver seção 11).

### 7.2 Painel admin (`/admin`)

- Login por link mágico (Supabase Auth, OTP por e-mail). Cadastro público desativado. Apenas 2 e-mails em allowlist.
- **Itens:** colar 1 a N links (um por linha, limite 20 por lote) → fila de extração → tela de revisão com cada item editável (título, descrição, preço, imagens, vídeo) → publicar. Editar e excluir itens depois.
- **Reservas:** tabela com item, nome, telefone, e-mail, data. Botão "liberar item" (devolve à lista). Exportar CSV. Link `wa.me` do telefone (conveniência).
- Visão em tempo real (novas reservas aparecem sem recarregar).

### 7.3 Dados (Postgres/Supabase)

- `items`: id, title, description, price_cents, images (array de paths no Storage), video_url, source_url (**só admin**), status (`available` | `reserved`), created_at, updated_at.
- `reservations`: id, item_id, guest_name, guest_phone, guest_email, created_at, released_at. Índice único parcial: no máximo 1 reserva ativa (`released_at is null`) por item.
- `admins`: email (allowlist de 2). Função `is_admin()` usada em todas as policies.
- **RLS ligada em tudo.** Convidado (anon): lê só `items` com `status = 'available'` e **sem** `source_url` (via view ou colunas restritas). Não lê nada de `reservations`. Escrita direta: nenhuma.
- **Reserva atômica:** função SQL `reserve_item(...)` `SECURITY DEFINER` fazendo `update items set status='reserved' where id=$1 and status='available'` e inserindo a reserva na mesma transação; retorna sucesso/conflito. Chamada somente pela função serverless depois de validar captcha e entrada: `EXECUTE` revogado de `anon` e `authenticated`, para que ninguém contorne o captcha chamando a RPC direto. Itens sem preço vão para o fim nas ordenações por preço (minha decisão).

### 7.4 Realtime sem vazamento

- Convidados escutam um canal **Broadcast** público que carrega apenas `{item_id, status}` (disparado por trigger no banco). Não usar `postgres_changes` em tabela com dados de reserva para anon.
- Admin assina com autenticação e recebe o necessário para o painel.
- Ao reservar, o item some nos outros clientes em ~1 s.

### 7.5 Extração de links (`/api/extract`, só admin)

- Exige JWT válido de admin. Rate limit.
- **Proteção SSRF:** só `http/https`; resolver DNS e bloquear IPs privados, loopback, link-local e metadata (169.254.x); revalidar a cada redirect (máx. 3); timeout curto; limite de tamanho da resposta; User-Agent identificado.
- Parser: Open Graph, Twitter card, JSON-LD `Product`/`Offer`, microdata, `<title>`, `<meta description>`. Preço é o campo menos confiável: sempre exibido para confirmação.
- Imagens: baixar, validar tipo e tamanho, otimizar (WebP/AVIF) e **re-hospedar no Supabase Storage** (hotlink quebra e bloqueia). Vídeo: guardar URL do player quando existir (opcional, baixa prioridade).
- Processar o lote em paralelo limitado; mostrar progresso e falhas por link, sem derrubar o lote.

### 7.6 Segurança

- Chaves de serviço só no servidor; cliente usa apenas a anon key.
- Validação de entrada com schema (zod) no cliente **e** no servidor; telefone normalizado (BR); e-mail validado.
- Cloudflare Turnstile (gratuito) + honeypot + rate limit por IP na reserva. Impede alguém de "reservar tudo".
- Cabeçalhos via `vercel.json`: CSP restrita, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`.
- Texto vindo de lojas é tratado como não confiável: sempre escapado, nunca como HTML.
- Sem PII em logs. Dependências travadas e auditadas.
- **LGPD:** aviso curto de privacidade na reserva (quem coleta, para quê, só os noivos acessam), página `/privacidade`, e remoção dos dados de reserva após o evento (a combinar).
- Testes de RLS provando que anon não lê `reservations` nem `source_url`.

### 7.7 Pipeline das fotos (etapa única, fora do app)

- Entrada: melhor arquivo possível das duas fotos (ideal: scan ou foto sem moldura/reflexo).
- Restauração e ampliação (ferramentas locais de super-resolução e restauração facial), recorte (remoção de fundo), correção de cor e grão para as duas combinarem, exportação em camadas PNG/WebP com transparência.
- Resultado: dois recortes + versões para polaroid, versionados em `assets/`. Você aprova o resultado visual antes de entrar no app.

### 7.8 Visual

- Paleta: creme, bege, caramelo e verde-oliva discreto. Textura de papel, grão sutil.
- Tipografia: serifa elegante para títulos e corpo; script para nomes e destaques; legenda manuscrita nas polaroids. Escolha final fica com o construtor, sujeita à sua aprovação em mockup.
- Ícones: `react-icons/fa6` (Font Awesome 6).
- Animação: Motion (Framer Motion) para UI e entradas; GSAP ScrollTrigger apenas se o scroll narrativo precisar. Tudo respeitando `prefers-reduced-motion`.

### 7.9 Performance e qualidade (metas)

- Primeira pintura útil rápida em 4G; pré-carregar só o necessário da abertura; imagens em WebP/AVIF com tamanhos responsivos e `lazy`.
- Abertura nunca bloqueia: botão "Pular" desde o primeiro frame.
- 60 fps em celular intermediário (animar `transform`/`opacity`).
- Acessibilidade: foco visível, navegação por teclado, contraste AA, textos alternativos, modais com foco preso.

### 7.10 Testes

- Unitários: parsers de extração (com HTMLs reais salvos de cada loja) e validações.
- Banco: testes de RLS e teste de concorrência da `reserve_item` (N reservas simultâneas, exatamente 1 vence).
- E2E (Playwright): fluxo do convidado em viewport mobile e desktop; fluxo admin; conflito de reserva.
- Auditoria de acessibilidade e Lighthouse antes do lançamento.

### 7.11 Marcos (ordem sugerida)

- M0. Pipeline das fotos + mockup visual aprovado.
- M1. Repositório, Supabase (schema, RLS, auth), deploy na Vercel.
- M2. Lista, ordenação, reserva atômica, realtime, modal de agradecimento.
- M3. Painel admin e extração de links em lote.
- M4. Abertura animada e polimento das animações.
- M5. Segurança, performance, acessibilidade e QA em aparelhos reais.

### 7.12 Operação e custos

- Supabase Free e Vercel Hobby, Turnstile gratuito. **Atenção:** projetos Supabase Free pausam após cerca de 7 dias sem atividade. Antes de divulgar o link, ativar monitoramento/ping ou migrar para um plano pago por alguns meses.
- Domínio próprio opcional (ex.: `davieNicoly.com.br`); começa em `*.vercel.app`.

## 8. Premissas (minhas; corrija se erradas)

- Cada item é único (1 unidade, 1 convidado). Sem "cotas" nem quantidade.
- O Davi é o menino de terno bege; a Nicoly é a menina de vestido branco.
- Data exata do casamento não aparece além de "abril de 2027" (configurável).
- O link único circula por WhatsApp; não há lista de convidados fechada.

## 9. O que fica com o construtor

Estrutura de componentes, escolha de fontes e bibliotecas auxiliares, coreografia exata da abertura (sujeita a mockup), esquema fino do banco (nomes, índices), estratégia de cache, textos de microcopy, layout do painel.

## 10. Fora da etapa de design (para depois)

Criar repositório e projetos Supabase/Vercel (precisam das contas do usuário), página de privacidade final, texto final de agradecimento.

## 11. Perguntas abertas para o usuário

1. Os 2 e-mails dos noivos para a allowlist do admin.
2. Contato dos noivos para constar na confirmação (WhatsApp ou e-mail).
3. Melhores arquivos das duas fotos (sem moldura/reflexo, se possível).
4. Cada item é de 1 unidade mesmo? (Premissa da seção 8.)
5. Domínio próprio ou `vercel.app` no início?
6. Retenção: apagar dados de reserva quando, após o casamento?
