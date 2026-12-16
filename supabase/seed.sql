-- Apenas ambiente local. Em produção os 2 e-mails reais são inseridos manualmente (docs/DEPLOY.md).
insert into public.admins (email) values ('admin@example.test') on conflict do nothing;
