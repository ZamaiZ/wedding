-- WhatsApp opcional do convidado, guardado sem máscara e com o prefixo do Brasil (ex.: 5511947219594).
-- 55 + DDD (2 dígitos) + celular de 9 dígitos começando em 9. Só o painel lê (a tabela continua fechada para anon).
alter table public.invites
  add column phone text check (phone is null or phone ~ '^55[1-9][0-9]9[0-9]{8}$');
