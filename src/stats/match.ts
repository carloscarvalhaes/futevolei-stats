/** Uma partida (um set), no formato da tabela `matches`. */
export interface Match {
  id: string
  group_id: string
  played_at: string
  created_at: string
  created_by: string
  a1: string
  a2: string
  b1: string
  b2: string
  score_a: number
  score_b: number
  series_id: string | null
}

export type Side = 'A' | 'B'

/** Em qual lado o jogador jogou, ou null se não jogou. */
export function sideOf(match: Match, playerId: string): Side | null {
  if (match.a1 === playerId || match.a2 === playerId) return 'A'
  if (match.b1 === playerId || match.b2 === playerId) return 'B'
  return null
}

/** Lado vencedor (não existe empate: o banco proíbe). */
export function winnerSide(match: Match): Side {
  return match.score_a > match.score_b ? 'A' : 'B'
}

/** 'W' (vitória), 'L' (derrota) ou null se o jogador não jogou a partida. */
export function resultFor(match: Match, playerId: string): 'W' | 'L' | null {
  const side = sideOf(match, playerId)
  if (!side) return null
  return side === winnerSide(match) ? 'W' : 'L'
}

/** Ordena da partida mais antiga para a mais recente (played_at, depois created_at). */
export function byOldestFirst(x: Match, y: Match): number {
  return x.played_at.localeCompare(y.played_at) || x.created_at.localeCompare(y.created_at)
}
