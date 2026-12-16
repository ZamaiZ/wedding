# Lista de presentes — Davi & Nicoly

Site de lista de presentes do casamento (abril de 2027): abertura animada, lista sem categorias com ordenação, reserva por convidados (sem expor quem reservou) e painel dos noivos.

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
pnpm dev          # só o front; reserva e importação (api/) só funcionam no deploy da Vercel
pnpm build
```

## Fotos

Originais em `assets/originals`. `node tools/build-photos.mjs` gera as versões otimizadas em `public/img` (usadas nos quadros da abertura). `tools/photos/` é o pipeline antigo de recorte (não usado mais).

## Textos que os noivos devem revisar

Tudo em `src/config/site.ts`: contato, mensagem de agradecimento e textos da abertura.

## Produção

Veja `docs/DEPLOY.md`. Documentos de projeto: `docs/superpowers/specs` e `docs/superpowers/plans`.
