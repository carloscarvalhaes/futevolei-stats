// Traduz os erros de login do Supabase para mensagens em português.
// Função pura: recebe o código (quando houver) e a mensagem original.

export const MIN_PASSWORD_LENGTH = 8

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme seu e-mail antes de entrar: abra o link que enviamos no cadastro.',
  user_already_exists: 'Já existe uma conta com este e-mail. Use "Entrar" ou "Esqueci a senha".',
  email_exists: 'Já existe uma conta com este e-mail. Use "Entrar" ou "Esqueci a senha".',
  weak_password: `Senha fraca: use pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`,
  same_password: 'A nova senha precisa ser diferente da atual.',
  over_email_send_rate_limit: 'Muitos e-mails enviados em pouco tempo. Tente de novo daqui a alguns minutos.',
  over_request_rate_limit: 'Muitas tentativas em pouco tempo. Aguarde um pouco e tente de novo.',
  email_address_invalid: 'E-mail inválido.',
  validation_failed: 'Confira o e-mail e a senha.',
  signup_disabled: 'Novos cadastros estão desativados.',
  email_provider_disabled: 'Login por e-mail e senha está desativado no Supabase.',
}

export function translateAuthError(code: string | undefined, message: string): string {
  if (code && MESSAGES[code]) return MESSAGES[code]
  return message || 'Erro inesperado. Tente de novo.'
}

/** Validação feita na tela antes de chamar o Supabase. Retorna a mensagem de erro ou ''. */
export function validateCredentials(email: string, password: string): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'E-mail inválido.'
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`
  }
  return ''
}
