-- O e-mail do convidado passa a ser opcional na reserva (nome e telefone já vêm preenchidos pelo convite).
alter table public.reservations alter column guest_email drop not null;

-- O formulário de reserva preenche o telefone com o WhatsApp do convite. Só quem tem o código do link lê, e só o número daquele convite.
create function public.invite_phone(p_code text) returns text
language sql stable security definer set search_path = '' as $$
  select i.phone from public.invites i where i.code = p_code
$$;
revoke all on function public.invite_phone(text) from public;
grant execute on function public.invite_phone(text) to anon, authenticated;
