-- Confirmação de presença: leitura do estado do convite, resposta do convidado e resposta definida pelo painel.

-- Tudo o que a tela do convidado precisa, numa chamada: tipo, resposta, pessoas e os presentes escolhidos por este convite.
-- Só devolve dados do convite do código informado; código inexistente devolve null.
create function public.invite_state(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v public.invites;
  v_max integer := 1;
begin
  select * into v from public.invites i where i.code = p_code;
  if not found then
    return null;
  end if;
  if v.kind = 'family' then
    v_max := 5;
  end if;
  return jsonb_build_object(
    'kind', v.kind,
    'label', v.label,
    'rsvp', v.rsvp,
    'phone', v.phone,
    'maxExtra', v_max,
    'changes', v.rsvp_changes,
    'guests', coalesce((
      select jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name, 'phone', g.phone, 'isRep', g.is_rep) order by g.is_rep desc, g.position, g.created_at)
      from public.invite_guests g where g.invite_id = v.id
    ), '[]'::jsonb),
    'gifts', coalesce((
      select jsonb_agg(jsonb_build_object('reservationId', r.id, 'itemId', r.item_id, 'title', it.title, 'guestId', r.guest_id, 'guestName', coalesce(gg.name, r.guest_name)) order by r.created_at)
      from public.reservations r join public.items it on it.id = r.item_id
      left join public.invite_guests gg on gg.id = r.guest_id
      where r.invite_id = v.id and r.released_at is null
    ), '[]'::jsonb)
  );
end $$;
revoke all on function public.invite_state(text) from public;
grant execute on function public.invite_state(text) to anon, authenticated;

-- Aplica a resposta num convite já travado (for update). Interna: quem chama é submit_rsvp ou admin_set_rsvp.
--   'gifts_decision' = quem recusa tem presentes e ainda não disse se mantém (p_release null).
-- O contador "mudou de ideia" só sobe quando a resposta vira entre "vai" e "não vai".
create function public._apply_rsvp(p_invite public.invites, p_new text, p_release boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
  v_flip boolean;
  v_changed_at timestamptz;
begin
  if p_new = 'declined' then
    select count(*) into v_count from public.reservations r where r.invite_id = p_invite.id and r.released_at is null;
    if v_count > 0 and p_release is null then
      return jsonb_build_object('status', 'gifts_decision', 'count', v_count);
    end if;
    if v_count > 0 and p_release then
      update public.items set status = 'available'
        where id in (select r.item_id from public.reservations r where r.invite_id = p_invite.id and r.released_at is null);
      update public.reservations set released_at = now() where invite_id = p_invite.id and released_at is null;
    end if;
  end if;

  v_flip := p_invite.rsvp in ('going', 'declined') and p_new in ('going', 'declined') and p_invite.rsvp <> p_new;
  if v_flip then
    v_changed_at := now();
  end if;
  update public.invites set
    rsvp = p_new,
    rsvp_at = now(),
    rsvp_changes = rsvp_changes + (v_flip)::int,
    rsvp_changed_at = coalesce(v_changed_at, rsvp_changed_at)
  where id = p_invite.id;
  return jsonb_build_object('status', 'ok');
end $$;
revoke all on function public._apply_rsvp(public.invites, text, boolean) from public, anon, authenticated;

-- Resposta do convidado (chamada só por /api/rsvp, com a chave de serviço).
--   p_companions: [{id?, name, phone?}]. Quem tem id deste convite é atualizado; sem id é novo; quem foi omitido sai (os presentes dele passam ao representante).
--   Status: ok | gifts_decision (count) | invalid_invite | too_many | invalid.
create function public.submit_rsvp(p_code text, p_going boolean, p_rep_name text, p_companions jsonb, p_release_gifts boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v public.invites;
  v_max integer := 1;
  v_comps jsonb := coalesce(p_companions, '[]'::jsonb);
  v_name text;
  v_phone text;
  v_id uuid;
  v_rep uuid;
  v_keep uuid[] := '{}';
  v_elem jsonb;
  v_pos integer;
begin
  select * into v from public.invites i where i.code = p_code for update;
  if not found then
    return jsonb_build_object('status', 'invalid_invite');
  end if;
  if not p_going then
    return public._apply_rsvp(v, 'declined', p_release_gifts);
  end if;

  if jsonb_typeof(v_comps) <> 'array' then
    return jsonb_build_object('status', 'invalid');
  end if;
  if v.kind = 'family' then
    v_max := 5;
  end if;
  if jsonb_array_length(v_comps) > v_max then
    return jsonb_build_object('status', 'too_many');
  end if;

  -- representante: pessoa usa o texto do convite; família informa o próprio nome
  if v.kind = 'family' then
    v_name := btrim(regexp_replace(coalesce(p_rep_name, ''), '\s+', ' ', 'g'));
  else
    v_name := v.label;
  end if;
  if char_length(v_name) not between 2 and 100 then
    return jsonb_build_object('status', 'invalid');
  end if;

  -- valida todos os acompanhantes antes de gravar qualquer coisa
  for v_elem in select e from jsonb_array_elements(v_comps) as e loop
    if jsonb_typeof(v_elem) <> 'object'
       or char_length(btrim(regexp_replace(coalesce(v_elem ->> 'name', ''), '\s+', ' ', 'g'))) not between 2 and 100
       or (nullif(btrim(coalesce(v_elem ->> 'phone', '')), '') is not null and (v_elem ->> 'phone') !~ '^55[1-9][0-9]9[0-9]{8}$') then
      return jsonb_build_object('status', 'invalid');
    end if;
    if (v_elem ->> 'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select g.id into v_id from public.invite_guests g
        where g.id = (v_elem ->> 'id')::uuid and g.invite_id = v.id and not g.is_rep;
      if v_id is not null then
        v_keep := v_keep || v_id;
      end if;
    end if;
  end loop;

  select g.id into v_rep from public.invite_guests g where g.invite_id = v.id and g.is_rep;
  if v_rep is null then
    insert into public.invite_guests (invite_id, name, phone, is_rep, position) values (v.id, v_name, v.phone, true, 0);
  else
    update public.invite_guests set name = v_name, phone = v.phone where id = v_rep;
  end if;

  -- quem foi omitido sai primeiro (libera vaga para os novos)
  delete from public.invite_guests g where g.invite_id = v.id and not g.is_rep and g.id <> all (v_keep);

  v_pos := 0;
  for v_elem in select e from jsonb_array_elements(v_comps) as e loop
    v_pos := v_pos + 1;
    v_name := btrim(regexp_replace(v_elem ->> 'name', '\s+', ' ', 'g'));
    v_phone := nullif(btrim(coalesce(v_elem ->> 'phone', '')), '');
    v_id := null;
    if (v_elem ->> 'id') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select g.id into v_id from public.invite_guests g
        where g.id = (v_elem ->> 'id')::uuid and g.invite_id = v.id and not g.is_rep;
    end if;
    if v_id is null then
      insert into public.invite_guests (invite_id, name, phone, is_rep, position) values (v.id, v_name, v_phone, false, v_pos);
    else
      update public.invite_guests set name = v_name, phone = v_phone, position = v_pos where id = v_id;
    end if;
  end loop;

  return public._apply_rsvp(v, 'going', null);
end $$;
revoke all on function public.submit_rsvp(text, boolean, text, jsonb, boolean) from public, anon, authenticated;
grant execute on function public.submit_rsvp(text, boolean, text, jsonb, boolean) to service_role;

-- Resposta definida pelo painel (convidado que avisou por outro meio). Mesmos status de submit_rsvp.
create function public.admin_set_rsvp(p_invite_id uuid, p_rsvp text, p_release_gifts boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v public.invites;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_rsvp not in ('pending', 'going', 'declined') then
    return jsonb_build_object('status', 'invalid');
  end if;
  select * into v from public.invites i where i.id = p_invite_id for update;
  if not found then
    return jsonb_build_object('status', 'invalid_invite');
  end if;
  if p_rsvp = 'going' and not exists (select 1 from public.invite_guests g where g.invite_id = v.id and g.is_rep) then
    if char_length(v.label) < 2 then
      return jsonb_build_object('status', 'invalid');
    end if;
    insert into public.invite_guests (invite_id, name, phone, is_rep, position) values (v.id, left(v.label, 100), v.phone, true, 0);
  end if;
  return public._apply_rsvp(v, p_rsvp, p_release_gifts);
end $$;
revoke all on function public.admin_set_rsvp(uuid, text, boolean) from public, anon;
grant execute on function public.admin_set_rsvp(uuid, text, boolean) to authenticated;
