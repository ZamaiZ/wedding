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


-- Admin = e-mail do JWT presente na allowlist `admins`.
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admins a
    where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

alter table public.items enable row level security;
alter table public.reservations enable row level security;
alter table public.admins enable row level security;
alter table public.rate_limits enable row level security;

-- Nada de acesso direto para anon; authenticated só passa pelas policies de admin.
revoke all on public.items, public.reservations, public.admins, public.rate_limits from anon, authenticated;

grant select, insert, update, delete on public.items to authenticated;
grant select on public.reservations to authenticated;

create policy items_admin_all on public.items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy reservations_admin_select on public.reservations
  for select to authenticated using (public.is_admin());

-- Vitrine pública: só itens disponíveis, sem source_url. A view roda com os privilégios do dono (de propósito).
create view public.public_items as
  select id, title, description, price_cents, images, video_url
  from public.items
  where status = 'available';
revoke all on public.public_items from public;
grant select on public.public_items to anon, authenticated;

-- Painel admin recebe novas reservas em tempo real (RLS filtra por is_admin()).
alter publication supabase_realtime add table public.reservations;


-- Reserva atômica: o UPDATE condicional serializa concorrentes na mesma linha.
create function public.reserve_item(p_item_id uuid, p_name text, p_phone text, p_email text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_rows integer;
begin
  update public.items set status = 'reserved' where id = p_item_id and status = 'available';
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return 'conflict';
  end if;
  insert into public.reservations (item_id, guest_name, guest_phone, guest_email)
  values (p_item_id, p_name, p_phone, lower(p_email));
  return 'ok';
end $$;
revoke all on function public.reserve_item(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.reserve_item(uuid, text, text, text) to service_role;

create function public.release_reservation(p_item_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.reservations set released_at = now() where item_id = p_item_id and released_at is null;
  update public.items set status = 'available' where id = p_item_id;
end $$;
revoke all on function public.release_reservation(uuid) from public, anon;
grant execute on function public.release_reservation(uuid) to authenticated;

-- true = permitido; false = limite estourado na janela.
create function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  insert into public.rate_limits as r (key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                        then now() else r.window_start end,
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                 then 1 else r.count + 1 end
  returning count into v_count;
  return v_count <= p_limit;
end $$;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;


-- Avisa os convidados (canal público "items") só com {item_id, status}. Nenhum dado pessoal.
create function public.notify_item_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform realtime.send(jsonb_build_object('item_id', old.id, 'status', 'reserved'), 'item_changed', 'items', false);
    return old;
  end if;
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    perform realtime.send(jsonb_build_object('item_id', new.id, 'status', new.status), 'item_changed', 'items', false);
  end if;
  return new;
end $$;

create trigger items_notify after insert or update or delete on public.items
  for each row execute function public.notify_item_change();


insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy item_images_admin_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'item-images' and public.is_admin());
create policy item_images_admin_update on storage.objects
  for update to authenticated using (bucket_id = 'item-images' and public.is_admin());
create policy item_images_admin_delete on storage.objects
  for delete to authenticated using (bucket_id = 'item-images' and public.is_admin());


