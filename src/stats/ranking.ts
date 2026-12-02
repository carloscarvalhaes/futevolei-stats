import type { Match } from './match.ts'
import { computePlayerStats, type PlayerStats } from './player.ts'

export type RankingRow = PlayerStats & { id: string; name: string }

export interface Ranking {
  /** Quem tem o mínimo de jogos, por % de vitórias (desempate: vitórias, depois nome). */
  ranked: RankingRow[]
  /** Quem jogou, mas ainda não tem o mínimo (mesma ordem). */
  provisional: RankingRow[]
  /** Maior sequência de vitórias em andamento (mínimo 2), ou null. */
  hottest: RankingRow | null
}

export const DEFAULT_MIN_GAMES = 5

function compare(a: RankingRow, b: RankingRow): number {
  return (b.winRate ?? 0) - (a.winRate ?? 0) || b.wins - a.wins || a.name.localeCompare(b.name, 'pt-BR')
}

export function computeRanking(
  matches: Match[],
  players: { id: string; name: string }[],
  minGames = DEFAULT_MIN_GAMES,
): Ranking {
  const rows = players
    .map((p) => ({ ...computePlayerStats(matches, p.id), id: p.id, name: p.name }))
    .filter((r) => r.played > 0)

  const ranked = rows.filter((r) => r.played >= minGames).sort(compare)
  const provisional = rows.filter((r) => r.played < minGames).sort(compare)

  const hottest =
    rows
      .filter((r) => r.currentStreak >= 2)
      .sort((a, b) => b.currentStreak - a.currentStreak || a.name.localeCompare(b.name, 'pt-BR'))[0] ?? null

  return { ranked, provisional, hottest }
}
