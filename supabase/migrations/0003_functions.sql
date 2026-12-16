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
