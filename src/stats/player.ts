import { byOldestFirst, resultFor, type Match } from './match.ts'

export interface PlayerStats {
  played: number
  wins: number
  losses: number
  /** 0 a 1; null se ainda não jogou. */
  winRate: number | null
  /** Vitórias seguidas contando da partida mais recente para trás. */
  currentStreak: number
  /** Maior sequência de vitórias já feita. */
  bestStreak: number
  /** Resultados das 5 partidas mais recentes, da mais recente para a mais antiga. */
  last5: ('W' | 'L')[]
}

/**
 * Estatísticas de um jogador a partir das partidas (de um grupo).
 * Partidas em que ele não jogou são ignoradas; a ordem de entrada não importa.
 */
export function computePlayerStats(matches: Match[], playerId: string): PlayerStats {
  const results = matches
    .filter((m) => resultFor(m, playerId) !== null)
    .sort(byOldestFirst)
    .map((m) => resultFor(m, playerId)!)

  let wins = 0
  let run = 0
  let bestStreak = 0
  for (const r of results) {
    if (r === 'W') {
      wins++
      run++
      bestStreak = Math.max(bestStreak, run)
    } else {
      run = 0
    }
  }

  const played = results.length
  return {
    played,
    wins,
    losses: played - wins,
    winRate: played ? wins / played : null,
    currentStreak: run,
    bestStreak,
    last5: results.slice(-5).reverse(),
  }
}
