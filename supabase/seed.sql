-- Apenas ambiente local. Em produção os 2 e-mails reais são inseridos manualmente (docs/DEPLOY.md).
insert into public.admins (email) values ('admin@example.test') on conflict do nothing;

-- Convites e itens de exemplo para desenvolver e testar a confirmação de presença localmente.
insert into public.invites (code, label, phone, kind) values
  ('pessoa0001', 'Maria Souza', '5511999990001', 'person'),
  ('familia001', 'Família Silva', '5511999990002', 'family'),
  ('recusou001', 'Carlos Lima', null, 'person')
on conflict (code) do nothing;

insert into public.items (title, description, price_cents)
select v.title, v.description, v.price_cents
from (values
  ('Jogo de panelas antiaderentes', 'Conjunto com 5 peças.', 45990),
  ('Aparelho de jantar', 'Porcelana branca, 20 peças.', 38900),
  ('Cafeteira elétrica', 'Capacidade para 30 xícaras.', 21990),
  ('Jogo de toalhas', 'Algodão egípcio, 5 peças.', 17990),
  ('Liquidificador', 'Potência de 1200 W.', 29990),
  ('Edredom queen', 'Percal 400 fios.', 35990)
) as v(title, description, price_cents)
where not exists (select 1 from public.items i where i.title = v.title);
