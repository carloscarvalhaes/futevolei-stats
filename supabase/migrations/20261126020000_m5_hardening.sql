-- =====================================================================
-- M5 — revisão de segurança
-- =====================================================================

-- 1) Entrar em grupo só pelas funções (create_group, join_group, add_guest).
--    Antes, um membro conseguia inserir direto qualquer jogador que ele
--    "conhece" de outro grupo, sem convite.
drop policy if exists group_members_insert on public.group_members;
revoke insert on public.group_members from authenticated;

-- 2) Grupo: o admin só pode mudar o nome (não o código de convite nem o criador).
revoke update on public.groups from authenticated;
grant  update (name) on public.groups to authenticated;

-- 3) Membro: só o papel (role) é editável.
revoke update on public.group_members from authenticated;
grant  update (role) on public.group_members to authenticated;

-- 4) Partida: não deixar mudar grupo/autor pela API (o trigger já barrava; agora nem chega lá).
revoke update on public.matches from authenticated;
grant  update (played_at, a1, a2, b1, b2, score_a, score_b, series_id) on public.matches to authenticated;

-- 5) Grupo nunca fica sem admin: bloqueia remover/rebaixar o último admin.
--    (Se o grupo inteiro for apagado, o cascade passa porque o grupo já não existe.)
create function public.keep_last_admin()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  others int;
begin
  if old.role <> 'admin' then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' and new.role = 'admin' then
    return new;
  end if;
  if not exists (select 1 from public.groups where id = old.group_id) then
    return coalesce(new, old);
  end if;
  select count(*) into others
  from public.group_members
  where group_id = old.group_id and role = 'admin' and player_id <> old.player_id;
  if others = 0 then
    raise exception 'o grupo precisa de pelo menos um admin: promova outra pessoa antes';
  end if;
  return coalesce(new, old);
end;
$$;

create trigger group_members_keep_last_admin
before update or delete on public.group_members
for each row execute function public.keep_last_admin();

-- 6) Funções internas de trigger não precisam ser chamadas pela API.
revoke execute on function public.keep_last_admin()        from anon, authenticated, public;
revoke execute on function public.matches_before_update()  from anon, authenticated, public;
revoke execute on function public.group_members_before_update() from anon, authenticated, public;
revoke execute on function public.normalize_phone(text)    from anon, authenticated, public;
