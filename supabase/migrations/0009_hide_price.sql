-- O preco deixa de sair do banco para os convidados: a lista traz apenas a posicao do item na ordem de preco (price_rank), que alimenta "Ordenar por".
drop function public.available_items(text);
create function public.available_items(p_code text)
returns table (id uuid, title text, description text, price_rank integer, images text[], video_url text, source_url text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.invites v where v.code = p_code) then
    raise exception 'invalid_invite' using errcode = '42501';
  end if;
  return query
    select i.id, i.title, i.description,
           (row_number() over (order by i.price_cents asc nulls last, i.title))::integer,
           i.images, i.video_url, i.source_url
    from public.items i
    where i.status = 'available'
    order by 4, 2;
end $$;
revoke all on function public.available_items(text) from public;
grant execute on function public.available_items(text) to anon, authenticated;
