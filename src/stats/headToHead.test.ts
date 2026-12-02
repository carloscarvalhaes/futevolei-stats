import { describe, expect, it } from 'vitest'
import { computeHeadToHead, computeOpponents, rivals } from './headToHead.ts'
import type { Match } from './match.ts'

let seq = 0
/** a = [a1, a2], b = [b1, b2]; aWins diz se o lado A venceu. */
function m(a: [string, string], b: [string, string], aWins: boolean): Match {
  seq++
  return {
    id: `m${seq}`,
    group_id: 'g1',
    played_at: `2026-11-01T10:${String(seq).padStart(2, '0')}:00Z`,
    created_at: '2026-11-01T10:00:00Z',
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

describe('computeHeadToHead', () => {
  const matches = [
    m(['ana', 'bia'], ['caio', 'davi'], true), // ana vence caio
    m(['caio', 'edu'], ['ana', 'fabi'], true), // caio vence ana (ana no lado B)
    m(['ana', 'caio'], ['bia', 'davi'], true), // juntos: não conta
    m(['bia', 'davi'], ['edu', 'fabi'], true), // nenhum dos dois: não conta
    m(['davi', 'ana'], ['edu', 'caio'], true), // ana vence caio
  ]

  it('conta só partidas em lados opostos, com qualquer parceiro', () => {
    const h = computeHeadToHead(matches, 'ana', 'caio')
    expect(h.matches.map((x) => x.id)).toEqual([matches[0].id, matches[1].id, matches[4].id])
    expect(h.xWins).toBe(2)
    expect(h.yWins).toBe(1)
  })

  it('é simétrico: inverter X e Y inverte o placar', () => {
    const h = computeHeadToHead(matches, 'caio', 'ana')
    expect([h.xWins, h.yWins]).toEqual([1, 2])
  })

  it('sem confrontos: 0 x 0', () => {
    expect(computeHeadToHead(matches, 'ana', 'zé')).toEqual({ xWins: 0, yWins: 0, matches: [] })
  })
})

describe('computeOpponents', () => {
  it('soma vitórias/derrotas contra cada um dos 2 adversários', () => {
    const recs = computeOpponents(
      [
        m(['ana', 'bia'], ['caio', 'davi'], true),
        m(['caio', 'edu'], ['ana', 'bia'], true),
      ],
      'ana',
    )
    const get = (id: string) => recs.find((r) => r.id === id)
    expect(get('caio')).toEqual({ id: 'caio', played: 2, wins: 1, losses: 1 })
    expect(get('davi')).toEqual({ id: 'davi', played: 1, wins: 1, losses: 0 })
    expect(get('edu')).toEqual({ id: 'edu', played: 1, wins: 0, losses: 1 })
    expect(get('bia')).toBeUndefined() // parceira não é adversária
  })
})

describe('rivals', () => {
  const recs = [
    { id: 'caio', played: 5, wins: 4, losses: 1 }, // saldo +3
    { id: 'davi', played: 3, wins: 2, losses: 1 }, // +1
    { id: 'edu', played: 6, wins: 5, losses: 1 }, // +4
    { id: 'fabi', played: 4, wins: 1, losses: 3 }, // -2
    { id: 'gui', played: 2, wins: 0, losses: 2 }, // poucos jogos: fora
    { id: 'hugo', played: 4, wins: 2, losses: 2 }, // empate: nenhum dos dois
  ]

  it('fregueses por saldo positivo, carrascos por saldo negativo, mínimo de jogos', () => {
    const r = rivals(recs)
    expect(r.fregueses.map((x) => x.id)).toEqual(['edu', 'caio', 'davi'])
    expect(r.carrascos.map((x) => x.id)).toEqual(['fabi'])
  })

  it('limita ao top N', () => {
    expect(rivals(recs, 3, 2).fregueses).toHaveLength(2)
  })
})
