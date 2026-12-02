// Acesso a dados: toda conversa com o Supabase passa por aqui.
// As telas chamam estas funções em vez de montar consultas.
import type { AuthError, PostgrestError } from '@supabase/supabase-js'
import { translateAuthError } from './authErrors.ts'
import { supabase } from './supabase.ts'
import type { Group, Member, PhoneClaim, Player, Role } from './types.ts'
import type { Match } from '../stats/match.ts'

function db() {
  if (!supabase) throw new Error('Supabase não configurado (.env.local)')
  return supabase
}

/** Transforma o erro do banco em Error com a mensagem legível. */
function check<T>(data: T, error: PostgrestError | null): T {
  if (error) throw new Error(error.message)
  return data
}

const PLAYER_COLS = 'id, name, user_id, needs_name'

// ---------- login ----------

/** Caminho para onde o link de "Esqueci a senha" leva (tela de nova senha). */
export const NEW_PASSWORD_PATH = '/nova-senha'

function authFail(error: AuthError): never {
  throw new Error(translateAuthError(error.code, error.message))
}

function normEmail(email: string) {
  return email.trim().toLowerCase()
}

export async function signInWithPassword(email: string, password: string) {
  const { error } = await db().auth.signInWithPassword({ email: normEmail(email), password })
  if (error) authFail(error)
}

/**
 * Cria a conta. Com "Confirm email" ligado no Supabase, não há sessão ainda:
 * a pessoa precisa abrir o link enviado por e-mail. Retorna true nesse caso.
 */
export async function signUpWithPassword(email: string, password: string): Promise<boolean> {
  const { data, error } = await db().auth.signUp({
    email: normEmail(email),
    password,
    options: { emailRedirectTo: window.location.origin },
  })
  if (error) authFail(error)
  return !data.session
}

export async function sendPasswordReset(email: string) {
  const { error } = await db().auth.resetPasswordForEmail(normEmail(email), {
    redirectTo: window.location.origin + NEW_PASSWORD_PATH,
  })
  if (error) authFail(error)
}

export async function updatePassword(password: string) {
  const { error } = await db().auth.updateUser({ password })
  if (error) authFail(error)
}

export async function signOut() {
  await db().auth.signOut()
}

// ---------- jogador ----------

/** Garante que o usuário logado tem um jogador (vincula convidado pelo e-mail). */
export async function ensurePlayer(): Promise<Player> {
  const { data, error } = await db().rpc('ensure_player')
  const p = check(data, error) as Player & Record<string, unknown>
  return { id: p.id, name: p.name, user_id: p.user_id, needs_name: p.needs_name }
}

export async function updateMyName(playerId: string, name: string): Promise<Player> {
  const { data, error } = await db()
    .from('players')
    .update({ name: name.trim(), needs_name: false })
    .eq('id', playerId)
    .select(PLAYER_COLS)
    .single()
  return check(data, error) as Player
}

export async function requestPhoneClaim(phone: string): Promise<string> {
  const { data, error } = await db().rpc('request_phone_claim', { phone })
  return check(data, error) as string
}

// ---------- grupos ----------

export async function listMyGroups(): Promise<Group[]> {
  const { data, error } = await db()
    .from('groups')
    .select('id, name, invite_code, created_by, created_at')
    .order('name')
  return check(data, error) ?? []
}

export async function getGroup(id: string): Promise<Group | null> {
  const { data, error } = await db()
    .from('groups')
    .select('id, name, invite_code, created_by, created_at')
    .eq('id', id)
    .maybeSingle()
  return check(data, error)
}

export async function createGroup(name: string): Promise<Group> {
  const { data, error } = await db().rpc('create_group', { group_name: name.trim() })
  return check(data, error) as Group
}

export async function listMembers(groupId: string): Promise<Member[]> {
  const { data, error } = await db()
    .from('group_members')
    .select('role, joined_at, player:players!inner(id, name, user_id)')
    .eq('group_id', groupId)
  const rows = (check(data, error) ?? []) as unknown as Member[]
  return rows.sort((a, b) => a.player.name.localeCompare(b.player.name, 'pt-BR'))
}

export async function removeMember(groupId: string, playerId: string) {
  const { error } = await db()
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('player_id', playerId)
  check(null, error)
}

export async function setMemberRole(groupId: string, playerId: string, role: Role) {
  const { error } = await db()
    .from('group_members')
    .update({ role })
    .eq('group_id', groupId)
    .eq('player_id', playerId)
  check(null, error)
}

// ---------- convite ----------

export interface InvitePreview {
  id: string
  name: string
  member_count: number
}

export async function getInvitePreview(code: string): Promise<InvitePreview | null> {
  const { data, error } = await db().rpc('group_by_invite', { code })
  const rows = check(data, error) as InvitePreview[] | null
  return rows?.[0] ?? null
}

export async function joinGroup(code: string): Promise<string> {
  const { data, error } = await db().rpc('join_group', { code })
  return check(data, error) as string
}

// ---------- convidados ----------

export async function findPlayerByContact(
  contact: string,
): Promise<{ id: string; name: string } | null> {
  const { data, error } = await db().rpc('find_player_by_contact', { contact })
  const rows = check(data, error) as { id: string; name: string }[] | null
  return rows?.[0] ?? null
}

export async function addGuest(groupId: string, name: string, contact: string) {
  const { data, error } = await db().rpc('add_guest', {
    gid: groupId,
    guest_name: name,
    contact: contact || null,
  })
  const rows = check(data, error) as { id: string; name: string }[]
  return rows[0]
}

// ---------- partidas ----------

const MATCH_COLS = 'id, group_id, played_at, created_at, created_by, a1, a2, b1, b2, score_a, score_b, series_id'

/** Partidas do grupo, mais recentes primeiro (opcional: só de um jogador). */
export async function listMatches(
  groupId: string,
  opts: { playerId?: string; limit?: number } = {},
): Promise<Match[]> {
  let q = db()
    .from('matches')
    .select(MATCH_COLS)
    .eq('group_id', groupId)
    .order('played_at', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(opts.limit ?? 100)
  if (opts.playerId) {
    const p = opts.playerId
    q = q.or(`a1.eq.${p},a2.eq.${p},b1.eq.${p},b2.eq.${p}`)
  }
  const { data, error } = await q
  return (check(data, error) ?? []) as Match[]
}

export async function getMatch(id: string): Promise<Match | null> {
  const { data, error } = await db().from('matches').select(MATCH_COLS).eq('id', id).maybeSingle()
  return check(data, error) as Match | null
}

export interface MatchInput {
  a1: string
  a2: string
  b1: string
  b2: string
  score_a: number
  score_b: number
}

export async function createMatch(
  groupId: string,
  createdBy: string,
  input: MatchInput,
  seriesId: string,
): Promise<Match> {
  const { data, error } = await db()
    .from('matches')
    .insert({ ...input, group_id: groupId, created_by: createdBy, series_id: seriesId })
    .select(MATCH_COLS)
    .single()
  return check(data, error) as Match
}

export async function updateMatch(id: string, input: MatchInput & { played_at?: string }): Promise<Match> {
  const { data, error } = await db().from('matches').update(input).eq('id', id).select(MATCH_COLS).single()
  return check(data, error) as Match
}

export async function deleteMatch(id: string) {
  const { error } = await db().from('matches').delete().eq('id', id)
  check(null, error)
}

// ---------- vínculo por telefone ----------

export async function listPendingPhoneClaims(groupId: string): Promise<PhoneClaim[]> {
  const { data, error } = await db().rpc('pending_phone_claims', { gid: groupId })
  return (check(data, error) ?? []) as PhoneClaim[]
}

export async function decidePhoneClaim(claimId: string, approve: boolean) {
  const { error } = await db().rpc('decide_phone_claim', { claim: claimId, approve })
  check(null, error)
}
