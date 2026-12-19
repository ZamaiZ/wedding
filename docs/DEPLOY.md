# Publicação em produção (Supabase remoto + Vercel)

Este guia leva o site do ambiente local para produção. Nada aqui foi executado ainda: criar projeto, domínio e chaves exige as contas dos noivos (ou de quem for o dono do projeto).

## O que você precisa ter antes

1. Conta no Supabase e conta na Vercel (ambas têm plano gratuito suficiente para este site).
2. Os dois e-mails reais dos noivos que terão acesso ao painel.
3. O e-mail ou telefone de contato dos noivos que aparece na mensagem de agradecimento (hoje é `contato@example.com`, em `src/config/site.ts`).
4. Decisão sobre o domínio. Sem domínio próprio, a Vercel entrega um endereço `*.vercel.app`, que funciona normalmente.

## 1. Supabase remoto

1. Crie um projeto novo em https://supabase.com/dashboard (região São Paulo reduz a latência). Guarde a senha do banco.
2. No terminal, dentro do repositório:

   ```powershell
   pnpm exec supabase login
   pnpm exec supabase link --project-ref SEU_PROJECT_REF
   pnpm exec supabase db push
   ```

   O `db push` aplica todas as migrações em `supabase/migrations` (tabelas, RLS, funções, broadcast em tempo real, bucket de imagens e a confirmação de presença).
3. Em **Authentication → Sign In / Providers → Email**: deixe o provedor ligado e **desligue "Allow new users to sign up"**. Isso impede que qualquer pessoa crie conta.
4. Em **Authentication → URL Configuration**: defina *Site URL* como o endereço final do site e adicione em *Redirect URLs* exatamente `https://SEU-DOMINIO/admin`. A lista é de endereços exatos; sem isso o link de login não funciona.
5. Em **Authentication → SMTP Settings**, configure um servidor de e-mail próprio (Resend, Brevo, etc.). O remetente padrão do Supabase tem limite muito baixo de e-mails por hora e pode atrasar o link de login dos noivos.
6. Crie os dois usuários administradores em **Authentication → Users → Add user → Create new user**, marcando "Auto Confirm User". Use os e-mails reais.
7. No **SQL Editor**, autorize esses e-mails (troque pelos reais, em minúsculas):

   ```sql
   insert into public.admins (email) values ('noivo@exemplo.com'), ('noiva@exemplo.com');
   ```

   O arquivo `supabase/seed.sql` só roda em ambiente local e insere um e-mail de teste; ele não vai para produção.
8. Em **Project Settings → API**, copie: *Project URL*, chave *anon* e chave *service_role*. A `service_role` é secreta: só vai para a Vercel, nunca para o código nem para o navegador.

## 2. Vercel

1. Importe o repositório `ZamaiZ/wedding` (branch `master`). O framework é detectado como Vite; build `pnpm build`, saída `dist`.
2. Em **Settings → Environment Variables** (ambiente Production), cadastre:

   | Variável | Valor |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Project URL |
   | `VITE_SUPABASE_ANON_KEY` | chave anon |
   | `SUPABASE_URL` | Project URL |
   | `SUPABASE_ANON_KEY` | chave anon |
   | `SUPABASE_SERVICE_ROLE_KEY` | chave service_role (secreta) |
   | `CRON_SECRET` | uma string aleatória longa; a Vercel a envia ao cron de manutenção |

3. Faça o deploy. O arquivo `vercel.json` já define os cabeçalhos de segurança (CSP, HSTS, etc.), a reescrita para o app de página única e o cron diário `/api/keepalive`.
4. Se a CSP bloquear algo ao usar um domínio de imagens diferente de `*.supabase.co`, ajuste `img-src` em `vercel.json`. As imagens dos produtos são copiadas para o Storage do Supabase na importação, então isso não deveria ser necessário.

## 3. Teste de fumaça (faça com calma, antes de divulgar)

1. Abra o site em uma janela anônima: a abertura animada toca, o botão "Pular" funciona, a lista aparece (vazia até haver itens).
2. Entre em `/admin/login` com um e-mail de administrador, abra o link recebido e confirme que o painel abre. Tente com um e-mail qualquer: deve aparecer a mesma mensagem genérica e nenhum e-mail chegar.
3. Em "Importar links", cole 2 ou 3 links de lojas reais, revise e publique.
4. Em outro navegador (ou celular), reserve um item como convidado. Confira: tela de agradecimento, item some da lista de outro convidado aberto ao mesmo tempo, reserva aparece em "Reservas" no painel.
5. Em "Reservas", use "Liberar item" e confirme que o item volta para a lista.
6. Apague os itens e reservas de teste (painel de itens; reservas somem junto com o item).
7. Rode `pnpm audit --prod` e `pnpm build` localmente antes de cada publicação importante.

## 4. Manutenção

- **Pausa por inatividade:** o plano gratuito do Supabase pausa projetos sem uso por cerca de 7 dias. O cron `/api/keepalive` faz uma leitura diária para evitar isso. Confirme em **Vercel → Cron Jobs** que ele está ativo.
- **Backup dos dados dos convidados:** antes do casamento, use "Exportar CSV" em Reservas e guarde o arquivo em local seguro.
- **Falhas de importação:** algumas lojas bloqueiam leitura automática. Nesses casos o item aparece como "Falhou" na revisão; preencha título, preço e envie as fotos manualmente.

## 5. Depois do casamento (LGPD)

O site avisa os convidados que os dados são apagados depois do casamento. Cumpra isso:

1. Exporte o CSV das reservas se os noivos quiserem guardar a lista de quem presenteou.
2. No **SQL Editor** do Supabase:

   ```sql
   delete from public.reservations;
   delete from public.items;
   ```

3. Se não houver mais uso, pause ou exclua o projeto Supabase e o projeto na Vercel. Isso remove também o Storage com as imagens.

## 6. WhatsApp nos convites

A migração `0010_invite_phone.sql` adiciona a coluna `phone` aos convites. Aplique-a junto com o deploy (a página de convites lê essa coluna). A mensagem do WhatsApp se edita no painel (Convites → Mensagem do WhatsApp, com `$nome` e `$link`) e fica salva no banco pela migração `0011_app_settings.sql`; o texto padrão está em `src/config/site.ts` (`inviteWhatsapp.message`).

## 7. Confirmação de presença (migrações 0014 a 0017)

O site também recolhe a presença: cada convite é de uma **pessoa** (1 acompanhante) ou de uma **família** (até 5), e só quem confirma que vai vê a lista de presentes.

- `0014_rsvp_schema.sql`: tipo e resposta do convite, tabela `invite_guests` (pessoas do convite), reserva ligada ao convite e à pessoa.
- `0015_rsvp_functions.sql`: `invite_state`, `submit_rsvp` (só o servidor chama) e `admin_set_rsvp` (painel).
- `0016_rsvp_gate.sql`: a lista só abre para quem confirmou. **`reserve_item` muda de assinatura** (recebe o código do convite e a pessoa que dá o presente), então aplique as migrações **junto com o deploy**: o site antigo chama a versão antiga e deixaria de reservar.
- `0017_rsvp_backfill.sql`: liga reservas feitas antes ao convite com o mesmo telefone e marca esses convites como "vai". Reservas sem convite correspondente continuam valendo e aparecem como "sem convite" no painel.

Antes do `db push`, confira no painel (ou no SQL Editor: `select guest_name, guest_phone from reservations where released_at is null`) quais reservas reais já existem, para saber o que a migração 0017 vai ligar. A ordem segura: `db push` e deploy no mesmo momento, depois abrir um link de convite de teste. Para testar localmente, `pnpm test` (precisa do Supabase local rodando) e, no `pnpm dev`, os convites de exemplo do `supabase/seed.sql`: `/c/pessoa0001`, `/c/familia001` e `/c/recusou001`.

## 8. App instalável (PWA)

Há dois apps instaláveis, sem notificações nem modo offline: o dos convidados (abre no link do convite de quem instalou; no Chrome, um aviso para instalar aparece antes do envelope) e o do painel (instale a partir de `/admin`). Os ícones vêm de `node tools/build-pwa-icons.mjs`.

## 9. Reverter uma publicação

Na Vercel, abra **Deployments**, escolha a versão anterior e use "Promote to Production". Migrações de banco não são desfeitas automaticamente: crie uma nova migração para corrigir.
