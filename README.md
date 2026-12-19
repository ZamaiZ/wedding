# Lista de presentes — Davi & Nicoly

Site de lista de presentes e confirmação de presença do casamento (abril de 2027): abertura animada, confirmação "vou / não vou" por convite (pessoa ou família), lista sem categorias com ordenação, reserva por convidados (sem expor quem reservou) e painel dos noivos.

Stack: Vite, React 19, TypeScript, Motion, Supabase (Postgres, Auth, Realtime, Storage), funções serverless da Vercel em `api/`, `react-icons/fa6`.

## Rodando localmente

Requisitos: Node 22+, pnpm 10, Docker Desktop (para o Supabase local).

```powershell
pnpm install
pnpm exec supabase start      # portas 553xx, ver supabase/config.jsonc
pnpm exec supabase status -o env   # URL e chaves locais
```

Crie um `.env.local` com as variáveis de `.env.example` (valores locais do comando acima).

```powershell
pnpm dev          # front e as rotas /api/rsvp, /api/reserve e /api/manifest (precisam das chaves do Supabase local no .env.local)
pnpm test         # testes de unidade e de banco (precisam do Supabase local rodando)
pnpm build
```

## Fluxo do convidado

O link pessoal do convite (`/c/<código>`) abre a animação do envelope e, antes da lista, a pessoa escolhe **Vou** ou **Não vou**. Quem vai informa o nome (família) e quem leva junto (1 em convite de pessoa, até 5 em família) e só então vê a lista; quem não vai pode mudar de ideia quando quiser, e quem foi pode virar "não vou" (o site pergunta se os presentes ficam reservados ou voltam à lista). No painel, **Convites** define o tipo, mostra quem confirmou, recusou ou mudou de ideia e os presentes de cada pessoa. Convites de exemplo no `supabase/seed.sql`: `pessoa0001`, `familia001` e `recusou001`.

## Fotos

Originais em `assets/originals`. `node tools/build-photos.mjs` gera as versões otimizadas em `public/img` (usadas nos quadros da abertura). `tools/photos/` é o pipeline antigo de recorte (não usado mais).

## Textos que os noivos devem revisar

Tudo em `src/config/site.ts`: contato, mensagem de agradecimento e textos da abertura.

## Produção

Veja `docs/DEPLOY.md`. Documentos de projeto: `docs/superpowers/specs` e `docs/superpowers/plans`.
