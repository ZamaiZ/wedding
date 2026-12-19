-- Só quem confirmou presença chega à lista e reserva presentes. A regra vive aqui, no banco: a tela é só reflexo dela.

-- Mesma lista de antes, com o gate: convite inexistente = invalid_invite (42501); convite sem "vou" = rsvp_required (P0403).
create or replace function public.available_items(p_code text)
returns table (id uuid, title text, description text, price_rank integer, images text[], video_url text, source_url text)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_rsvp text;
begin
  select v.rsvp into v_rsvp from public.invites v where v.code = p_code;
  if not found then
    raise exception 'invalid_invite' using errcode = '42501';
  end if;
  if v_rsvp <> 'going' then
    raise exception 'rsvp_required' using errcode = 'P0403';
  end if;
  return query
    select i.id, i.title, i.description,
           (row_number() over (order by i.price_cents asc nulls last, i.title))::integer,
           i.images, i.video_url, i.source_url
    from public.items i
    where i.status = 'available'
    order by 4, 2;
end $$;

-- Reserva por pessoa: o convite precisa estar com "vou" e a pessoa precisa ser dele.
-- Retorna 'ok' | 'conflict' | 'not_going' | 'forbidden'. A linha do convite fica travada (for share) enquanto a reserva acontece:
-- um "não vou" simultâneo (for update em submit_rsvp) espera, e depois enxerga a reserva para decidir sobre ela.
drop function public.reserve_item(uuid, text, text, text, uuid);

create function public.reserve_item(p_item_id uuid, p_code text, p_guest_id uuid, p_key uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.invites;
  g public.invite_guests;
  v_rows integer;
begin
  select * into v from public.invites i where i.code = p_code for share;
  if not found then
    return 'forbidden';
  end if;
  if v.rsvp <> 'going' then
    return 'not_going';
  end if;
  select * into g from public.invite_guests x where x.id = p_guest_id and x.invite_id = v.id;
  if not found then
    return 'forbidden';
  end if;

  -- O UPDATE condicional serializa concorrentes na mesma linha: quem chega depois espera o commit e não encontra mais 'available'.
  update public.items set status = 'reserved' where id = p_item_id and status = 'available';
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    -- Item já reservado: se foi por esta mesma tentativa (replay), é sucesso; senão, alguém chegou antes.
    if p_key is not null and exists (
      select 1 from public.reservations r
      where r.idempotency_key = p_key and r.item_id = p_item_id and r.released_at is null
    ) then
      return 'ok';
    end if;
    return 'conflict';
  end if;

  insert into public.reservations (item_id, guest_name, guest_phone, guest_email, idempotency_key, invite_id, guest_id)
  values (p_item_id, g.name, g.phone, null, p_key, v.id, g.id);
  return 'ok';
exception
  when unique_violation then
    -- Corrida: outra transação gravou antes (mesma chave ou mesmo item). O UPDATE acima foi desfeito junto.
    if p_key is not null and exists (
      select 1 from public.reservations r
      where r.idempotency_key = p_key and r.item_id = p_item_id and r.released_at is null
    ) then
      return 'ok';
    end if;
    return 'conflict';
end $$;

revoke all on function public.reserve_item(uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_item(uuid, text, uuid, uuid) to service_role;
