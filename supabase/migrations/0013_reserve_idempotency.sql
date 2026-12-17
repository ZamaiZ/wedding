-- Reserva idempotente: cada tentativa do formulário leva uma chave (uuid). Reenviar a mesma tentativa (resposta perdida, timeout, duplo toque)
-- devolve 'ok' em vez de 'conflict', e nunca cria uma segunda reserva.
alter table public.reservations add column idempotency_key uuid;

-- Só vale para reservas ativas: depois que o admin libera, a chave pode ser usada de novo.
create unique index reservations_idempotency_key
  on public.reservations (idempotency_key)
  where idempotency_key is not null and released_at is null;

-- A assinatura muda (novo parâmetro com padrão): remove a antiga para não ficar uma sobrecarga ambígua.
drop function public.reserve_item(uuid, text, text, text);

create function public.reserve_item(p_item_id uuid, p_name text, p_phone text, p_email text, p_key uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_rows integer;
begin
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

  insert into public.reservations (item_id, guest_name, guest_phone, guest_email, idempotency_key)
  values (p_item_id, p_name, p_phone, lower(p_email), p_key);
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

revoke all on function public.reserve_item(uuid, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.reserve_item(uuid, text, text, text, uuid) to service_role;
