-- Projetos novos do Supabase não liberam tabelas novas para a API automaticamente.
-- Liberamos só para usuários logados (authenticated); o que cada um vê/altera
-- continua controlado pelas regras de RLS da migração inicial.
-- Visitantes sem login (anon) continuam sem acesso nenhum.

grant select, insert, update, delete on public.players       to authenticated;
grant select, insert, update, delete on public.groups        to authenticated;
grant select, insert, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.matches       to authenticated;
