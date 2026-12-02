import { describe, expect, it } from 'vitest'
import type { Match } from './match.ts'
import { computeRanking } from './ranking.ts'

let seq = 0
function m(a: [string, string], b: [string, string], aWins: boolean): Match {
  seq++
  const t = `2026-11-01T${String(10 + Math.floor(seq / 60)).padStart(2, '0')}:${String(seq % 60).padStart(2, '0')}:00Z`
  return {
    id: `m${seq}`,
    group_id: 'g1',
    played_at: t,
    created_at: t,
    created_by: 'ana',
    a1: a[0],
    a2: a[1],
    b1: b[0],
    b2: b[1],
    score_a: aWins ? 18 : 10,
    score_b: aWins ? 10 : 18,
    series_id: null,
  }
}

const players = ['ana', 'bia', 'caio', 'davi', 'edu'].map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1) }))

describe('computeRanking', () => {
  it('ordena por %, desempata por vitórias e separa quem tem poucos jogos', () => {
    const matches = [
      // ana+bia x caio+davi: A vence 3, B vence 1  → ana/bia 3V1D, caio/davi 1V3D
      m(['ana', 'bia'], ['caio', 'davi'], true),
      m(['ana', 'bia'], ['caio', 'davi'], true),
      m(['ana', 'bia'], ['caio', 'davi'], false),
      m(['ana', 'bia'], ['caio', 'davi'], true),
      // ana+caio x bia+edu: ana/caio vencem → ana 4V1D (80%), caio 2V3D, bia 3V2D (60%), edu 0V1D
      m(['ana', 'caio'], ['bia', 'edu'], true),
    ]
    const r = computeRanking(matches, players, 5)
    expect(r.ranked.map((x) => x.id)).toEqual(['ana', 'bia', 'caio'])
    expect(r.ranked[0].winRate).toBe(0.8)
    // davi: 4 jogos, edu: 1 jogo → provisórios
    expect(r.provisional.map((x) => x.id)).toEqual(['davi', 'edu'])
  })

  it('empate de % é decidido pelo número de vitórias', () => {
    const matches = [
      m(['ana', 'bia'], ['caio', 'davi'], true),
      m(['ana', 'edu'], ['caio', 'davi'], true),
      m(['ana', 'edu'], ['caio', 'davi'], false),
      m(['bia', 'edu'], ['caio', 'davi'], false),
    ]
    // ana 2V1D (67%), bia 1V1D (50%), edu 1V2D, caio/davi 2V2D (50%)
    const r = computeRanking(matches, players, 1)
    expect(r.ranked.map((x) => x.id)).toEqual(['ana', 'caio', 'davi', 'bia', 'edu'])
  })

  it('quem nunca jogou não aparece', () => {
    const r = computeRanking([m(['ana', 'bia'], ['caio', 'davi'], true)], players, 5)
    expect([...r.ranked, ...r.provisional].map((x) => x.id)).not.toContain('edu')
  })

  it('destaque: maior sequência em andamento, mínimo 2', () => {
    const one = computeRanking([m(['ana', 'bia'], ['caio', 'davi'], true)], players)
    expect(one.hottest).toBeNull()

    const r = computeRanking(
      [
        m(['ana', 'bia'], ['caio', 'davi'], true),
        m(['ana', 'bia'], ['caio', 'davi'], true),
        m(['ana', 'edu'], ['caio', 'davi'], true), // ana 3 seguidas, bia 2
      ],
      players,
    )
    expect(r.hottest?.id).toBe('ana')
    expect(r.hottest?.currentStreak).toBe(3)
  })
})
