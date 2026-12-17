-- O site só abre com um link de convite válido: a lista de presentes passa a sair do banco apenas com o código do convite.
create function public.available_items(p_code text)
returns table (id uuid, title text, description text, price_cents integer, images text[], video_url text, source_url text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.invites v where v.code = p_code) then
    raise exception 'invalid_invite' using errcode = '42501';
  end if;
  return query
    select i.id, i.title, i.description, i.price_cents, i.images, i.video_url, i.source_url
    from public.items i
    where i.status = 'available';
end $$;
revoke all on function public.available_items(text) from public;
grant execute on function public.available_items(text) to anon, authenticated;

-- A vitrine aberta (view) deixa de ser legível por quem não tem convite.
revoke all on public.public_items from anon, authenticated;
