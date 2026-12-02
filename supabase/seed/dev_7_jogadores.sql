-- DADOS DE TESTE (não é migração; não rodar em produção)
-- Cria 7 convidados fictícios e adiciona ao grupo criado mais recentemente.
-- Para escolher outro grupo, troque o select do "alvo" por:
--   select id from public.groups where name = 'Nome do grupo'

with alvo as (
  select id from public.groups order by created_at desc limit 1
),
novos as (
  insert into public.players (name)
  values ('Tatu'), ('Marcão'), ('Juju'), ('Pedrinho'), ('Lelê'), ('Gabi'), ('Rafa Pé de Pano')
  returning id
)
insert into public.group_members (group_id, player_id, role)
select alvo.id, novos.id, 'member'
from alvo cross join novos;

-- Conferência: jogadores do grupo
select g.name as grupo, p.name as jogador, gm.role
from public.group_members gm
join public.groups g on g.id = gm.group_id
join public.players p on p.id = gm.player_id
where g.id = (select id from public.groups order by created_at desc limit 1)
order by p.name;
