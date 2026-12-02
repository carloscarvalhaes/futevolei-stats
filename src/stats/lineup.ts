import type { Match } from './match.ts'

/** Escalação de uma partida: [A1, A2, B1, B2]. null = vaga ainda vazia. */
export type Lineup = [string | null, string | null, string | null, string | null]

export const EMPTY_LINEUP: Lineup = [null, null, null, null]

/**
 * Ordena jogadores do mais frequente para o menos frequente nas partidas
 * informadas; empate (inclusive quem nunca jogou) por nome.
 */
export function sortByFrequency<T extends { id: string; name: string }>(
  players: T[],
  matches: Pick<Match, 'a1' | 'a2' | 'b1' | 'b2'>[],
): T[] {
  const count = new Map<string, number>()
  for (const m of matches) {
    for (const id of [m.a1, m.a2, m.b1, m.b2]) count.set(id, (count.get(id) ?? 0) + 1)
  }
  return [...players].sort(
    (x, y) => (count.get(y.id) ?? 0) - (count.get(x.id) ?? 0) || x.name.localeCompare(y.name, 'pt-BR'),
  )
}

/** Coloca o jogador na primeira vaga vazia; se ele já está escalado, tira. */
export function togglePlayer(lineup: Lineup, playerId: string): Lineup {
  const next = [...lineup] as Lineup
  const at = next.indexOf(playerId)
  if (at >= 0) {
    next[at] = null
    return next
  }
  const empty = next.indexOf(null)
  if (empty >= 0) next[empty] = playerId
  return next
}

/** Mensagem de erro, ou null se dá para salvar. */
export function validateMatch(lineup: Lineup, scoreA: string, scoreB: string): string | null {
  if (lineup.some((p) => p === null)) return 'Escolha os 4 jogadores.'
  if (new Set(lineup).size !== 4) return 'Os 4 jogadores precisam ser diferentes.'
  const a = parseScore(scoreA)
  const b = parseScore(scoreB)
  if (a === null || b === null) return 'Informe o placar das duas duplas.'
  if (a === b) return 'Não existe empate: confira o placar.'
  return null
}

/** Converte o texto do placar em número inteiro ≥ 0 (ou null se inválido). */
export function parseScore(text: string): number | null {
  if (!/^\d{1,3}$/.test(text.trim())) return null
  return Number(text.trim())
}
