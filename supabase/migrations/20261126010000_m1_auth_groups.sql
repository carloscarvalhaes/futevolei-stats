-- =====================================================================
-- M1 — login, grupos, convites e convidados
-- Toda criação/vínculo de jogador passa por funções (RPC), para que
-- ninguém consiga "fuçar" e-mails/telefones nem se apropriar de histórico.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Ajustes em players
-- ---------------------------------------------------------------------

-- true quando o jogador foi criado automaticamente no 1º login e ainda
-- precisa escolher o nome/apelido.
alter table public.players add column needs_name boolean not null default false;

-- Privacidade: membros veem só id e nome uns dos outros (nunca e-mail/telefone).
revoke select, insert, update on public.players from authenticated;
grant  select (id, name, user_id, needs_name, created_at) on public.players to authenticated;
-- Cada um só pode mudar o próprio nome (a policy players_update já limita a linha).
grant  update (name, needs_name) on public.players to authenticated;

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Telefone: só dígitos; 10 ou 11 dígitos = número brasileiro sem DDI → prefixa 55.
create function public.normalize_phone(raw text)
returns text
language sql immutable set search_path = ''
as $$
  select case
    when d = '' then null
    when length(d) in (10, 11) then '55' || d
    else d
  end
  from (select regexp_replace(coalesce(raw, ''), '\D', '', 'g') as d) s
$$;

-- Busca exata por e-mail (se tiver @) ou telefone. Uso interno.
create function public.player_by_contact(contact text)
returns public.players
language sql stable security definer set search_path = ''
as $$
  select p.* from public.players p
  where case
    when position('@' in coalesce(contact, '')) > 0 then p.email = lower(trim(contact))
    else p.phone = public.normalize_phone(contact)
  end
  limit 1
$$;

-- ---------------------------------------------------------------------
-- Primeiro login: vincula ao convidado com o mesmo e-mail ou cria jogador
-- ---------------------------------------------------------------------
create function public.ensure_player()
returns public.players
language plpgsql security definer set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  mail text;
  p    public.players;
begin
  if uid is null then
    raise exception 'não autenticado';
  end if;

  select * into p from public.players where user_id = uid;
  if found then
    return p;
  end if;

  -- só usa o e-mail se ele foi confirmado (o link mágico confirma)
  select lower(u.email) into mail
  from auth.users u
  where u.id = uid and u.email_confirmed_at is not null;

  if mail is not null then
    update public.players set user_id = uid
    where email = mail and user_id is null
    returning * into p;
    if found then
      return p;
    end if;
  end if;

  insert into public.players (name, email, user_id, needs_name)
  values (coalesce(nullif(split_part(mail, '@', 1), ''), 'Jogador'), mail, uid, true)
  returning * into p;
  return p;
end;
$$;

-- ---------------------------------------------------------------------
-- Convite
-- ---------------------------------------------------------------------

-- Mostra o nome do grupo antes de entrar (só para quem tem o código).
create function public.group_by_invite(code text)
returns table (id uuid, name text, member_count int)
language sql stable security definer set search_path = ''
as $$
  select g.id, g.name,
         (select count(*)::int from public.group_members gm where gm.group_id = g.id)
  from public.groups g
  where g.invite_code = lower(trim(code))
    and auth.uid() is not null
$$;

create function public.join_group(code text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me  uuid := public.current_player_id();
  gid uuid;
begin
  if me is null then
    raise exception 'usuário sem jogador vinculado';
  end if;
  select g.id into gid from public.groups g where g.invite_code = lower(trim(code));
  if gid is null then
    raise exception 'convite inválido';
  end if;
  insert into public.group_members (group_id, player_id, role)
  values (gid, me, 'member')
  on conflict do nothing;
  return gid;
end;
$$;

-- ---------------------------------------------------------------------
-- Convidados
-- ---------------------------------------------------------------------

-- Procura um jogador pelo e-mail/telefone EXATO. Devolve só id e nome.
create function public.find_player_by_contact(contact text)
returns table (id uuid, name text)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  p public.players;
begin
  if public.current_player_id() is null then
    raise exception 'não autenticado';
  end if;
  p := public.player_by_contact(contact);
  if p.id is not null then
    return query select p.id, p.name;
  end if;
end;
$$;

-- Adiciona ao grupo: o jogador encontrado pelo contato, ou um convidado novo.
create function public.add_guest(gid uuid, guest_name text, contact text default null)
returns table (id uuid, name text)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  p       public.players;
  c       text := nullif(trim(coalesce(contact, '')), '');
  v_mail  text;
  v_phone text;
begin
  if not public.is_group_member(gid) then
    raise exception 'você não é membro deste grupo';
  end if;

  if c is not null then
    p := public.player_by_contact(c);
  end if;

  if p.id is null then
    if nullif(trim(coalesce(guest_name, '')), '') is null then
      raise exception 'informe o nome do convidado';
    end if;
    if c is not null and position('@' in c) > 0 then
      v_mail := lower(c);
    elsif c is not null then
      v_phone := public.normalize_phone(c);
    end if;
    insert into public.players (name, email, phone)
    values (trim(guest_name), v_mail, v_phone)
    returning * into p;
  end if;

  insert into public.group_members (group_id, player_id, role)
  values (gid, p.id, 'member')
  on conflict do nothing;

  return query select p.id, p.name;
end;
$$;

-- ---------------------------------------------------------------------
-- Vínculo por telefone (precisa da aprovação de um admin)
-- ---------------------------------------------------------------------

create table public.phone_claims (
  id           uuid primary key default gen_random_uuid(),
  guest_id     uuid not null references public.players (id) on delete cascade,
  claimant_id  uuid not null references public.players (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   uuid references public.players (id) on delete set null,
  unique (guest_id, claimant_id)
);

alter table public.phone_claims enable row level security;

-- Vê: quem pediu, e admins de grupos onde o convidado joga.
create policy phone_claims_select on public.phone_claims
for select to authenticated
using (
  claimant_id = public.current_player_id()
  or exists (
    select 1 from public.group_members gm
    where gm.player_id = phone_claims.guest_id and public.is_group_admin(gm.group_id)
  )
);

grant select on public.phone_claims to authenticated;

-- Pede o vínculo. Devolve o nome do convidado encontrado.
create function public.request_phone_claim(phone text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
  g  public.players;
begin
  if me is null then
    raise exception 'usuário sem jogador vinculado';
  end if;
  select * into g from public.players
  where players.phone = public.normalize_phone(request_phone_claim.phone)
    and user_id is null;
  if g.id is null then
    raise exception 'nenhum convidado com esse telefone';
  end if;
  insert into public.phone_claims (guest_id, claimant_id)
  values (g.id, me)
  on conflict (guest_id, claimant_id) do update set status = 'pending', decided_at = null, decided_by = null;
  return g.name;
end;
$$;

-- Pedidos pendentes de convidados de um grupo (só admin).
create function public.pending_phone_claims(gid uuid)
returns table (claim_id uuid, guest_name text, claimant_name text, claimant_email text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id, g.name, cl.name, cl.email, c.created_at
  from public.phone_claims c
  join public.players g  on g.id  = c.guest_id
  join public.players cl on cl.id = c.claimant_id
  join public.group_members gm on gm.player_id = c.guest_id and gm.group_id = gid
  where c.status = 'pending'
    and public.is_group_admin(gid)
  order by c.created_at
$$;

-- Permite que a função de mesclagem altere created_by das partidas.
create or replace function public.matches_before_update()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if coalesce(current_setting('app.merging_players', true), '') <> 'on'
     and (new.group_id <> old.group_id or new.created_by <> old.created_by) then
    raise exception 'group_id e created_by não podem ser alterados';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Aprova ou recusa. Ao aprovar, todo o histórico do convidado passa para
-- quem pediu, e o cadastro do convidado é apagado.
create function public.decide_phone_claim(claim uuid, approve boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := public.current_player_id();
  c  public.phone_claims;
  guest_phone text;
begin
  select * into c from public.phone_claims where id = claim and status = 'pending';
  if c.id is null then
    raise exception 'pedido não encontrado';
  end if;
  if not exists (
    select 1 from public.group_members gm
    where gm.player_id = c.guest_id and public.is_group_admin(gm.group_id)
  ) then
    raise exception 'só um admin de um grupo do convidado pode decidir';
  end if;

  update public.phone_claims
  set status = case when approve then 'approved' else 'rejected' end,
      decided_at = now(), decided_by = me
  where id = c.id;

  if not approve then
    return;
  end if;

  select phone into guest_phone from public.players where id = c.guest_id;

  perform set_config('app.merging_players', 'on', true);
  begin
    update public.matches set a1 = c.claimant_id where a1 = c.guest_id;
    update public.matches set a2 = c.claimant_id where a2 = c.guest_id;
    update public.matches set b1 = c.claimant_id where b1 = c.guest_id;
    update public.matches set b2 = c.claimant_id where b2 = c.guest_id;
    update public.matches set created_by = c.claimant_id where created_by = c.guest_id;
  exception when check_violation then
    raise exception 'o convidado e quem pediu aparecem na mesma partida; corrija a partida antes de aprovar';
  end;
  perform set_config('app.merging_players', 'off', true);

  update public.groups set created_by = c.claimant_id where created_by = c.guest_id;

  insert into public.group_members (group_id, player_id, role)
  select gm.group_id, c.claimant_id, gm.role
  from public.group_members gm
  where gm.player_id = c.guest_id
  on conflict do nothing;

  delete from public.players where id = c.guest_id;  -- remove memberships/claims em cascata
  update public.players set phone = coalesce(phone, guest_phone) where id = c.claimant_id;
end;
$$;

-- ---------------------------------------------------------------------
-- Permissões das funções: só usuários logados
-- ---------------------------------------------------------------------
revoke execute on function public.player_by_contact(text)              from anon, authenticated, public;
revoke execute on function public.ensure_player()                      from anon, public;
revoke execute on function public.group_by_invite(text)                from anon, public;
revoke execute on function public.join_group(text)                     from anon, public;
revoke execute on function public.find_player_by_contact(text)         from anon, public;
revoke execute on function public.add_guest(uuid, text, text)          from anon, public;
revoke execute on function public.request_phone_claim(text)            from anon, public;
revoke execute on function public.pending_phone_claims(uuid)           from anon, public;
revoke execute on function public.decide_phone_claim(uuid, boolean)    from anon, public;

grant execute on function public.ensure_player()                       to authenticated;
grant execute on function public.group_by_invite(text)                 to authenticated;
grant execute on function public.join_group(text)                      to authenticated;
grant execute on function public.find_player_by_contact(text)          to authenticated;
grant execute on function public.add_guest(uuid, text, text)           to authenticated;
grant execute on function public.request_phone_claim(text)             to authenticated;
grant execute on function public.pending_phone_claims(uuid)            to authenticated;
grant execute on function public.decide_phone_claim(uuid, boolean)     to authenticated;
