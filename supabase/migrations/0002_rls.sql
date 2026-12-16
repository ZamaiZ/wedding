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
