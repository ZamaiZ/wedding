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
