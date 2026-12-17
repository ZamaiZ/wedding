-- Ajustes do painel compartilhados entre os administradores (ex.: texto da mensagem de convite no WhatsApp).
-- Só o painel lê e grava; a tabela fica fechada para anon.
create table public.app_settings (
  key text primary key check (char_length(key) between 1 and 60),
  value text not null check (char_length(value) <= 1000),
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, insert, update, delete on public.app_settings to authenticated;

create policy app_settings_admin_all on public.app_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
