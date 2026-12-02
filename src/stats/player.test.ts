import { describe, expect, it } from 'vitest'
import type { Match } from './match.ts'
import { computePlayerStats } from './player.ts'

let seq = 0
/** Partida de teste: `ana` joga no lado A; `won` diz se o lado A venceu. */
function m(won: boolean, day: number, extra: Partial<Match> = {}): Match {
  seq++
  const played_at = `2026-11-${String(day).padStart(2, '0')}T10:00:00Z`
  return {
    id: `m${seq}`,
    group_id: 'g1',
    played_at,
    created_at: played_at,
    created_by: 'ana',
    a1: 'ana',
    a2: 'bia',
    b1: 'caio',
    b2: 'davi',
    score_a: won ? 18 : 12,
    score_b: won ? 12 : 18,
    series_id: null,
    ...extra,
  }
}

describe('computePlayerStats', () => {
  it('sem partidas: tudo zero e % nulo', () => {
    expect(computePlayerStats([], 'ana')).toEqual({
      played: 0,
      wins: 0,
      losses: 0,
      winRate: null,
      currentStreak: 0,
      bestStreak: 0,
      last5: [],
    })
  })

  it('conta vitórias, derrotas e %', () => {
    const s = computePlayerStats([m(true, 1), m(false, 2), m(true, 3), m(true, 4)], 'ana')
    expect(s.played).toBe(4)
    expect(s.wins).toBe(3)
    expect(s.losses).toBe(1)
    expect(s.winRate).toBe(0.75)
  })

  it('vê o resultado pelo lado do jogador (lado B)', () => {
    const s = computePlayerStats([m(true, 1), m(false, 2)], 'caio')
    expect(s.wins).toBe(1)
    expect(s.last5).toEqual(['W', 'L'])
  })

  it('ignora partidas de que o jogador não participou', () => {
    const outra = m(true, 1, { a1: 'edu', a2: 'fabi' })
    expect(computePlayerStats([outra, m(false, 2)], 'ana').played).toBe(1)
  })

  it('sequência atual e maior sequência', () => {
    // V V V D V V  → maior 3, atual 2
    const ms = [m(true, 1), m(true, 2), m(true, 3), m(false, 4), m(true, 5), m(true, 6)]
    const s = computePlayerStats(ms, 'ana')
    expect(s.bestStreak).toBe(3)
    expect(s.currentStreak).toBe(2)
  })

  it('sequência atual zera quando a última foi derrota', () => {
    const s = computePlayerStats([m(true, 1), m(true, 2), m(false, 3)], 'ana')
    expect(s.currentStreak).toBe(0)
    expect(s.bestStreak).toBe(2)
  })

  it('a ordem de entrada não importa (usa data, depois horário de registro)', () => {
    const ms = [
      m(false, 3),
      m(true, 1),
      m(true, 2, { created_at: '2026-11-02T10:05:00Z' }), // mesmo dia, registrada depois
      m(false, 2, { created_at: '2026-11-02T10:01:00Z' }),
    ]
    // ordem real: 1 V, 2 D, 2 V, 3 D
    expect(computePlayerStats(ms, 'ana').last5).toEqual(['L', 'W', 'L', 'W'])
  })

  it('últimos 5: só os 5 mais recentes, do mais novo ao mais antigo', () => {
    const ms = [m(false, 1), m(true, 2), m(true, 3), m(false, 4), m(true, 5), m(false, 6)]
    expect(computePlayerStats(ms, 'ana').last5).toEqual(['L', 'W', 'L', 'W', 'W'])
  })
})
