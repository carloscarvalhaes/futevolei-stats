import { describe, expect, it } from 'vitest'
import { byOldestFirst, resultFor, sideOf, winnerSide, type Match } from './match.ts'

function match(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    group_id: 'g1',
    played_at: '2026-11-25T10:00:00Z',
    created_at: '2026-11-25T10:00:00Z',
    created_by: 'ana',
    a1: 'ana',
    a2: 'bia',
    b1: 'caio',
    b2: 'davi',
    score_a: 18,
    score_b: 15,
    series_id: null,
    ...overrides,
  }
}

describe('sideOf', () => {
  it('identifica o lado de cada jogador', () => {
    const m = match()
    expect(sideOf(m, 'ana')).toBe('A')
    expect(sideOf(m, 'bia')).toBe('A')
    expect(sideOf(m, 'caio')).toBe('B')
    expect(sideOf(m, 'davi')).toBe('B')
  })

  it('retorna null para quem não jogou', () => {
    expect(sideOf(match(), 'edu')).toBeNull()
  })
})

describe('winnerSide / resultFor', () => {
  it('lado A vence quando faz mais pontos', () => {
    const m = match({ score_a: 18, score_b: 16 })
    expect(winnerSide(m)).toBe('A')
    expect(resultFor(m, 'ana')).toBe('W')
    expect(resultFor(m, 'caio')).toBe('L')
  })

  it('lado B vence quando faz mais pontos', () => {
    const m = match({ score_a: 12, score_b: 18 })
    expect(winnerSide(m)).toBe('B')
    expect(resultFor(m, 'bia')).toBe('L')
    expect(resultFor(m, 'davi')).toBe('W')
  })

  it('não dá resultado para quem não jogou', () => {
    expect(resultFor(match(), 'edu')).toBeNull()
  })
})

describe('byOldestFirst', () => {
  it('ordena por played_at e desempata por created_at', () => {
    const m1 = match({ id: '1', played_at: '2026-11-25T10:00:00Z', created_at: '2026-11-25T10:05:00Z' })
    const m2 = match({ id: '2', played_at: '2026-11-25T10:00:00Z', created_at: '2026-11-25T10:01:00Z' })
    const m3 = match({ id: '3', played_at: '2026-11-24T10:00:00Z' })
    expect([m1, m2, m3].sort(byOldestFirst).map((m) => m.id)).toEqual(['3', '2', '1'])
  })
})
