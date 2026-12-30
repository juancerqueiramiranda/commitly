-- Quem aceitou aparecer na aba "Todos" do ranking. Os números não ficam aqui:
-- cada app lê a sequência direto do GitHub.
create table public.ranking_members (
  github_id text primary key check (length(github_id) between 1 and 100),
  joined_at timestamptz not null default now()
);

-- Sem nenhuma regra de acesso: só a função "ranking" lê e escreve.
alter table public.ranking_members enable row level security;
revoke all on public.ranking_members from anon, authenticated;
grant select, insert, delete on public.ranking_members to service_role;
