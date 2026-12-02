-- =====================================================================
-- Futevôlei Stats — schema inicial (M0)
-- Tabelas: players, groups, group_members, matches
-- Regras de acesso (RLS): cada usuário só enxerga os grupos de que participa.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

create table public.players (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (length(trim(name)) between 1 and 60),
  -- e-mail sempre minúsculo; telefone só dígitos com DDI (ex.: 5511999998888)
  email       text unique check (email = lower(email)),
  phone       text unique check (phone ~ '^[0-9]{10,15}$'),
  -- null = convidado (sem conta)
  user_id     uuid unique references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table public.groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(trim(name)) between 1 and 60),
  invite_code  text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_by   uuid not null references public.players (id),
  created_at   timestamptz not null default now()
);

create table public.group_members (
  group_id   uuid not null references public.groups (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  role       text not null default 'member' check (role in ('admin', 'member')),
  joined_at  timestamptz not null default now(),
  primary key (group_id, player_id)
);

create index group_members_player_idx on public.group_members (player_id);

-- Cada linha é UM set. Sets do mesmo confronto compartilham series_id.
create table public.matches (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups (id) on delete cascade,
  played_at   timestamptz not null default now(),
  created_by  uuid not null references public.players (id),
  a1          uuid not null references public.players (id),
  a2          uuid not null references public.players (id),
  b1          uuid not null references public.players (id),
  b2          uuid not null references public.players (id),
  score_a     int not null check (score_a >= 0),
  score_b     int not null check (score_b >= 0),
  series_id   uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint matches_distinct_players check (
    a1 <> a2 and a1 <> b1 and a1 <> b2 and
    a2 <> b1 and a2 <> b2 and
    b1 <> b2
  ),
  constraint matches_no_draw check (score_a <> score_b)
);

create index matches_group_played_idx on public.matches (group_id, played_at desc, created_at desc);
create index matches_series_idx on public.matches (series_id) where series_id is not null;

-- ---------------------------------------------------------------------
-- Funções auxiliares
-- security definer: rodam com permissão do dono, para as regras de acesso
-- poderem consultar group_members sem cair em recursão de RLS.
-- ---------------------------------------------------------------------

create function public.current_player_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select id from public.players where user_id = auth.uid()
$$;

create function public.is_group_member(gid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and player_id = public.current_player_id()
  )
$$;

create function public.is_group_admin(gid uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and player_id = public.current_player_id() and role = 'admin'
  )
$$;

-- Os 4 jogadores da partida precisam ser membros do grupo.
create function public.players_in_group(gid uuid, p1 uuid, p2 uuid, p3 uuid, p4 uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select count(*) = 4 from public.group_members
  where group_id = gid and player_id in (p1, p2, p3, p4)
$$;

-- ---------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------

-- Criar grupo: único caminho é esta função. Ela cria o grupo e já coloca
-- quem criou como admin, numa só transação. (Um insert direto não conseguiria
-- devolver o grupo criado, porque a regra de leitura exige ser membro.)
create function public.create_group(group_name text)
returns public.groups
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
  g  public.groups;
begin
  if me is null then
    raise exception 'usuário sem jogador vinculado';
  end if;
  insert into public.groups (name, created_by)
  values (group_name, me)
  returning * into g;
  insert into public.group_members (group_id, player_id, role)
  values (g.id, me, 'admin');
  return g;
end;
$$;

-- Em partidas: atualiza updated_at e impede trocar grupo ou autor.
create function public.matches_before_update()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.group_id <> old.group_id or new.created_by <> old.created_by then
    raise exception 'group_id e created_by não podem ser alterados';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger matches_before_update
before update on public.matches
for each row execute function public.matches_before_update();

-- Em membros: o único campo editável é role (admin pode promover/rebaixar).
create function public.group_members_before_update()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.group_id <> old.group_id or new.player_id <> old.player_id then
    raise exception 'só o papel (role) do membro pode ser alterado';
  end if;
  return new;
end;
$$;

create trigger group_members_before_update
before update on public.group_members
for each row execute function public.group_members_before_update();

-- ---------------------------------------------------------------------
-- Regras de acesso (Row Level Security)
-- ---------------------------------------------------------------------

alter table public.players       enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.matches       enable row level security;

-- players ---------------------------------------------------------------
-- Vê: a si mesmo e quem está em algum grupo em comum.
create policy players_select on public.players
for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1 from public.group_members gm
    where gm.player_id = players.id and public.is_group_member(gm.group_id)
  )
);

-- Cria: o próprio jogador (vinculado ao login) ou um convidado (sem login).
create policy players_insert on public.players
for insert to authenticated
with check (user_id is null or user_id = auth.uid());

-- Edita: o próprio cadastro, ou um convidado de um grupo onde é admin.
create policy players_update on public.players
for update to authenticated
using (
  user_id = auth.uid()
  or (
    user_id is null and exists (
      select 1 from public.group_members gm
      where gm.player_id = players.id and public.is_group_admin(gm.group_id)
    )
  )
)
with check (user_id is null or user_id = auth.uid());

-- groups ----------------------------------------------------------------
create policy groups_select on public.groups
for select to authenticated
using (public.is_group_member(id));

-- Sem policy de insert: grupos são criados só pela função create_group().

create policy groups_update on public.groups
for update to authenticated
using (public.is_group_admin(id))
with check (public.is_group_admin(id));

create policy groups_delete on public.groups
for delete to authenticated
using (public.is_group_admin(id));

-- group_members ---------------------------------------------------------
create policy group_members_select on public.group_members
for select to authenticated
using (public.is_group_member(group_id));

-- Qualquer membro adiciona outros (ex.: convidados), sempre como 'member'.
-- Entrar pelo link de convite será feito por uma função (RPC) no M1.
create policy group_members_insert on public.group_members
for insert to authenticated
with check (public.is_group_member(group_id) and role = 'member');

create policy group_members_update on public.group_members
for update to authenticated
using (public.is_group_admin(group_id))
with check (public.is_group_admin(group_id));

-- Remove: o admin remove qualquer um; cada um pode sair do grupo.
create policy group_members_delete on public.group_members
for delete to authenticated
using (
  public.is_group_admin(group_id)
  or player_id = public.current_player_id()
);

-- matches ---------------------------------------------------------------
create policy matches_select on public.matches
for select to authenticated
using (public.is_group_member(group_id));

create policy matches_insert on public.matches
for insert to authenticated
with check (
  public.is_group_member(group_id)
  and created_by = public.current_player_id()
  and public.players_in_group(group_id, a1, a2, b1, b2)
);

-- Edita/exclui: quem registrou ou o admin do grupo.
create policy matches_update on public.matches
for update to authenticated
using (
  created_by = public.current_player_id() or public.is_group_admin(group_id)
)
with check (public.players_in_group(group_id, a1, a2, b1, b2));

create policy matches_delete on public.matches
for delete to authenticated
using (
  created_by = public.current_player_id() or public.is_group_admin(group_id)
);

-- Funções auxiliares não devem ser chamadas por visitantes sem login.
revoke execute on function public.current_player_id()            from anon, public;
revoke execute on function public.is_group_member(uuid)          from anon, public;
revoke execute on function public.is_group_admin(uuid)           from anon, public;
revoke execute on function public.players_in_group(uuid, uuid, uuid, uuid, uuid) from anon, public;
revoke execute on function public.create_group(text)             from anon, public;
grant  execute on function public.create_group(text)             to authenticated;
grant  execute on function public.current_player_id()            to authenticated;
grant  execute on function public.is_group_member(uuid)          to authenticated;
grant  execute on function public.is_group_admin(uuid)           to authenticated;
grant  execute on function public.players_in_group(uuid, uuid, uuid, uuid, uuid) to authenticated;
