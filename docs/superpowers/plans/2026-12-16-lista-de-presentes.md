# Lista de presentes Davi & Nicoly — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Site pt-BR de lista de presentes com abertura animada, reserva atômica por convidado, painel admin para 2 e-mails e importação de itens por links de lojas.

**Architecture:** SPA Vite + React + TypeScript na Vercel. Supabase cuida de Postgres (RLS em tudo), Auth (link mágico, cadastro desligado), Realtime (Broadcast sem dados pessoais) e Storage. Funções serverless da Vercel (`api/`) fazem o que exige segredo: extração de links (admin) e reserva (captcha + rate limit + RPC).

**Tech Stack:** React 18, TypeScript, Vite, react-router-dom, Motion, `react-icons/fa6`, zod, `@supabase/supabase-js`, sharp, Vitest, Testing Library, Playwright, Supabase CLI (Docker), Python (rembg + realesrgan-ncnn-vulkan) só para as fotos.

**Spec:** `docs/superpowers/specs/2026-12-16-lista-de-presentes-design.md`

## Global Constraints

- Idioma do produto: pt-BR apenas. Ícones: somente `react-icons/fa6`.
- Sem categorias; ordenações: A–Z (padrão), menor preço, maior preço. Itens sem preço vão ao fim nas ordenações por preço.
- Convidado nunca vê item reservado nem quem reservou, em UI, rede, realtime ou API. Convidado nunca vê `source_url`.
- Nenhum link de loja ou sugestão de loja para o convidado.
- RLS ligada em todas as tabelas. Chave de serviço só em `api/`. Cliente usa só a anon key.
- `reserve_item` com `EXECUTE` revogado de `anon` e `authenticated`; só a função serverless chama.
- Admin: exatamente 2 e-mails em `admins`; cadastro público desativado.
- Extração: lote ≤ 20 links, ≤ 3 redirects, só `http/https`, SSRF bloqueado (IPs privados, loopback, link-local, metadata), imagens re-hospedadas no Storage.
- Realtime: canal Broadcast público com payload apenas `{item_id, status}`.
- Segurança: Turnstile + honeypot + rate limit na reserva; CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`; texto de lojas sempre escapado; sem PII em logs.
- Animação: `transform`/`opacity`, respeitar `prefers-reduced-motion`, botão "Pular" desde o primeiro frame.
- Acessibilidade: contraste AA, teclado, foco visível, modais com foco preso.
- Paleta: creme, bege, caramelo, verde-oliva discreto. Fontes self-hosted (`@fontsource`).
- Commits terminam com a linha `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Loja devolve página de bloqueio/captcha (HTML sem produto): item sai como `failed`/`partial` e não publica sem edição manual (Task 6, 7, 13).
2. Preço em formatos "1.299,90", "1299.90", "R$ 1.299" e ausente: parse correto ou `null`, sem erro de centavos (Task 6).
3. Aba em segundo plano ou rede caída: ao voltar/reconectar a lista refaz o fetch e não mostra item já reservado (Task 9).
4. Duplo clique/duplo envio do formulário de reserva: uma única requisição, sem reserva duplicada (Task 11).
5. Lista vazia (nada cadastrado ou tudo reservado): estado vazio acolhedor, sem tela quebrada (Task 10).

---

## Estrutura de arquivos

```
assets/originals/            fotos de origem (não vai ao bundle)
tools/photos/process.py      restauração + recorte
public/img/                  davi.webp, Nicoly.webp (recortes), textura de papel
src/config/site.ts           nomes, data, contato, textos de agradecimento
src/types.ts                 tipos compartilhados
src/lib/{sort,format,phone,schemas,api,supabase}.ts
src/hooks/useAvailableItems.ts
src/features/guest/          ListPage, ItemCard, ItemModal, ReserveForm, ThanksModal, SortSelect
src/features/intro/          Intro + cenas
src/features/admin/          Login, Guard, ImportPage, ItemsPage, ReservationsPage
api/_lib/{ssrf,parse,images,auth,ratelimit,turnstile,env}.ts
api/extract.ts, api/reserve.ts
supabase/migrations/000{1..5}_*.sql, supabase/config.toml
tests/{unit,api,db,e2e}/
vercel.json
```

---

### Task 1: Pipeline das fotos (recorte e restauração)

**Files:**
- Create: `tools/photos/process.py`, `tools/photos/requirements.txt`, `tools/photos/test_process.py`
- Create: `assets/originals/` (copiar as duas fotos), `public/img/davi.webp`, `public/img/nicole.webp`

**Interfaces:**
- Produces: `process(src: Path, out: Path, *, scale: int = 4) -> None` gera WebP com alpha. `public/img/davi.webp` e `public/img/nicole.webp`, fundo transparente, altura ≥ 1200 px.

- [ ] **Step 1: Teste que falha** em `test_process.py`: `test_output_has_alpha_and_size` (modo `RGBA`, altura ≥ 1200) e `test_corners_transparent` (pixels dos 4 cantos com alpha == 0) rodando `process` na foto do Davi.
- [ ] **Step 2: Rodar** `pytest tools/photos -v`. Esperado: FAIL (`process` inexistente).
- [ ] **Step 3: Implementar `process`**: restauração/ampliação com `realesrgan-ncnn-vulkan` (binário, sem torch), recorte com `rembg` (modelo `isnet-general-use`), limpeza de bordas (erosão de 1 px + feather de 1 px), saída WebP qualidade 90.
- [ ] **Step 4: Rodar** `pytest tools/photos -v`. Esperado: PASS.
- [ ] **Step 5: Gerar os dois recortes e uma prévia** `tools/photos/preview.png` (os dois lado a lado sobre fundo creme). **Parar e mostrar ao usuário**: se a foto da Nicoly (moldura/reflexo) não sair boa, pedir arquivo melhor antes de seguir para a Task 15.
- [ ] **Step 6: Commit** `feat(photos): pipeline de recorte e restauração`.

### Task 2: Scaffold do app

**Files:**
- Create: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/config/site.ts`, `src/types.ts`, `vercel.json`, `.env.example`, `.gitignore`
- Test: `tests/unit/App.test.tsx`

**Interfaces:**
- Produces: `siteConfig: { couple: { a: 'Davi'; b: 'Nicoly' }; dateLabel: 'abril de 2027'; contact: { label: string; href: string }; thanks: { title: string; body: string }; privacyRetentionNote: string }`.
- Produces tipos em `src/types.ts`: `PublicItem { id: string; title: string; description: string | null; price_cents: number | null; images: string[]; video_url: string | null }`, `SortMode = 'az' | 'price-asc' | 'price-desc'`, `ReservationInput { itemId: string; name: string; phone: string; email: string; consent: true; turnstileToken: string; website?: string }`, `ReserveResult = { ok: true } | { ok: false; reason: 'conflict' | 'invalid' | 'captcha' | 'rate_limited' | 'error' }`, `ExtractedItem { sourceUrl: string; status: 'ok' | 'partial' | 'failed'; title: string | null; description: string | null; priceCents: number | null; images: string[]; videoUrl: string | null; error?: string }`.

- [ ] **Step 1: Teste que falha**: `renders couple names` — `render(<App/>)` mostra texto "Davi" e "Nicoly".
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/App.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Scaffold** (`git init`, Vite react-ts, dependências do Tech Stack, `.env.example` com `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_TURNSTILE_SITE_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`). `App.tsx` com `react-router-dom`: rotas `/`, `/admin/*`, `/privacidade`. `vercel.json` com cabeçalhos: CSP (`default-src 'self'`; `script-src 'self' https://challenges.cloudflare.com`; `frame-src https://challenges.cloudflare.com`; `connect-src 'self' https://*.supabase.co wss://*.supabase.co`; `img-src 'self' data: https://*.supabase.co`; `style-src 'self' 'unsafe-inline'`; `frame-ancestors 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, e rewrite SPA que não captura `/api`.
- [ ] **Step 4: Rodar** o teste e `npm run build`. Esperado: PASS e build sem erro.
- [ ] **Step 5: Commit** `chore: scaffold vite react ts`.

### Task 3: Banco, RLS, reserva atômica e broadcast

**Files:**
- Create: `supabase/config.toml` (com `[auth] enable_signup = false`), `supabase/migrations/0001_schema.sql`, `0002_rls.sql`, `0003_functions.sql`, `0004_broadcast.sql`, `0005_storage.sql`, `supabase/seed.sql`
- Test: `tests/db/rls.test.ts`, `tests/db/reserve.test.ts`, `tests/db/helpers.ts`

**Interfaces:**
- Produces tabelas: `items(id uuid pk, title text not null, description text, price_cents int, images text[] not null default '{}', video_url text, source_url text, status text check in ('available','reserved') default 'available', created_at, updated_at)`; `reservations(id, item_id fk, guest_name, guest_phone, guest_email, created_at, released_at)` com índice único parcial `(item_id) where released_at is null`; `admins(email text pk)`; `rate_limits(key text, window_start timestamptz, count int)`.
- Produces: view `public_items` (id, title, description, price_cents, images, video_url; só `status='available'`; `GRANT SELECT` a `anon`). Função `is_admin() returns boolean`. RPC `reserve_item(p_item_id uuid, p_name text, p_phone text, p_email text) returns text` (`'ok'|'conflict'`, `SECURITY DEFINER`, `EXECUTE` só `service_role`). RPC `release_reservation(p_item_id uuid) returns void` (exige `is_admin()`). `hit_rate_limit(p_key text, p_limit int, p_window_seconds int) returns boolean` (só `service_role`). Trigger em `items` que chama `realtime.send(jsonb_build_object('item_id', id, 'status', status), 'item_changed', 'items', false)` em insert, update de `status` e delete (`status='reserved'` no delete). Bucket público `item-images`, insert/delete só admin.
- Pré-requisito: Docker + `supabase start`.

- [ ] **Step 1: Testes que falham** (`pg` direto no Postgres local, papéis via `set role`):
  - `anon cannot select reservations` e `anon cannot select items` (erro de permissão); `anon select public_items has no source_url column` e lista só itens `available`.
  - `non-admin authenticated cannot select reservations`; `admin can select reservations and items.source_url`.
  - `anon cannot execute reserve_item` e `authenticated cannot execute reserve_item`.
  - `reserve_item concurrently: 20 parallel calls yield exactly 1 'ok' and 19 'conflict'`.
  - `release_reservation makes item available again and allows a new reserve`.
  - `broadcast payload has only item_id and status`: após reservar, a linha em `realtime.messages` com topic `items` não contém name/email/phone.
  - `hit_rate_limit returns false after limit` e `works per key`.
- [ ] **Step 2: Rodar** `npx vitest run tests/db`. Esperado: FAIL.
- [ ] **Step 3: Escrever as migrations** conforme Interfaces. `reserve_item` faz `update items set status='reserved' where id=p_item_id and status='available'`, e só se afetou 1 linha insere a reserva, tudo numa transação. RLS: `items` e `reservations` só `is_admin()`; `admins` sem acesso para anon/authenticated. Seed local com `admin@example.test`.
- [ ] **Step 4: Rodar** `supabase db reset && npx vitest run tests/db`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(db): schema, rls, reserva atômica e broadcast`.

### Task 4: Bibliotecas puras (ordenação, formato, telefone, schemas)

**Files:**
- Create: `src/lib/sort.ts`, `src/lib/format.ts`, `src/lib/phone.ts`, `src/lib/schemas.ts`
- Test: `tests/unit/lib.test.ts`

**Interfaces:**
- Produces: `sortItems(items: PublicItem[], mode: SortMode): PublicItem[]` (não muta; A–Z com `localeCompare('pt-BR', { sensitivity: 'base' })`; preço nulo sempre por último; estável). `formatBRL(cents: number): string`. `normalizePhoneBR(raw: string): string | null` (E.164 `+55…`). `reservationSchema` (zod): `name` 2–100 após trim, `email` válido ≤ 254, `phone` via `normalizePhoneBR`, `consent` literal `true`, `itemId` uuid, `website` deve ser vazio (honeypot).

- [ ] **Step 1: Testes que falham**: `sorts A–Z ignoring accents ("Água" before "Batedeira")`; `price-asc puts null price last`; `price-desc puts null price last`; `does not mutate input`; `formatBRL(129990) === 'R$ 1.299,90'` (normalizando NBSP); `normalizePhoneBR('(11) 99999-8888') === '+5511999998888'`; `accepts +55 and 8-digit landline`; `rejects '123' and letters`; `schema rejects name 'A'`; `schema rejects non-empty website`; `schema trims name and lowercases email`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/lib.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** as quatro funções/schemas em seus arquivos.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(lib): sort, format, phone, schemas`.

### Task 5: `safeFetch` com proteção SSRF

**Files:**
- Create: `api/_lib/ssrf.ts`
- Test: `tests/api/ssrf.test.ts`

**Interfaces:**
- Produces: `isPrivateIp(ip: string): boolean` (IPv4/IPv6: loopback, privados, link-local incl. 169.254.0.0/16, CGNAT 100.64/10, ULA fc00::/7, multicast, não especificado, IPv4 mapeado em IPv6). `assertPublicUrl(raw: string): Promise<{ url: URL; address: string }>` lança `UnsafeUrlError`. `safeFetch(raw: string, opts?: { maxBytes?: number; timeoutMs?: number; maxRedirects?: number }): Promise<{ finalUrl: string; contentType: string; body: Buffer }>` (defaults: 2 MB, 8000 ms, 3).

- [ ] **Step 1: Testes que falham**: `isPrivateIp` para `127.0.0.1`, `10.0.0.1`, `192.168.1.1`, `172.16.0.1`, `169.254.169.254`, `100.64.0.1`, `::1`, `fd00::1`, `::ffff:127.0.0.1` (todos true) e `8.8.8.8`, `1.1.1.1` (false); `rejects ftp:// and file://`; `rejects url with credentials`; `rejects non-80/443 ports`; `rejects host resolving to private ip` (DNS injetado); `revalidates each redirect (public -> 169.254.169.254 is blocked)`; `rejects after 4 redirects`; `aborts body over maxBytes`; `connects to the validated address (DNS rebinding: second lookup returning private ip is not used)`.
- [ ] **Step 2: Rodar** `npx vitest run tests/api/ssrf.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `undici` e `Agent` cujo `connect.lookup` devolve o IP já validado; laço manual de redirects chamando `assertPublicUrl` em cada salto; leitura em stream com corte em `maxBytes`.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): safeFetch com proteção SSRF`.

### Task 6: Parser de produto

**Files:**
- Create: `api/_lib/parse.ts`, `tests/fixtures/html/{og-basic,jsonld-product,jsonld-graph,blocked-captcha,price-formats}.html`
- Test: `tests/api/parse.test.ts`

**Interfaces:**
- Produces: `parseProduct(html: string, baseUrl: string): { title: string | null; description: string | null; priceCents: number | null; images: string[]; videoUrl: string | null; confidence: 'ok' | 'partial' | 'failed' }`. Prioridade: JSON-LD `Product` (inclui `@graph`) > Open Graph > Twitter card > `<title>`/meta description. Imagens absolutas, só `http/https`, dedupe, máx. 8. `parsePriceToCents(raw: string): number | null`.

- [ ] **Step 1: Testes que falham**: `reads title, description and images from og tags`; `prefers JSON-LD Product over og`; `reads offers inside @graph`; `parsePriceToCents('1.299,90') === 129990`, `('1299.90') === 129990`, `('R$ 1.299') === 129900`, `('59,9') === 5990`, `('') === null`, `('grátis') === null`; `captcha/blocked page yields confidence 'failed'` (título tipo "Just a moment…"/"Access Denied", sem imagem nem preço); `title with <script> stays plain text`; `relative image urls resolved against baseUrl`; `drops javascript: and data: image urls`.
- [ ] **Step 2: Rodar** `npx vitest run tests/api/parse.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `cheerio`. `confidence`: `ok` = título + (imagem ou preço); `partial` = só título; `failed` = título ausente ou casa com lista de títulos de bloqueio (`just a moment`, `access denied`, `captcha`, `robot`, `acesso negado`).
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): parser de produto (og, json-ld)`.

### Task 7: Endpoint `/api/extract` (admin)

**Files:**
- Create: `api/_lib/{auth,ratelimit,images,env}.ts`, `api/extract.ts`
- Test: `tests/api/extract.test.ts`

**Interfaces:**
- Consumes: `safeFetch`, `parseProduct`, `hit_rate_limit` (Task 3, 5, 6), `ExtractedItem` (Task 2).
- Produces: `requireAdmin(authHeader: string | undefined, deps): Promise<{ email: string }>` (valida JWT com a anon key e confere `admins` com a chave de serviço; lança `HttpError(401|403)`). `rehostImage(url: string, deps): Promise<string | null>` (baixa via `safeFetch`, valida tipo e ≤ 5 MB, `sharp` → WebP ≤ 1600 px, sobe em `item-images/items/<uuid>.webp`, devolve URL pública). `handleExtract(body: unknown, ctx: { authHeader?: string; deps: ExtractDeps }): Promise<{ status: number; body: { results: ExtractedItem[] } | { error: string } }>`; `POST /api/extract` com `{ urls: string[] }`, 1–20 URLs.

- [ ] **Step 1: Testes que falham** (deps injetadas): `401 without token`; `403 for non-admin user`; `400 for 21 urls` e `400 for non-http url`; `returns one result per url preserving order`; `a failing url returns status 'failed' with error and does not fail the batch`; `blocked-captcha page returns 'failed'`; `runs at most 4 fetches concurrently`; `rehosts at most 4 images and returns storage urls`; `429 after rate limit (60/hour per admin)`; `never calls fetch for a private-ip url`.
- [ ] **Step 2: Rodar** `npx vitest run tests/api/extract.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `handleExtract` (zod no corpo, concorrência 4, erros por link) e o adaptador fino `api/extract.ts` (`export default async function handler(req, res)`), sem logar URLs com query nem corpo.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): extração de links para admin`.

### Task 8: Endpoint `/api/reserve`

**Files:**
- Create: `api/_lib/turnstile.ts`, `api/reserve.ts`
- Test: `tests/api/reserve.test.ts`

**Interfaces:**
- Consumes: `reservationSchema` (Task 4), `hit_rate_limit` e `reserve_item` (Task 3), `ReserveResult` (Task 2).
- Produces: `verifyTurnstile(token: string, ip: string, deps): Promise<boolean>`. `handleReserve(input: unknown, ctx: { ip: string; deps: ReserveDeps }): Promise<{ status: number; body: ReserveResult }>`; `POST /api/reserve`.

- [ ] **Step 1: Testes que falham**: `invalid body -> 400 reason 'invalid'`; `honeypot filled -> 200 {ok:true} without calling rpc` (não revela ao bot); `bad captcha -> 400 reason 'captcha'`; `rate limit 5/hour per ip -> 429 reason 'rate_limited'`; `rpc 'conflict' -> 409 reason 'conflict'`; `rpc 'ok' -> 200 {ok:true}`; `normalizes phone before calling rpc`; `response never contains name, email or phone`; `rpc error -> 500 reason 'error' without leaking details`.
- [ ] **Step 2: Rodar** `npx vitest run tests/api/reserve.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** `handleReserve` + adaptador (`ip` do cabeçalho `x-forwarded-for`, primeiro valor) usando a chave de serviço só aqui.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(api): reserva com captcha e rate limit`.

### Task 9: Dados do convidado (fetch + realtime)

**Files:**
- Create: `src/lib/supabase.ts`, `src/hooks/useAvailableItems.ts`
- Test: `tests/unit/useAvailableItems.test.tsx`

**Interfaces:**
- Consumes: `PublicItem` (Task 2), view `public_items` e canal `items` evento `item_changed` (Task 3).
- Produces: `useAvailableItems(): { items: PublicItem[]; status: 'loading' | 'ready' | 'error'; refetch: () => Promise<void> }`.

- [ ] **Step 1: Testes que falham** (cliente Supabase simulado): `loads items from public_items`; `removes item on broadcast status 'reserved'`; `refetches on broadcast status 'available'`; `refetches when tab becomes visible again` (Review Focus 3); `refetches after channel resubscribes following a disconnect`; `shows error status and retry works`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/useAvailableItems.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** o hook (fetch `public_items`, `supabase.channel('items').on('broadcast', { event: 'item_changed' }, …)`, listener de `visibilitychange`, cleanup).
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(guest): dados em tempo real`.

### Task 10: Lista de itens do convidado

**Files:**
- Create: `src/features/guest/{ListPage,ItemCard,ItemModal,SortSelect,EmptyState}.tsx`
- Test: `tests/unit/ListPage.test.tsx`

**Interfaces:**
- Consumes: `useAvailableItems` (Task 9), `sortItems`, `formatBRL` (Task 4).
- Produces: `<ListPage />`; `<ItemModal item: PublicItem onClose onReserve: (item: PublicItem) => void />`; `<EmptyState />`.

- [ ] **Step 1: Testes que falham**: `default order is A–Z`; `changing select to 'Maior preço' reorders`; `shows no category controls`; `card shows title and price but no store link`; `empty list shows EmptyState message` (Review Focus 5); `item title containing "<img onerror>" renders as text`; `modal traps focus and closes on Escape`; `item removed by realtime disappears and closes its open modal with a friendly notice`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/ListPage.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** grade responsiva (1 coluna mobile, 2–3 desktop), cards com entrada animada no scroll (Motion `whileInView`, `once`), `SortSelect` com as 3 opções, imagens `loading="lazy"` com `width/height`, ícones `fa6`.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(guest): lista, ordenação e detalhe`.

### Task 11: Fluxo de reserva (formulário, conflito, agradecimento)

**Files:**
- Create: `src/lib/api.ts`, `src/features/guest/{ReserveForm,ThanksModal,PrivacyPage}.tsx`
- Test: `tests/unit/ReserveForm.test.tsx`

**Interfaces:**
- Consumes: `reservationSchema` (Task 4), `ReserveResult`, `siteConfig.thanks` e `siteConfig.contact` (Task 2).
- Produces: `reserveItem(input: ReservationInput): Promise<ReserveResult>` em `src/lib/api.ts`; `<ReserveForm item onDone onConflict />`; `<ThanksModal />`.

- [ ] **Step 1: Testes que falham**: `shows field errors for bad email and phone`; `requires privacy consent checkbox`; `double click on submit sends exactly one request` (Review Focus 4); `button is disabled while pending`; `success opens ThanksModal with siteConfig.thanks text`; `conflict shows "esse presente acabou de ser escolhido" and returns to the list`; `rate_limited and error show friendly messages without technical details`; `honeypot field is hidden from assistive tech and empty`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/ReserveForm.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** o formulário (Turnstile widget carregado sob demanda, máscara de telefone, link para `/privacidade` com a retenção de `siteConfig.privacyRetentionNote`), `ThanksModal` com animação leve (respeita reduced-motion) e o contato dos noivos.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(guest): reserva e agradecimento`.

### Task 12: Autenticação e guarda do admin

**Files:**
- Create: `src/features/admin/{Login,Guard,AdminLayout}.tsx`
- Test: `tests/unit/adminGuard.test.tsx`

**Interfaces:**
- Produces: `<Guard>`: renderiza filhos só se há sessão **e** `select 1 from admins where email = auth email` (via RPC `is_admin()`); caso contrário, redireciona a `/admin/login`. `<Login />` envia link mágico com `shouldCreateUser: false`.

- [ ] **Step 1: Testes que falham**: `unauthenticated redirects to /admin/login`; `authenticated non-admin sees "acesso negado" and is signed out`; `admin sees children`; `login calls signInWithOtp with shouldCreateUser false`; `login shows the same message for any email` (não revela quem é admin).
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/adminGuard.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** os três componentes e as rotas `/admin/login`, `/admin/itens`, `/admin/importar`, `/admin/reservas`.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(admin): login e guarda`.

### Task 13: Importação por links (admin)

**Files:**
- Create: `src/features/admin/ImportPage.tsx`, `src/features/admin/ReviewCard.tsx`, `src/lib/extractClient.ts`
- Test: `tests/unit/ImportPage.test.tsx`

**Interfaces:**
- Consumes: `POST /api/extract` (Task 7), `ExtractedItem` (Task 2).
- Produces: `extractLinks(urls: string[], token: string): Promise<ExtractedItem[]>`; `<ImportPage />` (textarea um link por linha → "Ler links" → cartões de revisão → "Publicar selecionados").

- [ ] **Step 1: Testes que falham**: `parses one url per line, trims, dedupes and ignores blanks`; `blocks more than 20 urls with a clear message`; `shows progress and per-link status`; `failed item is not publishable until title is filled manually` (Review Focus 1); `partial item shows warning and editable fields`; `price field accepts "1.299,90" and stores price_cents 129990`; `publish inserts only selected items into items with source_url`; `manual image upload goes to item-images`; `item without price can be published after explicit confirmation`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/ImportPage.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** a página e `ReviewCard` (título, descrição, preço, galeria com escolha da imagem principal, remoção de imagem, vídeo opcional).
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(admin): importação por links`.

### Task 14: Itens e reservas no painel

**Files:**
- Create: `src/features/admin/{ItemsPage,ReservationsPage}.tsx`, `src/lib/csv.ts`
- Test: `tests/unit/adminPages.test.tsx`

**Interfaces:**
- Produces: `toCsv(rows: Array<Record<string, string>>): string` (escapa `"`, vírgula, quebra de linha e neutraliza células que começam com `=`, `+`, `-`, `@` contra injeção de fórmula). `<ItemsPage />` (editar, excluir com confirmação, status). `<ReservationsPage />` (tabela item/nome/telefone/e-mail/data, "Liberar item" via `release_reservation`, exportar CSV, link `wa.me`, atualização em tempo real).

- [ ] **Step 1: Testes que falham**: `toCsv escapes quotes and commas`; `toCsv prefixes cells starting with = + - @`; `reservations table lists guest data`; `release calls release_reservation and the row moves to history`; `new reservation appears without reload`; `delete item asks for confirmation`; `wa.me link uses digits only`.
- [ ] **Step 2: Rodar** `npx vitest run tests/unit/adminPages.test.tsx`. Esperado: FAIL.
- [ ] **Step 3: Implementar** as duas páginas e `toCsv`.
- [ ] **Step 4: Rodar**. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(admin): itens e reservas`.

### Task 15: Abertura animada

**Files:**
- Create: `src/features/intro/{Intro,EnvelopeScene,PolaroidScene,CoupleScene,MessagesScene,useIntroSeen}.tsx`, `src/features/intro/mockup.tsx` (rota `/__mockup`, removida no fim da task)
- Test: `tests/e2e/intro.spec.ts` (Playwright)

**Interfaces:**
- Consumes: `public/img/davi.webp`, `public/img/nicole.webp` (Task 1), `siteConfig` (Task 2).
- Produces: `<Intro onDone: () => void />`; `useIntroSeen(): [seen: boolean, markSeen: () => void]` (`sessionStorage`, chave `intro-seen`).

- [ ] **Step 1: Mockup estático** de 4 quadros (envelope fechado, polaroids, cena dos dois, mensagem final) em `/__mockup`, com a paleta, fontes (serifa + script + manuscrita) e SVGs (folhas, laço, corações). **Parar e pedir aprovação do usuário** antes de animar.
- [ ] **Step 2: Testes E2E que falham**: `skip button visible on the first frame and goes straight to the list`; `intro plays once per session (reload shows the list)`; `prefers-reduced-motion shows static scenes and continues on tap`; `tap on the seal advances to polaroids`; `final CTA "Ver a lista" reveals the list`; `no horizontal scroll at 360px width`.
- [ ] **Step 3: Rodar** `npx playwright test tests/e2e/intro.spec.ts`. Esperado: FAIL.
- [ ] **Step 4: Implementar** a coreografia aprovada: lacre quebra → envelope abre → polaroids inclinadas caem → deslizam e se fundem na cena dos dois recortes (camadas separadas, leve balanço) → mensagens entram uma a uma (texto genérico editável em `siteConfig`) → "abril de 2027" → CTA. Pré-carregar só os assets da abertura; o resto do app carrega em paralelo. Remover a rota de mockup.
- [ ] **Step 5: Rodar** o E2E e conferir 60 fps em perfil mobile (CPU 4× mais lenta) no DevTools. Esperado: PASS, sem long tasks > 100 ms durante a animação.
- [ ] **Step 6: Commit** `feat(intro): abertura animada`.

### Task 16: Endurecimento, E2E completo e acessibilidade

**Files:**
- Create: `tests/e2e/{guest-flow,admin-flow,conflict}.spec.ts`, `playwright.config.ts`
- Modify: `vercel.json` (se o CSP bloquear algo real)

- [ ] **Step 1: Testes E2E que falham** (mobile 390×844 e desktop): `guest picks an item, fills the form, sees the thanks modal and the item disappears`; `two browsers: second one gets friendly conflict when picking the same item`; `guest network tab never contains reservation data or source_url` (inspeciona respostas e mensagens WebSocket); `admin logs in, imports links (fixtures locais), publishes and sees the reservation`; `non-admin email cannot reach /admin/itens`.
- [ ] **Step 2: Rodar** `npx playwright test`. Esperado: FAIL.
- [ ] **Step 3: Corrigir o que falhar**; rodar `axe` em lista, modal, formulário e painel (0 violações sérias); Lighthouse mobile ≥ 90 em desempenho e 100 em acessibilidade na lista; `npm audit --omit=dev` sem vulnerabilidades altas.
- [ ] **Step 4: Rodar** toda a suíte (`npx vitest run && npx playwright test`). Esperado: PASS.
- [ ] **Step 5: Commit** `test: e2e, acessibilidade e endurecimento`.

### Task 17: Deploy e operação

**Files:**
- Create: `docs/DEPLOY.md`, `.github/workflows/keepalive.yml` (ou cron da Vercel) que consulta `public_items` a cada 3 dias

**Ação do usuário (bloqueante):** criar o projeto Supabase e a conta Vercel, e informar os 2 e-mails de admin, o contato dos noivos e a decisão de domínio.

- [ ] **Step 1: Criar o projeto Supabase**, aplicar `supabase db push`, em Auth desligar signup e criar os 2 usuários admin; inserir os 2 e-mails em `admins` (SQL manual, fora do repositório).
- [ ] **Step 2: Configurar a Vercel** com as variáveis de `.env.example` e a chave de site/segredo do Turnstile; fazer o deploy de preview.
- [ ] **Step 3: Smoke em produção**: abrir o link em celular real, reservar um item de teste, ver no painel, liberar. Conferir os cabeçalhos com `curl -I https://<dominio>/`. Esperado: CSP, HSTS e demais presentes.
- [ ] **Step 4: Ativar o keepalive** (evita a pausa do plano gratuito) e escrever em `docs/DEPLOY.md` o passo de apagar dados de reserva após o evento.
- [ ] **Step 5: Commit** `docs: deploy e operação`.
