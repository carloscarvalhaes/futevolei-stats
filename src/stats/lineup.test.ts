import { describe, expect, it } from 'vitest'
import { EMPTY_LINEUP, parseScore, sortByFrequency, togglePlayer, validateMatch, type Lineup } from './lineup.ts'

const players = [
  { id: 'ana', name: 'Ana' },
  { id: 'bia', name: 'Bia' },
  { id: 'caio', name: 'Caio' },
  { id: 'davi', name: 'Davi' },
  { id: 'edu', name: 'Edu' },
]

describe('sortByFrequency', () => {
  it('quem joga mais aparece primeiro; empate por nome', () => {
    const matches = [
      { a1: 'edu', a2: 'davi', b1: 'caio', b2: 'bia' },
      { a1: 'edu', a2: 'davi', b1: 'caio', b2: 'ana' },
      { a1: 'edu', a2: 'bia', b1: 'caio', b2: 'ana' },
    ]
    // edu 3, caio 3, davi 2, bia 2, ana 2
    expect(sortByFrequency(players, matches).map((p) => p.id)).toEqual(['caio', 'edu', 'ana', 'bia', 'davi'])
  })

  it('sem partidas, ordena por nome', () => {
    expect(sortByFrequency([...players].reverse(), []).map((p) => p.id)).toEqual(['ana', 'bia', 'caio', 'davi', 'edu'])
  })
})

describe('togglePlayer', () => {
  it('preenche as vagas na ordem A1, A2, B1, B2', () => {
    let l: Lineup = EMPTY_LINEUP
    for (const id of ['ana', 'bia', 'caio', 'davi']) l = togglePlayer(l, id)
    expect(l).toEqual(['ana', 'bia', 'caio', 'davi'])
  })

  it('tocar de novo tira o jogador e libera a vaga', () => {
    const l = togglePlayer(['ana', 'bia', 'caio', null], 'bia')
    expect(l).toEqual(['ana', null, 'caio', null])
    expect(togglePlayer(l, 'edu')).toEqual(['ana', 'edu', 'caio', null])
  })

  it('com as 4 vagas cheias, ignora novo jogador', () => {
    expect(togglePlayer(['ana', 'bia', 'caio', 'davi'], 'edu')).toEqual(['ana', 'bia', 'caio', 'davi'])
  })
})

describe('validateMatch', () => {
  const full: Lineup = ['ana', 'bia', 'caio', 'davi']

  it('aceita escalação completa e placar sem empate', () => {
    expect(validateMatch(full, '18', '16')).toBeNull()
    expect(validateMatch(full, '0', '18')).toBeNull()
  })

  it('exige os 4 jogadores', () => {
    expect(validateMatch(['ana', 'bia', 'caio', null], '18', '10')).toMatch(/4 jogadores/)
  })

  it('não aceita jogador repetido', () => {
    expect(validateMatch(['ana', 'bia', 'ana', 'davi'], '18', '10')).toMatch(/diferentes/)
  })

  it('não aceita empate nem placar vazio/inválido', () => {
    expect(validateMatch(full, '18', '18')).toMatch(/empate/)
    expect(validateMatch(full, '', '18')).toMatch(/placar/)
    expect(validateMatch(full, '-1', '18')).toMatch(/placar/)
    expect(validateMatch(full, '1.5', '18')).toMatch(/placar/)
  })
})

describe('parseScore', () => {
  it('aceita só inteiros de até 3 dígitos', () => {
    expect(parseScore(' 18 ')).toBe(18)
    expect(parseScore('abc')).toBeNull()
    expect(parseScore('1000')).toBeNull()
  })
})
