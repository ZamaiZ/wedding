-- O link de referência (loja do produto) passa a aparecer para os convidados.
-- Só links http(s): impede esquemas como javascript: ou data: no botão "Ver na loja".
alter table public.items
  add constraint items_source_url_http
  check (source_url is null or (source_url ~* '^https?://' and char_length(source_url) <= 2000))
  not valid;

alter table public.items validate constraint items_source_url_http;

-- create or replace view só aceita colunas novas no fim da lista.
create or replace view public.public_items as
  select id, title, description, price_cents, images, video_url, source_url
  from public.items
  where status = 'available';
