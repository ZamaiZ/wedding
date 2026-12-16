-- Tabelas base. RLS e permissões em 0002.
create table public.items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 2000),
  price_cents integer check (price_cents is null or price_cents >= 0),
  images text[] not null default '{}',
  video_url text,
  source_url text,
  status text not null default 'available' check (status in ('available', 'reserved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items (id) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 2 and 100),
  guest_phone text not null check (char_length(guest_phone) between 8 and 20),
  guest_email text not null check (char_length(guest_email) between 3 and 254),
  created_at timestamptz not null default now(),
  released_at timestamptz
);

-- No máximo 1 reserva ativa por item.
create unique index reservations_one_active_per_item
  on public.reservations (item_id) where released_at is null;

create table public.admins (
  email text primary key check (email = lower(email))
);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger items_touch before update on public.items
  for each row execute function public.touch_updated_at();
