# Confirmação de presença (RSVP) + lista de presentes — design

Data: 2026-12-19 · Status: aguardando aprovação · Idioma do produto: pt-BR
Parte do projeto descrito em `2026-12-16-lista-de-presentes-design.md`. Este documento só cobre o que muda.

## 1. Intenção e porquê

Os convites serão **físicos**, e cada um traz o link pessoal do convidado. O site, que já era a lista de presentes, passa a ser também a **confirmação de presença**. O convidado abre o link, vê a animação de entrada e, **antes da lista**, responde se vai ou não. Só quem confirma que vai chega à lista de presentes.

Por que assim: os noivos querem uma coisa **centralizada e fácil**. Um link por convite, sem links extras, sem planilha paralela. O representante de um convite (a pessoa, ou a família) responde por todos e escolhe os presentes. O painel mostra quem vai, quem não vai, quem mudou de ideia e o que cada um vai dar.

A qualidade visual pesa tanto quanto a lógica. A confirmação é o primeiro contato real do convidado com o site depois da abertura: tem que ser elegante, profissional e agradável, **pensada primeiro para celular** (e boa no desktop), com o mesmo capricho de animação do resto.

## 2. Objetivos

- G1. O convite passa a ter um **tipo**: **pessoa** ou **família**, definido na criação (e editável).
- G2. Tela de confirmação depois da animação e antes da lista: "Você vai?" → Sim / Não.
- G3. Quem diz **Sim** responde "Vai levar alguém?". Convite de **pessoa**: no máximo **1 acompanhante** (cônjuge etc.). Convite de **família**: até **5 acompanhantes**. Cada acompanhante tem nome (obrigatório) e telefone (opcional). **Não há link por acompanhante.**
- G4. Só convite com resposta **"vai"** acessa a lista e reserva presentes. A regra vale **no banco**, não só na tela.
- G5. Quem escolhe presentes pode escolher **vários** (como hoje) e indicar **quem da casa está dando** cada um. O registro continua no convite do representante, mas aponta para a pessoa.
- G6. Quem recusou pode **mudar de ideia** a qualquer momento; quem confirmou pode virar "não vou". Ao virar "não vou" tendo presentes, o site **pergunta na hora se mantém ou devolve à lista**.
- G7. Painel: estado de cada convite (pendente / vai / não vai), marcador **"mudou de ideia"**, pessoas de cada convite, presentes de cada pessoa, contagem de pessoas confirmadas.
- G8. Mobile-first, com animações cuidadas, `prefers-reduced-motion` respeitado, acessível (foco, teclado, contraste AA).

## 3. Não-objetivos

- Link ou acesso individual para acompanhantes (decisão do usuário: tudo centralizado no representante).
- Restrição alimentar, escolha de cardápio, mesa, idade/criança (podem vir depois).
- Prazo limite de confirmação, lembretes automáticos, envio de e-mail ou WhatsApp pelo sistema.
- QR code do convite no painel (útil para o convite físico, mas fica para depois).
- Cancelamento de presente pelo convidado fora do caso "não vou" (continua valendo: quem desistir fala com os noivos).

## 4. Anti-objetivos (falha mesmo que "funcione")

- Convite pendente ou recusado conseguir **listar itens ou reservar** por qualquer meio (UI, RPC, API direta).
- Presente atribuído a uma pessoa **de outro convite**.
- "Não vou" apagar ou manter presentes **sem o convidado ter decidido**.
- Perder presentes ou pessoas já registrados ao migrar o banco.
- Fluxo que pareça formulário burocrático ou "template genérico".

## 5. Restrições

- Mesma stack: Vite + React + TypeScript, Motion, Supabase (RPCs `security definer`, RLS), funções serverless da Vercel, ícones `react-icons/fa6`. Textos em `src/config/site.ts`.
- O código do convite (`/c/<code>`) continua sendo a única credencial do convidado. Toda escrita nova passa por função serverless com rate limit, como a reserva.
- Existem 13 migrações. Esta vira `0014`.

## 6. Abordagens consideradas

### 6.1 Onde guardar pessoas e presentes (escolhido: A)

- **A. Tabela `invite_guests` (escolhida).** Cada pessoa do convite é uma linha; a reserva aponta para `guest_id`. O banco garante o pertencimento ao convite e a troca de "quem dá" é simples.
- B. Lista de nomes em coluna JSON no convite. Mais rápido, mas o presente só aponta para um nome; editar ou remover um acompanhante quebra o registro. Descartada.

### 6.2 Onde aparece a confirmação (escolhido: A)

- **A. Tela própria depois da animação (escolhida).** Cartão no estilo da página de acesso (linho, plantas, lacre), com passos, e depois a lista. Quem já respondeu pula direto para a lista e altera a resposta por "Minha presença".
- B. Dentro da cena do envelope. Mais mágico, mas mistura formulário com uma animação já complexa e conflita com o botão "Pular". Descartada.

## 7. Design

### 7.1 Modelo de dados (migração `0014_rsvp.sql`)

**`invites`** ganha:
- `kind text not null default 'person' check (kind in ('person','family'))`
- `rsvp text not null default 'pending' check (rsvp in ('pending','going','declined'))`
- `rsvp_at timestamptz` (última resposta)
- `rsvp_changes integer not null default 0` e `rsvp_changed_at timestamptz` (quantas vezes a resposta **virou** entre vai ↔ não vai; é o marcador "mudou de ideia")

**`invite_guests`** (nova): `id`, `invite_id` (FK, `on delete cascade`), `name` (2–100), `phone` (opcional, mesmo formato 55+DDD+9 de `invites.phone`), `is_rep boolean`, `position int`, `created_at`. Índice único parcial: no máximo 1 representante por convite. RLS ligada, fechada para `anon`, só admin.
- Limite de acompanhantes (pessoa 1, família 5): validado na RPC e reforçado por trigger no banco.

**`reservations`** ganha `invite_id` e `guest_id` (FK; `guest_id` com `on delete set null`). `guest_name` e `guest_phone` **continuam** como cópia no momento da reserva (o painel e o CSV não dependem de joins). Reservas novas sempre trazem `invite_id` e `guest_id`.

Quem é o **representante**: convite de pessoa → o nome é o próprio `label` do convite; convite de família → a tela pergunta "Seu nome" (o `label` é "Família Silva"). O telefone do representante vem de `invites.phone` quando existe.

### 7.2 Regras de negócio

- Contagem de pessoas confirmadas = (se `going`) 1 + acompanhantes.
- Responder "vai": cria/atualiza o representante e **substitui** o conjunto de acompanhantes (operação idempotente).
- Responder "não vou": acompanhantes ficam guardados (não contam) e voltam se a pessoa confirmar de novo.
- **"Mudou de ideia":** `rsvp_changes` sobe quando a nova resposta difere de uma resposta anterior diferente de `pending`. Primeira resposta não conta.
- **"Não vou" com presentes ativos:** o servidor **recusa** sem decisão explícita (`releaseGifts: true | false`). `true` devolve os itens à lista (`released_at` e `items.status = 'available'`, o que já dispara o broadcast). `false` mantém as reservas.
- **Remover um acompanhante que deu presentes:** os presentes passam para o representante (o nome registrado no momento da reserva continua guardado).
- **Corrida decisão × reserva:** `submit_rsvp` e `reserve_item` travam a linha do convite (`for update`) para que uma reserva não entre depois de um "não vou" processado.

### 7.3 Funções do banco e API

Convenção atual mantida: leitura pública só por código, escrita só por função serverless (`service_role`).

- `invite_state(p_code)` → tipo, texto, resposta, limite de acompanhantes, pessoas, e os presentes do próprio convite (título e quem deu). Substitui `invite_label` / `invite_phone` na tela nova (as antigas permanecem enquanto o código as usar).
- `available_items(p_code)`: além de checar o convite, **levanta erro `rsvp_required`** (código próprio, distinto de `invalid_invite`) se `rsvp <> 'going'`.
- `submit_rsvp(...)` (só `service_role`) chamado por **`/api/rsvp`**: validação com zod, honeypot, rate limit por IP, normalização de telefone, limites por tipo.
- `reserve_item(...)` passa a receber o `guest_id`, **exige `rsvp = 'going'`**, confere que a pessoa pertence ao convite do `code` e grava `invite_id`/`guest_id` e a cópia de nome e telefone. `/api/reserve` muda o payload: `{ itemId, code, guestId, idempotencyKey, website }`. Saem nome, telefone e e-mail digitados (já são conhecidos); a ciência da privacidade passa para a tela de confirmação.
- Admin (RLS `is_admin()`): edita pessoas e define manualmente a resposta (para quem não usa o link e avisou por WhatsApp).
- Realtime: `invites` e `invite_guests` entram na publicação para o painel atualizar ao vivo.

### 7.4 Experiência do convidado

Fluxo ao abrir `/c/<código>`:

1. Convite conferido (como hoje). `invite_state` carrega junto.
2. Animação (uma vez por sessão; "Pular" continua e leva à confirmação).
3. Conforme a resposta: **pendente** → cartão de confirmação; **vai** → lista; **não vou** → tela "Sentiremos sua falta" com o botão "Mudei de ideia".

Cartão de confirmação (passos num único cartão, transições suaves, lacre como elemento visual):

```
 1  "Maria, você vai?"          [ Vou, com alegria ]  [ Não poderei ir ]
 2  (família) "Qual é o seu nome?"
 3  "Vai levar alguém?"         [ Sim ]  [ Não ]
    Sim → nome + telefone (opcional), "adicionar outra pessoa" até o limite
 4  resumo + aviso de privacidade + [ Confirmar presença ]
    → o lacre "carimba", "Presença confirmada" e o cartão se dissolve na lista
```

- Texto do botão final da animação muda de "Ver a lista de presentes" para "Continuar" (ou similar); ajustes ficam em `siteConfig.intro`.
- **"Minha presença"** (chip no topo da lista, abre uma folha deslizante no celular): ver e editar acompanhantes, mudar para "não vou" (com a pergunta sobre os presentes), ver "Meus presentes" e quem deu cada um.
- **Escolher presente:** o formulário de reserva vira uma confirmação curta com "Quem está dando este presente?" (chips com os nomes; some se só há uma pessoa; padrão: representante). Mantêm-se conflito, idempotência e modal de agradecimento.
- Estados de erro e carregamento tratados com a mesma linguagem visual (falha de rede, convite revogado, limite de tentativas).
- Mobile-first: folhas de baixo para cima, alvos de toque ≥ 44 px, teclado numérico no telefone, `safe-area`, sem rolagem horizontal; no desktop o cartão fica centralizado. Só `transform` e `opacity` nas animações; `prefers-reduced-motion` troca por fades curtos.
- Textos novos em `siteConfig.rsvp` (editáveis sem tocar na animação).

### 7.5 Painel

- **Criar convite:** seletor **Pessoa | Família** acima do campo de vários nomes (vale para o lote); editar o tipo no modal de edição. Mudar de família para pessoa com mais de 1 acompanhante é recusado com aviso.
- **Convites:** colunas Tipo, Presença (selo pendente / vai / não vai, mais "mudou de ideia" com a data), Pessoas, Presentes; filtro por presença; linha expansível com as pessoas e os presentes de cada uma.
- **Visão geral:** novos números (convites confirmados, pessoas confirmadas, recusados, pendentes).
- **Reservas:** nova coluna "Dado por" e o convite de origem; CSV acompanha.

### 7.6 Migração dos dados atuais

- Convites existentes viram `kind = 'person'`, `rsvp = 'pending'`.
- As reservas antigas **não guardam o convite** (só nome e telefone). Tentativa de vínculo por telefone igual ao do convite; convites vinculados viram `going` com o representante criado, para ninguém perder o acesso nem a reserva. Reservas sem vínculo continuam valendo e aparecem no painel como "sem convite".
- Antes de aplicar em produção, conferir quantas reservas reais existem (ver pergunta aberta).

### 7.7 Segurança

- Gate duplo no banco: `available_items` e `reserve_item` recusam quem não é `going`.
- `invite_guests` fechada para anon; leitura só pela função e só do convite do código.
- `/api/rsvp`: rate limit, honeypot, zod no cliente e no servidor, sem PII em logs.
- Código do convite continua capacidade única: não devolver dados de outros convites, nem listas de convites.

### 7.8 Testes

- SQL (RLS e funções): pendente e recusado não listam nem reservam; `going` sim; pessoa de outro convite recusada; limites 1 e 5; "não vou" sem decisão sobre presentes recusado; devolver e manter funcionam; trigger dos limites; corrida entre "não vou" e reserva.
- Unitários: schemas, regras de limite, normalização de telefone dos acompanhantes.
- E2E (viewport mobile e desktop): primeira visita (animação → confirmação → lista), "não vou" e voltar atrás, família com acompanhantes, escolha de presente por outra pessoa, painel refletindo o estado.
- Acessibilidade: foco preso nas folhas, leitura de leitor de tela dos passos, contraste.

## 8. Decisões minhas (para você conferir)

- Estados guardados: `pending | going | declined`; "mudou de ideia" é contador, não estado.
- Na família, a tela pede o nome do representante; na pessoa, usa o texto do convite.
- Acompanhante: nome obrigatório, telefone opcional (criança e idoso nem sempre têm celular).
- Formulário de reserva deixa de pedir nome, telefone e e-mail; a ciência da privacidade passa para a confirmação.
- Remover acompanhante com presentes: os presentes passam para o representante.
- No "não vou", acompanhantes ficam guardados, mas não contam.
- Admin pode definir a resposta e editar pessoas.

## 9. O que fica com o construtor

Estrutura de componentes e hooks, nomes finos das colunas/funções/errcodes, coreografia exata dos passos e do carimbo do lacre, microcopy, layout das folhas e do painel, ordem das migrações em partes, estratégia de cache do `invite_state`.

## 10. Perguntas abertas

1. **Já foram enviados links ou já existem reservas reais em produção?** Define se a migração de 7.6 precisa de cuidado extra ou se pode ser direta.
