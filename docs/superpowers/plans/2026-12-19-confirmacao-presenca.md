# Confirmação de presença (RSVP) + lista de presentes — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O convidado confirma presença (ou não) antes da lista de presentes; só quem vai acessa a lista e escolhe presentes, podendo indicar quem da casa dá cada um; o painel mostra tudo isso.

**Architecture:** Estado de presença e pessoas ficam no banco (`invites.rsvp`, tabela `invite_guests`); o gate é aplicado dentro de `available_items` e `reserve_item`. Escrita do convidado passa por `/api/rsvp` e `/api/reserve` (serverless, rate limit, `service_role`), leitura por RPC `invite_state(code)`. No front, o `Opening` escolhe entre confirmação, tela de recusa e lista conforme `invite.rsvp`.

**Tech Stack:** Vite, React 19, TypeScript, Motion, Supabase (Postgres/RPC/RLS/Realtime), Vercel functions, zod, `react-icons/fa6`; novo: Vitest + `pg` (testes de banco e lógica).

**Spec:** `docs/superpowers/specs/2026-12-19-confirmacao-presenca-design.md`

## Global Constraints

- Idioma do produto: pt-BR. Textos novos em `siteConfig.rsvp` (`src/config/site.ts`), nunca soltos nos componentes.
- Limites: convite `person` = 1 acompanhante; `family` = 5. Nome 2–100 caracteres; telefone opcional no formato `^55[1-9][0-9]9[0-9]{8}$` (mesmo de `invites.phone`).
- Estados: `invites.rsvp in ('pending','going','declined')`; "mudou de ideia" = `rsvp_changes > 0` (sobe quando a resposta vira entre `going` e `declined`; a primeira resposta não conta).
- **Não** existe link por acompanhante. Credencial do convidado continua só o código `/c/<code>`.
- Escrita do convidado só por `/api/*` (service_role) com rate limit e honeypot; RPCs de escrita sem `execute` para `anon`/`authenticated`.
- Animações só em `transform`/`opacity`; respeitar `prefers-reduced-motion` (`useReducedMotion`); alvos de toque ≥ 44 px; layout testado em 390×844 e 1280×800.
- Ícones `react-icons/fa6`. Estilo visual: o da página de acesso e da lista (linho, lacre, serifa Playfair, `--gold`, `--sage-deep`, `.btn`, `.btn-primary`).
- Sem PII em logs. Texto vindo do usuário sempre escapado (React), nunca HTML.
- `pnpm build` (`tsc --noEmit && vite build`) precisa passar ao fim de cada task.
- Commits: o executor só commita com autorização do usuário.

## Review Focus

1. Convite `pending`/`declined` chamando `available_items` ou a RPC de reserva direto (sem a tela) é recusado. → Task 3.
2. "Não vou" processado ao mesmo tempo que uma reserva: nenhum presente ativo fica num convite recusado sem decisão. → Task 3.
3. Reenviar o mesmo RSVP (duplo toque, resposta perdida) não duplica acompanhantes nem aumenta `rsvp_changes`. → Task 2.
4. Nome só com espaços, telefone colado com `+55`/máscara, mais acompanhantes que o limite. → Task 6.
5. Admin muda `family` → `person` com 3 acompanhantes; apagar convite com reservas; remover acompanhante que deu presente. → Tasks 1 e 13.
6. Segunda aba com estado velho (admin mudou a resposta): a lista volta para a confirmação em vez de ficar quebrada. → Task 9.

## Mapa de arquivos

| Arquivo | Responsabilidade |
| --- | --- |
| `supabase/migrations/0014_rsvp_schema.sql` | colunas novas, `invite_guests`, triggers, RLS, publicação realtime |
| `supabase/migrations/0015_rsvp_functions.sql` | `invite_state`, `_apply_rsvp`, `submit_rsvp`, `admin_set_rsvp` |
| `supabase/migrations/0016_rsvp_gate.sql` | `available_items` com gate, `reserve_item` v2 |
| `supabase/migrations/0017_rsvp_backfill.sql` | vincular reservas antigas aos convites |
| `tests/db/*.test.ts`, `tests/db/helpers.ts` | testes de banco (Postgres local) |
| `src/lib/rsvp.ts` | regras puras (limites, validação de acompanhantes, contagem, selo do painel) |
| `src/lib/schemas.ts`, `src/types.ts`, `src/lib/api.ts` | schemas zod, tipos, cliente de `/api/rsvp` e `/api/reserve` |
| `api/rsvp.ts`, `api/reserve.ts` | handlers serverless |
| `src/hooks/useInvite.ts`, `src/features/access/InviteContext.tsx` | estado do convite (`InviteState`) para o app |
| `src/features/rsvp/*` | cartão de confirmação, tela de recusa, folha "Minha presença", decisão sobre presentes, CSS |
| `src/features/guest/ReserveForm.tsx`, `ListPage.tsx` | escolha de quem dá o presente; chip "Minha presença" |
| `src/features/admin/*` | tipo no convite, presença, pessoas, números, "dado por" |

---

### Task 1: Esquema do banco + harness de testes

**Files:**
- Create: `supabase/migrations/0014_rsvp_schema.sql`, `vitest.config.ts`, `tests/db/helpers.ts`, `tests/db/schema.test.ts`
- Modify: `package.json` (devDeps `vitest`, `pg`, `@types/pg`; script `"test": "vitest run"`), `supabase/seed.sql`, `tsconfig.json` (incluir `tests`)

**Interfaces:**
- Produces (SQL): `invites.kind text`, `invites.rsvp text`, `invites.rsvp_at timestamptz`, `invites.rsvp_changes int`, `invites.rsvp_changed_at timestamptz`; tabela `invite_guests(id uuid pk, invite_id uuid, name text, phone text null, is_rep boolean, position int, created_at)`; `reservations.invite_id uuid null`, `reservations.guest_id uuid null`, `reservations.guest_phone` passa a aceitar `null`.
- Produces (TS, `tests/db/helpers.ts`): `withTx(fn: (c: pg.PoolClient) => Promise<void>): Promise<void>` (abre transação, desfaz no fim); `as(c, role: 'anon'|'authenticated'|'service_role', email?: string): Promise<void>` (`set local role` + `request.jwt.claims`); `mkInvite(c, o?: {kind?: 'person'|'family'; label?: string; phone?: string|null; rsvp?: string}): Promise<{id: string; code: string}>`; `mkItem(c, title?: string): Promise<string>`; `pool` (conexão `postgres://postgres:postgres@127.0.0.1:55322/postgres`).

- [ ] **Step 1: Instalar e configurar Vitest.** `pnpm add -D vitest pg @types/pg`; `vitest.config.ts` com `test.include: ['tests/**/*.test.ts']`, `environment: 'node'`, `testTimeout: 20000`; script `test`.
- [ ] **Step 2: Escrever `schema.test.ts` (falha).** Casos em `withTx`: `new invite defaults to kind person, rsvp pending, rsvp_changes 0`; `rejects kind 'group'`; `rejects rsvp 'maybe'`; `allows only one rep per invite` (segundo `is_rep=true` → violação de unicidade); `family allows 5 companions and rejects the 6th`; `person allows 1 companion and rejects the 2nd`; `rep does not count as companion`; `anon cannot select invite_guests` (erro de permissão); `authenticated non-admin gets 0 rows`; `deleting a companion who gave a gift moves the reservation to the rep` (`reservations.guest_id` = id do rep); `deleting an invite keeps its reservations with invite_id null`; `reservation accepts null guest_phone`.
- [ ] **Step 3: Rodar** `pnpm exec supabase start` (se preciso), `pnpm exec supabase db reset`, `pnpm test tests/db/schema.test.ts`. Esperado: FAIL (colunas/tabela não existem).
- [ ] **Step 4: Escrever `0014_rsvp_schema.sql`.** Colunas com `check`; `invite_guests` com FK `on delete cascade`, índice único parcial `(invite_id) where is_rep`, `name` 2–100, `phone` com a regex do convite; trigger `before insert` limita acompanhantes por tipo (`person`→1, `family`→5, ignora `is_rep`); trigger `before delete` em `invite_guests` reatribui `reservations.guest_id` ao representante (se existir) antes de apagar; `reservations.invite_id` FK `on delete set null`, `guest_id` FK `on delete set null`; `alter column guest_phone drop not null`; RLS ligada em `invite_guests` + `revoke all from anon, authenticated` + policy admin (`is_admin()`), `grant select, insert, update, delete ... to authenticated`; `alter publication supabase_realtime add table public.invites, public.invite_guests`.
- [ ] **Step 5: Rodar** `pnpm exec supabase db reset && pnpm test tests/db/schema.test.ts`. Esperado: PASS.
- [ ] **Step 6: Seed local** em `supabase/seed.sql` (idempotente): convites `pessoa0001` (person, "Maria Souza", phone `5511999990001`), `familia001` (family, "Família Silva", phone `5511999990002`), `recusou001` (person, "Carlos Lima") e 6 itens de exemplo (títulos distintos, sem imagens). Rodar `supabase db reset`; esperado: sem erro.
- [ ] **Step 7: `pnpm build`** passa. Commit: `feat(db): rsvp schema and test harness`.

---

### Task 2: `invite_state`, `submit_rsvp`, `admin_set_rsvp`

**Files:**
- Create: `supabase/migrations/0015_rsvp_functions.sql`, `tests/db/rsvp.test.ts`

**Interfaces:**
- Consumes: Task 1 (colunas, tabela, helpers de teste).
- Produces (SQL):
  - `invite_state(p_code text) returns jsonb` — `null` se o código não existe; senão `{kind, label, rsvp, phone, maxExtra, changes, guests: [{id, name, phone, isRep}], gifts: [{reservationId, itemId, title, guestId, guestName}]}` (`gifts` = reservas ativas do convite). `execute` para `anon, authenticated`.
  - `submit_rsvp(p_code text, p_going boolean, p_rep_name text, p_companions jsonb, p_release_gifts boolean) returns jsonb` — `p_companions` = `[{id?: uuid, name: text, phone: text|null}]`. Retorna `{status: 'ok'}`, `{status: 'gifts_decision', count: int}`, `{status: 'invalid_invite'}`, `{status: 'too_many'}` ou `{status: 'invalid'}` (nome do representante ausente na família, nome inválido). `execute` só `service_role`.
  - `admin_set_rsvp(p_invite_id uuid, p_rsvp text, p_release_gifts boolean) returns jsonb` — mesmos status; exige `is_admin()`; aceita `'pending'|'going'|'declined'`; `execute` só `authenticated`.
  - interna `_apply_rsvp(p_invite public.invites, p_new text, p_release boolean) returns jsonb` (sem `execute` para ninguém).

- [ ] **Step 1: Escrever `rsvp.test.ts` (falha)**, cada caso em `withTx` com `as(c,'service_role')` (admin: `as(c,'authenticated','admin@example.test')`):
  - `going on a person invite creates rep named after the label and sets rsvp going, rsvp_at, changes 0`
  - `going on a family invite requires p_rep_name` (sem nome retorna `{status:'invalid'}`)
  - `person invite accepts 1 companion, rejects 2 with status too_many`; `family accepts 5, rejects 6`
  - `companions keep ids sent back and delete the ones omitted` (id reutilizado mantém `guest_id` de presentes)
  - **`submitting the same payload twice leaves the same rows and rsvp_changes 0`** (Review Focus 3)
  - `going then declined with no gifts: changes becomes 1, companions kept`
  - `declined then going: changes 2`; `pending to going does not count as a change`
  - `declined with active gifts and p_release_gifts null returns gifts_decision with count`
  - `declined with p_release_gifts true releases reservations and sets items available`
  - `declined with p_release_gifts false keeps reservations active`
  - `unknown code returns invalid_invite`
  - `anon cannot execute submit_rsvp`; `anon can execute invite_state and gets null for unknown code`
  - `invite_state never contains data of other invites`
  - `admin_set_rsvp as non-admin raises 42501`; `admin_set_rsvp going on family invite without rep creates rep named label`; `admin_set_rsvp pending resets and keeps guests`
- [ ] **Step 2: Rodar** `pnpm test tests/db/rsvp.test.ts`. Esperado: FAIL (funções inexistentes).
- [ ] **Step 3: Escrever `0015_rsvp_functions.sql`.** Todas `security definer set search_path = ''`. `submit_rsvp` trava o convite com `select … for update`; valida limite pelo `kind`; para `going` faz upsert do representante (pessoa: nome = `label`, telefone = `invites.phone`; família: `p_rep_name` obrigatório, trimmed, 2–100) e sincroniza acompanhantes (mantém ids recebidos, insere os sem id, apaga os omitidos — o trigger da Task 1 reatribui presentes). `_apply_rsvp` centraliza: transição de `rsvp`, `rsvp_at = now()`, contador `rsvp_changes`/`rsvp_changed_at` só quando `old in ('going','declined') and new <> old`, e a regra de presentes ao recusar (`gifts_decision` se há reserva ativa e `p_release is null`; devolver = `update reservations set released_at = now() … ; update items set status = 'available' …`). `invite_state` monta o jsonb com `jsonb_agg` ordenado por `position`.
- [ ] **Step 4: Rodar** `pnpm exec supabase db reset && pnpm test tests/db`. Esperado: PASS.
- [ ] **Step 5: `pnpm build`**; commit `feat(db): rsvp functions`.

---

### Task 3: Gate da lista e da reserva

**Files:**
- Create: `supabase/migrations/0016_rsvp_gate.sql`, `tests/db/gate.test.ts`

**Interfaces:**
- Consumes: Task 1 e 2.
- Produces (SQL):
  - `available_items(p_code text)` — mesma assinatura e colunas de hoje; levanta `invalid_invite` (`42501`) se o código não existe e **`rsvp_required` (`P0403`)** se `rsvp <> 'going'`.
  - `reserve_item(p_item_id uuid, p_code text, p_guest_id uuid, p_key uuid default null) returns text` — retorna `'ok' | 'conflict' | 'not_going' | 'forbidden'`; só `service_role`. Remove a versão de 5 argumentos antiga (`drop function`).

- [ ] **Step 1: Escrever `gate.test.ts` (falha):**
  - `available_items raises P0403 for pending invite` / `for declined invite`; `returns rows for going invite`; `raises 42501 for unknown code`
  - `reserve_item returns not_going for pending and declined`
  - `reserve_item returns forbidden when guest belongs to another invite` (Review Focus 1)
  - `reserve_item ok stores invite_id, guest_id and copies guest name and phone into the reservation`
  - `reserve_item with null guest phone still succeeds`
  - `conflict when item already reserved`; `same idempotency key replays ok without second reservation`
  - **corrida (dois clientes `pool.connect()`, commit real, limpeza no fim):** `submit_rsvp declined(release true) concurrent with reserve_item never leaves an active reservation on a declined invite` — repetir 20 vezes; ao fim `select count(*) from reservations r join invites i … where r.released_at is null and i.rsvp = 'declined'` = 0 (Review Focus 2)
- [ ] **Step 2: Rodar** `pnpm test tests/db/gate.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Escrever `0016_rsvp_gate.sql`.** `reserve_item` começa com `select … from public.invites where code = p_code for share` (serializa com o `for update` de `submit_rsvp`), checa `rsvp = 'going'`, confere `invite_guests.id = p_guest_id and invite_id = <convite>`, depois mantém a lógica atômica e idempotente da versão atual (`update items … where status='available'`, tratamento de `unique_violation`). Inserção grava `invite_id`, `guest_id`, `guest_name`, `guest_phone` (copiados do guest), `guest_email = null`.
- [ ] **Step 4: Rodar** `pnpm exec supabase db reset && pnpm test tests/db`. Esperado: PASS (inclui a corrida 20×).
- [ ] **Step 5:** commit `feat(db): gate gift list and reservations on rsvp`.

---

### Task 4: Vincular reservas antigas

**Files:**
- Create: `supabase/migrations/0017_rsvp_backfill.sql`, `tests/db/backfill.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces: função `public._backfill_rsvp() returns integer` (número de convites vinculados), executada uma vez no fim da migração e reexecutável (idempotente). Sem `execute` para ninguém além de `postgres`.

- [ ] **Step 1: Testes (falham):** inserir reservas sem `invite_id` e chamar `_backfill_rsvp()` (como `postgres`): `links reservation to the only invite with the same phone digits (+55… vs 55…)`; `sets invite going, creates rep named label, sets guest_id on reservation`; `skips reservation when two invites share the phone`; `skips reservation without phone`; `is idempotent (second call returns 0 and changes nothing)`; `does not touch invites without matching reservations (stay pending)`.
- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar** `_backfill_rsvp` casando `regexp_replace(r.guest_phone,'\D','','g') = i.phone`, só com exatamente 1 convite candidato, só `kind = 'person'` (o padrão). Reservas sem vínculo ficam como estão. A migração termina com `select public._backfill_rsvp();`.
- [ ] **Step 4: Rodar** `supabase db reset && pnpm test tests/db`. Esperado: PASS.
- [ ] **Step 5:** commit `feat(db): link existing reservations to invites`.

---

### Task 5: Regras puras do front (`src/lib/rsvp.ts`) e tipos

**Files:**
- Create: `src/lib/rsvp.ts`, `tests/unit/rsvp.test.ts`
- Modify: `src/types.ts`

**Interfaces:**
- Produces (`src/types.ts`): `InviteKind = 'person'|'family'`; `Rsvp = 'pending'|'going'|'declined'`; `Guest = { id: string; name: string; phone: string | null; isRep: boolean }`; `Gift = { reservationId: string; itemId: string; title: string; guestId: string | null; guestName: string }`; `InviteState = { kind: InviteKind; label: string; rsvp: Rsvp; phone: string | null; maxExtra: number; changes: number; guests: Guest[]; gifts: Gift[] }`.
- Produces (`src/lib/rsvp.ts`):
  - `MAX_EXTRA: Record<InviteKind, number>` (`person: 1, family: 5`)
  - `type CompanionDraft = { id?: string; name: string; phone: string }` (phone mascarado, pode ser `''`)
  - `type CompanionPayload = { id?: string; name: string; phone: string | null }`
  - `validateCompanions(drafts: CompanionDraft[], kind: InviteKind): { ok: true; value: CompanionPayload[] } | { ok: false; tooMany: boolean; errors: Record<number, 'name' | 'phone'> }`
  - `headcount(s: Pick<InviteState,'rsvp'|'guests'>): number` (0 se não `going`)
  - `defaultGiver(guests: Guest[]): string | null` (id do representante)
  - `rsvpBadge(s: Pick<InviteState,'rsvp'|'changes'>): { label: string; tone: 'wait'|'ok'|'no'; changed: boolean }`

- [ ] **Step 1: Testes (falham)** em `tests/unit/rsvp.test.ts`:
  - `validateCompanions rejects name with only spaces` / `name of 1 letter`; `trims and collapses spaces in name`
  - `accepts masked phone "(11) 99999-0001" and returns "5511999990001"`; `accepts pasted "+55 11 99999-0001"`; `empty phone becomes null`; `landline "(11) 3333-4444" is rejected as phone error`
  - `person kind: 2 companions -> tooMany true`; `family kind: 5 ok, 6 tooMany`
  - `keeps id of drafts that have one`
  - `headcount is 0 for pending and declined, 1 + companions for going`
  - `defaultGiver returns rep id; null when no guests`
  - `rsvpBadge: pending -> wait; going changes 0 -> ok changed false; going changes 2 -> changed true; declined -> no`
- [ ] **Step 2: Rodar** `pnpm test tests/unit/rsvp.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** reaproveitando `inviteWhatsapp` e `maskPhone` de `src/lib/phone.ts`; textos do selo vêm de `siteConfig.rsvp.badge` (criar chaves `pending: 'Pendente'`, `going: 'Vai'`, `declined: 'Não vai'`, `changed: 'mudou de ideia'`).
- [ ] **Step 4: Rodar** teste e `pnpm build`. Esperado: PASS.
- [ ] **Step 5:** commit `feat: rsvp domain rules and types`.

---

### Task 6: Schemas zod e cliente de API

**Files:**
- Modify: `src/lib/schemas.ts`, `src/types.ts` (`ReservationInput`, `ReserveResult`, novos `RsvpInput`, `RsvpResult`), `src/lib/api.ts`
- Test: `tests/unit/schemas.test.ts`

**Interfaces:**
- Produces (`schemas.ts`):
  - `rsvpSchema` → `{ code, going: boolean, repName?: string, companions: {id?: uuid, name: string(2–100, trim), phone: string|null (regex de convite)}[] (max 5), releaseGifts?: boolean, consent?: boolean, website?: '' }`; `going && !consent` é inválido; `going: false` ignora `companions`/`repName` vazios.
  - `reservationSchema` v2 → `{ itemId: uuid, code, guestId: uuid, idempotencyKey?: uuid, website?: '' }` (saem `name`, `phone`, `email`, `consent`).
- Produces (`types.ts`): `RsvpInput` (`z.input` equivalente), `RsvpResult = { ok: true } | { ok: false; reason: 'invalid'|'forbidden'|'rate_limited'|'gifts_decision'|'too_many'|'error'; count?: number }`; `ReserveResult.reason` ganha `'not_going'`.
- Produces (`api.ts`): `submitRsvp(input: RsvpInput): Promise<RsvpResult>` (POST `/api/rsvp`, repete uma vez após falha de rede, como `reserveItem`); `reserveItem` mantém a assinatura com o novo `ReservationInput`.

- [ ] **Step 1: Testes (falham):** `rsvpSchema rejects going without consent`; `accepts decline without consent`; `rejects 6 companions`; `rejects companion name "a"`; `rejects non-empty website`; `reservationSchema requires guestId uuid`; `reservationSchema rejects legacy payload with name only`; `reservationSchema keeps idempotencyKey optional`.
- [ ] **Step 2: Rodar** `pnpm test tests/unit/schemas.test.ts`. Esperado: FAIL.
- [ ] **Step 3: Implementar** schemas, tipos e `submitRsvp`. Como `reservationSchema` mudou, ajustar `ReserveForm.tsx` só o bastante para compilar: remover a prop `phone` e os campos nome/e-mail/telefone/consentimento do envio, e mandar `guestId` = id do representante em `useInviteContext().state.guests` (a UI final é a da Task 11). `api/reserve.ts` é ajustado na Task 7; até lá, `pnpm build` só precisa passar nos arquivos de `src` (ajuste mínimo de tipos em `api/reserve.ts` se o `tsc` acusar).
- [ ] **Step 4: Rodar** `pnpm test` e `pnpm build`. Esperado: PASS.
- [ ] **Step 5:** commit `feat: rsvp and reservation schemas`.

---

### Task 7: `/api/rsvp` e `/api/reserve` v2 + API local no `pnpm dev`

**Files:**
- Create: `api/rsvp.ts`, `tests/api/rsvp.test.ts`, `tests/api/reserve.test.ts`
- Modify: `api/reserve.ts`, `vite.config.ts` (middleware dev para `/api/rsvp` e `/api/reserve`), `vercel.json` (`functions["api/rsvp.ts"].maxDuration = 15`), `.env.example` (nota: `pnpm dev` lê `SUPABASE_*` de `.env.local`)

**Interfaces:**
- Consumes: Task 6 (`rsvpSchema`, `reservationSchema`, `RsvpResult`), RPCs das Tasks 2–3.
- Produces: `handleRsvp(input: unknown, ctx: { ip: string; deps: RsvpDeps }): Promise<{ status: number; body: RsvpResult }>` com `RsvpDeps = { rateLimit(key, limit, windowSeconds): Promise<boolean>; submit(args: { code: string; going: boolean; repName: string | null; companions: {id?: string; name: string; phone: string | null}[]; releaseGifts: boolean | null }): Promise<{ status: 'ok' | 'gifts_decision' | 'invalid_invite' | 'too_many' | 'invalid'; count?: number }> }`; `handleReserve` com `ReserveDeps.reserve(args: { itemId; code; guestId; key })` retornando `'ok'|'conflict'|'not_going'|'forbidden'`.

- [ ] **Step 1: Testes (falham)** com deps injetadas:
  - rsvp: `invalid body -> 400 invalid`; `honeypot filled -> 200 ok without calling submit`; `rate limit 20/hour per ip -> 429 rate_limited`; `going without consent -> 400`; `submit gifts_decision -> 409 {ok:false, reason:'gifts_decision', count}`; `invalid_invite -> 403 forbidden`; `too_many -> 400 too_many`; `ok -> 200 {ok:true}`; `submit throws -> 500 error with no details`; `response never contains names or phones`
  - reserve: `legacy payload (name/phone) -> 400`; `not_going -> 403 reason not_going`; `forbidden -> 403 forbidden`; `conflict -> 409`; `ok -> 200`; `rate limit 5/hour -> 429`; `honeypot -> 200 without calling reserve`
- [ ] **Step 2: Rodar** `pnpm test tests/api`. FAIL.
- [ ] **Step 3: Implementar** seguindo o padrão de `handleReserve` (mesmo `clientIp`, `Cache-Control: no-store`, só POST); deps reais chamam `serviceClient().rpc('submit_rsvp' | 'reserve_item', …)`. `vite.config.ts`: generalizar `devManifestApi` num plugin `devApi` que também lê o corpo JSON e carrega `.env.local` (`loadEnv`) para `process.env`, só em `serve`.
- [ ] **Step 4: Rodar** `pnpm test` e `pnpm build`. PASS.
- [ ] **Step 5: Verificação manual:** com `supabase start` e `.env.local` preenchido, `pnpm dev` e `curl -X POST localhost:5173/api/rsvp` com `{ "code": "pessoa0001", "going": true, "consent": true, "companions": [] }` → `{"ok":true}`; conferir no banco `rsvp = 'going'`.
- [ ] **Step 6:** commit `feat(api): rsvp endpoint and reservation by person`.

---

### Task 8: Estado do convite no app

**Files:**
- Modify: `src/hooks/useInvite.ts`, `src/features/access/InviteContext.tsx`, `src/App.tsx` (somente `InviteGate`), `src/hooks/useAvailableItems.ts`
- Delete: `src/hooks/useInvitePhone.ts` (e o uso em `ListPage.tsx` passa a não precisar do telefone)
- Test: `tests/unit/useInvite.test.ts` (função pura `parseInviteState`)

**Interfaces:**
- Produces: `parseInviteState(data: unknown): InviteState | null` (em `src/hooks/useInvite.ts`; `null` se inválido); `useInvite(code)` retorna `{ invite: { status: 'checking' } | { status: 'valid'; state: InviteState } | { status: 'invalid' } | { status: 'unreachable' }; retry(): void; refresh(): Promise<void> }` (`refresh` rebusca sem voltar a `checking`).
- `InviteContext` value: `{ code: string; label: string; state: InviteState; refresh: () => Promise<void> }`.
- `useAvailableItems` status ganha `'locked'` (quando o erro tem `code === 'P0403'`).

- [ ] **Step 1: Testes (falham):** `parseInviteState returns null for null, string, missing kind`; `parses guests and gifts with camelCase keys`; `unknown rsvp value -> null`.
- [ ] **Step 2: Rodar.** FAIL. **Step 3: Implementar:** `useInvite` chama `supabase.rpc('invite_state', { p_code: code })` (mesmo timeout de 6 s e semântica `unreachable`/`invalid` atuais). `ListPage` reage a `status === 'locked'` chamando `refresh()` do contexto (Review Focus 6).
- [ ] **Step 4: Rodar** `pnpm test` e `pnpm build`. PASS. **Step 5:** commit `feat: invite state in app context`.

---

### Task 9: Cartão de confirmação (visual e fluxo)

**Files:**
- Create: `src/features/rsvp/RsvpCard.tsx`, `src/features/rsvp/CompanionFields.tsx`, `src/features/rsvp/useSubmitRsvp.ts`, `src/features/rsvp/rsvp.css`
- Modify: `src/config/site.ts` (bloco `rsvp`: títulos, botões, mensagens de erro, aviso de privacidade, selo)

**Interfaces:**
- Consumes: Tasks 5, 6, 8.
- Produces:
  - `RsvpCard({ onConfirmed }: { onConfirmed: () => void })`: usa `useInviteContext()`; passos `ask` → (`name`, só família) → `companions` → `review`; chama `onConfirmed` depois do carimbo (≈1,4 s; imediato com movimento reduzido).
  - `CompanionFields({ kind, value, onChange, errors }: { kind: InviteKind; value: CompanionDraft[]; onChange: (v: CompanionDraft[]) => void; errors: Record<number,'name'|'phone'> })`: lista editável, botão "adicionar outra pessoa" até `MAX_EXTRA[kind]`, remover por linha, telefone com `maskPhone`, `inputMode="numeric"`.
  - `useSubmitRsvp(): { submit(input: Omit<RsvpInput,'code'|'website'>): Promise<RsvpResult>; pending: boolean }` (injeta `code` e `website: ''`; trava duplo toque).

- [ ] **Step 1:** Implementar o cartão com o visual da `AccessPage` (reaproveitar as classes `access-*` ou extrair o fundo `Backdrop` de `AccessPage.tsx` para `src/features/access/AccessBackdrop.tsx` e usar nos dois, sem mudar a aparência da página de acesso). Passos num único cartão com `AnimatePresence mode="wait"` (slide curto + fade); botões grandes "Vou, com alegria" / "Não poderei ir"; no passo `review` mostrar resumo (nomes) e o aviso de privacidade com link para `/privacidade` e botão "Confirmar presença"; carimbo do `WaxSeal` ao confirmar.
- [ ] **Step 2:** Mostrar erros por campo (nome/telefone de cada acompanhante) usando `validateCompanions`; mensagens de `FAILURE` por `reason` (`rate_limited`, `forbidden`, `error`).
- [ ] **Step 3:** "Não poderei ir" envia `going: false` direto (`releaseGifts` não se aplica: ainda não há presentes) e chama `onConfirmed` após uma tela curta de agradecimento do próprio cartão.
- [ ] **Step 4: `pnpm build`** passa.
- [ ] **Step 5: Verificação visual (browser, `wedding-dev`, Supabase local):** abrir `/c/familia001` em 390×844: fluxo completo (Vou → nome → levar alguém → adicionar 5 e ver o botão sumir → resumo → confirmar). Conferir: sem rolagem horizontal, alvos ≥ 44 px, foco visível ao teclado, `?reduced=1` sem animações longas, sem erros no console. Repetir em 1280×800 e em `/c/pessoa0001` (limite 1).
- [ ] **Step 6:** commit `feat(ui): rsvp confirmation card`.

---

### Task 10: Fluxo de abertura, tela de recusa e textos

**Files:**
- Create: `src/features/rsvp/RsvpDeclined.tsx`
- Modify: `src/App.tsx` (`Opening`), `src/config/site.ts` (`intro.cta`, `intro.list`, `rsvp.declined.*`), `src/features/rsvp/rsvp.css`

**Interfaces:**
- Consumes: Tasks 8–9. `RsvpDeclined({ onChangeMind }: { onChangeMind: () => void })`: "Sentiremos sua falta" + botão "Mudei de ideia" que reabre o cartão de confirmação.
- `Opening` passa a escolher a camada por `state.rsvp`: `going` → `ListPage`; `pending` → `RsvpCard`; `declined` → `RsvpDeclined` (que, ao "Mudei de ideia", mostra `RsvpCard` com os acompanhantes já guardados). Após `onConfirmed`, chama `refresh()`; transição suave (fade) entre camadas. A abertura animada continua só uma vez por sessão e "Pular" leva à camada certa.

- [ ] **Step 1:** Ajustar `Opening`: renderizar a camada de presença por baixo da abertura quando `seen` (como já é feito com a lista). Trocar os textos de `siteConfig.intro` (`cta`, `list`) para "Continuar".
- [ ] **Step 2:** `RsvpCard` aceita `initial?: { companions: CompanionDraft[]; repName: string }` para o caso "Mudei de ideia".
- [ ] **Step 3: `pnpm build`.**
- [ ] **Step 4: Verificação (browser):** (a) `/c/pessoa0001` nova aba: abertura → "Continuar" → cartão; (b) "Pular" → cartão; (c) responder "não vou" → tela de recusa → "Mudei de ideia" → confirmar → lista; (d) recarregar já confirmado → vai direto à lista (abertura só se sessão nova); (e) `/c/recusou001` após recusar mostra a tela de recusa.
- [ ] **Step 5:** commit `feat(ui): gate list behind rsvp`.

---

### Task 11: Escolher o presente em nome de alguém da casa

**Files:**
- Modify: `src/features/guest/ReserveForm.tsx`, `src/features/guest/ListPage.tsx`, `src/features/guest/ThanksModal.tsx` (texto cita quem deu quando há mais de uma pessoa), `src/features/guest/guest.css`
- Test: `tests/unit/rsvp.test.ts` (acrescentar `giverOptions`)

**Interfaces:**
- Consumes: Tasks 5–8.
- Produces: `giverOptions(guests: Guest[]): { id: string; name: string }[]` em `src/lib/rsvp.ts` (representante primeiro); `ReserveForm({ item, onCancel, onDone, onConflict, onSubmitting })` (sem `phone`).

- [ ] **Step 1: Teste (falha):** `giverOptions puts rep first and keeps companions in order`; `returns one option for a single guest`.
- [ ] **Step 2: Implementar** `giverOptions` e rodar o teste. PASS.
- [ ] **Step 3: Reescrever `ReserveForm`:** sem campos de nome, telefone e e-mail nem consentimento; mostra item, "Quem está dando este presente?" (chips acessíveis, `role="radiogroup"`; escondido quando só há 1 pessoa) e "Escolher este presente". Mantém honeypot, chave de idempotência, duplo toque, `FAILURE` por `reason` (incluir `not_going` → `refresh()` do contexto). Após sucesso, `refresh()` para atualizar `gifts`.
- [ ] **Step 4: `pnpm build`.**
- [ ] **Step 5: Verificação (browser):** `/c/familia001` confirmado com 2 acompanhantes: escolher 2 presentes, cada um por pessoa diferente; "Meus presentes" mostra os nomes; item some da lista de outro convite; conflito de dois convites no mesmo item mostra o aviso gentil.
- [ ] **Step 6:** commit `feat(ui): choose who gives each gift`.

---

### Task 12: "Minha presença" e decisão sobre presentes

**Files:**
- Create: `src/features/rsvp/MyPresenceSheet.tsx`, `src/features/rsvp/GiftsDecision.tsx`
- Modify: `src/features/guest/ListPage.tsx` (chip no cabeçalho), `src/features/rsvp/rsvp.css`, `src/config/site.ts`

**Interfaces:**
- Consumes: Tasks 5, 8, 9 (`CompanionFields`, `useSubmitRsvp`) e 11 (reserva por pessoa).
- Produces: `MyPresenceSheet({ onClose }: { onClose: () => void })` — folha de baixo para cima no celular (usa `Modal` + `useBackClose`) com: pessoas (editar/adicionar/remover até o limite), "Meus presentes" (título + quem deu), botão "Não vou mais". `GiftsDecision({ count, onKeep, onRelease, onCancel })` — diálogo "Você escolheu N presentes. Manter ou devolver à lista?".

- [ ] **Step 1:** Chip "Presença confirmada · N pessoas" no cabeçalho da lista, abrindo a folha.
- [ ] **Step 2:** Salvar edição de pessoas chama `submitRsvp({ going: true, companions, repName, consent: true })`; remover acompanhante que deu presentes mostra aviso de que os presentes passam para o representante antes de confirmar.
- [ ] **Step 3:** "Não vou mais": se `state.gifts.length > 0` abre `GiftsDecision` e envia `releaseGifts` conforme a escolha; se o servidor responder `gifts_decision` (estado velho), reabre o diálogo com o `count` recebido; sem presentes envia direto. Depois `refresh()` (a tela vira a de recusa).
- [ ] **Step 4: `pnpm build`.**
- [ ] **Step 5: Verificação (browser):** reservar 2 presentes pela lista (o seletor de quem dá já existe desde a Task 11), abrir "Minha presença" → recusar com "devolver": itens voltam à lista de outro convite aberto em outra aba; recusar com "manter": itens seguem reservados. Esc e botão voltar do celular fecham a folha sem sair da página.
- [ ] **Step 6:** commit `feat(ui): my presence sheet and gift decision`.

---

### Task 13: Painel — convites com tipo, presença e pessoas

**Files:**
- Modify: `src/features/admin/InvitesPage.tsx`, `src/features/admin/admin.css`, `src/features/admin/ui.tsx` (componente `Badge` se ainda não existir)
- Create: `src/features/admin/InviteGuestsModal.tsx`

**Interfaces:**
- Consumes: Tasks 1–2, 5 (`rsvpBadge`, `headcount`, `MAX_EXTRA`).
- Produces: `InviteGuestsModal({ invite, onClose, onChanged }: { invite: AdminInvite; onClose: () => void; onChanged: () => void })` onde `AdminInvite = { id; code; label; phone; kind; rsvp; rsvp_changes; rsvp_changed_at; invite_guests: {id; name; phone; is_rep; position}[]; reservations: {id; guest_id; guest_name; released_at; items: {title: string}|{title: string}[]|null}[] }`.

- [ ] **Step 1:** Seletor segmentado **Pessoa | Família** acima do campo "Novos convites"; `create()` insere `kind`. Edição do convite ganha o tipo; mudar `family` → `person` com mais de 1 acompanhante é recusado com mensagem (checar antes de salvar) (Review Focus 5).
- [ ] **Step 2:** `load()` seleciona `invites(…, invite_guests(…), reservations(…))`; tabela ganha colunas Tipo, Presença (selo + "mudou de ideia" com data), Pessoas (`headcount`) e Presentes (contagem ativa); filtro por presença (Todos / Pendentes / Vão / Não vão / Mudaram de ideia); linha expansível ou modal com pessoas e os presentes de cada uma. Assinar `postgres_changes` de `invites`, `invite_guests` e `reservations` para atualizar ao vivo.
- [ ] **Step 3:** `InviteGuestsModal`: definir a resposta (`admin_set_rsvp`; ao escolher "Não vai" com presentes ativos perguntar manter/devolver), editar/adicionar/remover pessoas direto na tabela (respeita o limite; erro do trigger vira mensagem amigável).
- [ ] **Step 4: `pnpm build`.**
- [ ] **Step 5: Verificação (browser, login admin local `admin@example.test`):** criar 1 convite de família e 1 de pessoa; abrir os links em outra aba, responder; ver o selo mudar ao vivo; marcar "mudou de ideia" recusando e voltando; filtros; layout do painel no celular 390 px sem estourar.
- [ ] **Step 6:** commit `feat(admin): invite type, presence and people`.

---

### Task 14: Painel — visão geral e reservas

**Files:**
- Modify: `src/features/admin/DashboardPage.tsx`, `src/features/admin/ReservationsPage.tsx`, `src/lib/csv.ts` (se precisar de coluna extra)

**Interfaces:**
- Consumes: Task 13 (`AdminInvite` select) e `headcount`.

- [ ] **Step 1:** `DashboardPage`: novos `StatCard`s — convites confirmados, **pessoas confirmadas** (soma de `headcount`), recusados, pendentes; progresso de respostas.
- [ ] **Step 2:** `ReservationsPage`: coluna "Dado por" (`guest_name`), "Convite" (label via `invites(label)`; "sem convite" quando `invite_id` é nulo); CSV com `Convite` e `Dado por`; `guest_phone` nulo exibido como "—" e CSV vazio.
- [ ] **Step 3: `pnpm build`.**
- [ ] **Step 4: Verificação (browser):** números batem com o que foi respondido nas tasks anteriores; CSV baixado contém as colunas novas; reserva antiga sem vínculo aparece como "sem convite".
- [ ] **Step 5:** commit `feat(admin): rsvp numbers and giver on reservations`.

---

### Task 15: Documentação e verificação final

**Files:**
- Modify: `docs/DEPLOY.md` (migrações 0014–0017; subir migração e deploy juntos porque `reserve_item` muda de assinatura; conferir `rsvp` das reservas reais antes do `db push`), `README.md` (`pnpm test`, convites de seed, fluxo de confirmação), `src/config/site.ts` (revisar todos os textos de `rsvp` com o usuário)

- [ ] **Step 1:** Atualizar a documentação.
- [ ] **Step 2: Rodar tudo:** `pnpm exec supabase db reset && pnpm test && pnpm build`. Esperado: todos os testes PASS, build sem erro.
- [ ] **Step 3: Roteiro completo no navegador (390×844 e 1280×800, também com `?reduced=1`):** pessoa e família de ponta a ponta; recusar e voltar atrás; "manter" e "devolver"; duas abas com estado diferente (admin recusa pelo painel e a aba do convidado volta para a tela de confirmação ao tentar listar/reservar); conflito entre dois convites; reserva por acompanhante; painel ao vivo. Sem erros no console.
- [ ] **Step 4:** Pedir ao usuário os textos finais e a decisão sobre a migração dos dados reais (pergunta aberta 10.1 do design); commit `docs: rsvp rollout`.
