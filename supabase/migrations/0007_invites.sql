-- Links de convite: cada linha = um convite com código curto (/c/<code>). O texto aparece no envelope ("Para: <label>").
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  label text not null check (char_length(label) between 1 and 60),
  created_at timestamptz not null default now()
);

alter table public.invites enable row level security;
revoke all on public.invites from anon, authenticated;
grant select, insert, update, delete on public.invites to authenticated;

create policy invites_admin_all on public.invites
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Leitura pública só por código, e só do texto: a tabela continua fechada para anon.
create function public.invite_label(p_code text) returns text
language sql stable security definer set search_path = '' as $$
  select i.label from public.invites i where i.code = p_code
$$;
revoke all on function public.invite_label(text) from public;
grant execute on function public.invite_label(text) to anon, authenticated;
