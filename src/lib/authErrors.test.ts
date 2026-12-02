import { describe, expect, it } from 'vitest'
import { MIN_PASSWORD_LENGTH, translateAuthError, validateCredentials } from './authErrors.ts'

describe('translateAuthError', () => {
  it('traduz códigos conhecidos', () => {
    expect(translateAuthError('invalid_credentials', 'Invalid login credentials')).toBe(
      'E-mail ou senha incorretos.',
    )
  })

  it('usa a mensagem original para códigos desconhecidos', () => {
    expect(translateAuthError('algo_novo', 'Something broke')).toBe('Something broke')
    expect(translateAuthError(undefined, 'Network error')).toBe('Network error')
  })

  it('tem uma mensagem padrão quando não vem nada', () => {
    expect(translateAuthError(undefined, '')).toBe('Erro inesperado. Tente de novo.')
  })
})

describe('validateCredentials', () => {
  const ok = 'x'.repeat(MIN_PASSWORD_LENGTH)

  it('aceita e-mail e senha válidos', () => {
    expect(validateCredentials('ana@email.com', ok)).toBe('')
    expect(validateCredentials('  ana@email.com  ', ok)).toBe('')
  })

  it('recusa e-mail inválido', () => {
    expect(validateCredentials('ana', ok)).toBe('E-mail inválido.')
    expect(validateCredentials('ana@email', ok)).toBe('E-mail inválido.')
  })

  it('recusa senha curta', () => {
    expect(validateCredentials('ana@email.com', 'x'.repeat(MIN_PASSWORD_LENGTH - 1))).toMatch(/pelo menos/)
  })
})
