-- Reservas feitas antes da confirmação de presença não guardam o convite (só nome e telefone).
-- Quando o telefone da reserva é o de exatamente um convite de pessoa, ligamos os dois e marcamos o convite como "vou",
-- para ninguém perder o acesso nem o presente. Reservas sem ligação seguem valendo e aparecem no painel como "sem convite".
create function public._backfill_rsvp() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_n integer := 0;
  r record;
  v_guest uuid;
begin
  for r in
    select i.id as invite_id, i.label, i.phone
    from public.invites i
    where i.kind = 'person'
      and i.phone is not null
      and (select count(*) from public.invites j where j.phone = i.phone) = 1
      and exists (
        select 1 from public.reservations x
        where x.invite_id is null and regexp_replace(coalesce(x.guest_phone, ''), '\D', '', 'g') = i.phone
      )
  loop
    select g.id into v_guest from public.invite_guests g where g.invite_id = r.invite_id and g.is_rep;
    if v_guest is null then
      if char_length(r.label) < 2 then
        continue;
      end if;
      insert into public.invite_guests (invite_id, name, phone, is_rep, position)
      values (r.invite_id, left(r.label, 100), r.phone, true, 0)
      returning id into v_guest;
    end if;

    update public.reservations x set invite_id = r.invite_id, guest_id = v_guest
      where x.invite_id is null and regexp_replace(coalesce(x.guest_phone, ''), '\D', '', 'g') = r.phone;
    update public.invites set rsvp = 'going', rsvp_at = coalesce(rsvp_at, now())
      where id = r.invite_id and rsvp <> 'going';
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public._backfill_rsvp() from public, anon, authenticated, service_role;

select public._backfill_rsvp();
