import { resultFor, sideOf, type Match } from './match.ts'

export interface HeadToHead {
  xWins: number
  yWins: number
  /** Partidas em que X e Y jogaram em lados opostos (mesma ordem da entrada). */
  matches: Match[]
}

/**
 * Confronto direto: X e Y em lados opostos, com qualquer parceiro.
 * Partidas em que jogaram juntos (mesmo lado) não contam.
 */
export function computeHeadToHead(matches: Match[], x: string, y: string): HeadToHead {
  const direct = matches.filter((m) => {
    const sx = sideOf(m, x)
    const sy = sideOf(m, y)
    return sx !== null && sy !== null && sx !== sy
  })
  const xWins = direct.filter((m) => resultFor(m, x) === 'W').length
  return { xWins, yWins: direct.length - xWins, matches: direct }
}

export interface OpponentRecord {
  id: string
  played: number
  /** vitórias do jogador contra este adversário */
  wins: number
  losses: number
}

/** Retrospecto do jogador contra cada adversário que já enfrentou. */
export function computeOpponents(matches: Match[], playerId: string): OpponentRecord[] {
  const byId = new Map<string, OpponentRecord>()
  for (const m of matches) {
    const side = sideOf(m, playerId)
    if (!side) continue
    const won = resultFor(m, playerId) === 'W'
    const opponents = side === 'A' ? [m.b1, m.b2] : [m.a1, m.a2]
    for (const id of opponents) {
      const r = byId.get(id) ?? { id, played: 0, wins: 0, losses: 0 }
      r.played++
      if (won) r.wins++
      else r.losses++
      byId.set(id, r)
    }
  }
  return [...byId.values()]
}

/**
 * Fregueses: adversários contra quem mais vence (vitórias > derrotas).
 * Carrascos: adversários contra quem mais perde (derrotas > vitórias).
 * Só conta quem tem pelo menos `minGames` confrontos. Ordena pelo saldo, depois por jogos.
 */
export function rivals(records: OpponentRecord[], minGames = 3, top = 3) {
  const eligible = records.filter((r) => r.played >= minGames)
  const fregueses = eligible
    .filter((r) => r.wins > r.losses)
    .sort((a, b) => b.wins - b.losses - (a.wins - a.losses) || b.played - a.played)
    .slice(0, top)
  const carrascos = eligible
    .filter((r) => r.losses > r.wins)
    .sort((a, b) => b.losses - b.wins - (a.losses - a.wins) || b.played - a.played)
    .slice(0, top)
  return { fregueses, carrascos }
}
