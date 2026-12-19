-- Confirmação de presença: tipo do convite (pessoa ou família), resposta, pessoas do convite e vínculo das reservas.

alter table public.invites
  add column kind text not null default 'person' check (kind in ('person', 'family')),
  add column rsvp text not null default 'pending' check (rsvp in ('pending', 'going', 'declined')),
  add column rsvp_at timestamptz,
  -- quantas vezes a resposta virou entre "vai" e "não vai" (a primeira resposta não conta): é o marcador "mudou de ideia"
  add column rsvp_changes integer not null default 0 check (rsvp_changes >= 0),
  add column rsvp_changed_at timestamptz;

-- Pessoas de um convite: o representante (quem recebeu o link) e os acompanhantes.
create table public.invite_guests (
  id uuid primary key default gen_random_uuid(),
  invite_id uuid not null references public.invites (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 100),
  phone text check (phone is null or phone ~ '^55[1-9][0-9]9[0-9]{8}$'),
  is_rep boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create index invite_guests_invite_idx on public.invite_guests (invite_id, position);
-- No máximo 1 representante por convite.
create unique index invite_guests_one_rep on public.invite_guests (invite_id) where is_rep;

alter table public.invite_guests enable row level security;
revoke all on public.invite_guests from anon, authenticated;
grant select, insert, update, delete on public.invite_guests to authenticated;
create policy invite_guests_admin_all on public.invite_guests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Limite de acompanhantes por tipo: pessoa 1, família 5 (o representante não conta).
-- Trava a linha do convite para que inserções simultâneas não furem o limite.
create function public.limit_companions() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_kind text;
  v_max integer := 1;
  v_count integer;
begin
  if new.is_rep then
    return new;
  end if;
  select i.kind into v_kind from public.invites i where i.id = new.invite_id for update;
  select count(*) into v_count from public.invite_guests g
    where g.invite_id = new.invite_id and not g.is_rep and g.id <> new.id;
  if v_kind = 'family' then
    v_max := 5;
  end if;
  if v_count + 1 > v_max then
    raise exception 'too_many_companions' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger invite_guests_limit before insert or update of invite_id, is_rep on public.invite_guests
  for each row execute function public.limit_companions();

-- Quem sai do convite deixa os presentes com o representante (o nome de quem escolheu continua guardado na reserva).
create function public.reassign_gifts() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not old.is_rep then
    update public.reservations r
       set guest_id = (select g.id from public.invite_guests g where g.invite_id = old.invite_id and g.is_rep)
     where r.guest_id = old.id;
  end if;
  return old;
end $$;

create trigger invite_guests_reassign before delete on public.invite_guests
  for each row execute function public.reassign_gifts();

-- A reserva aponta para o convite e para quem dá o presente. Sem convite ou pessoa (apagados), a reserva continua valendo.
alter table public.reservations
  add column invite_id uuid references public.invites (id) on delete set null,
  add column guest_id uuid references public.invite_guests (id) on delete set null;
create index reservations_invite_idx on public.reservations (invite_id);

-- Acompanhante pode não ter celular.
alter table public.reservations alter column guest_phone drop not null;

-- O painel acompanha as respostas ao vivo (RLS filtra por is_admin()).
alter publication supabase_realtime add table public.invites, public.invite_guests;
