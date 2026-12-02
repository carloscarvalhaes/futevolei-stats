import { useState, type FormEvent } from 'react'
import { sendPasswordReset, signInWithPassword, signUpWithPassword } from '../lib/api.ts'
import { MIN_PASSWORD_LENGTH, validateCredentials } from '../lib/authErrors.ts'
import { Button, Card, ErrorText, Input } from '../components/ui.tsx'

type Mode = 'entrar' | 'criar' | 'esqueci'

const TITLES: Record<Mode, string> = {
  entrar: 'Entrar',
  criar: 'Criar conta',
  esqueci: 'Esqueci a senha',
}

export default function Login() {
  const [mode, setMode] = useState<Mode>('entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // mensagem depois de enviar e-mail (confirmação do cadastro ou nova senha)
  const [notice, setNotice] = useState('')

  function switchMode(m: Mode) {
    setMode(m)
    setError('')
    setNotice('')
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const invalid =
      mode === 'esqueci' ? validateCredentials(email, 'x'.repeat(MIN_PASSWORD_LENGTH)) : validateCredentials(email, password)
    if (invalid) {
      setError(invalid)
      return
    }
    setBusy(true)
    try {
      if (mode === 'entrar') {
        await signInWithPassword(email, password)
        // a sessão nova faz o app sair desta tela sozinho
      } else if (mode === 'criar') {
        const needsConfirmation = await signUpWithPassword(email, password)
        if (needsConfirmation) {
          setNotice(`Enviamos um link de confirmação para ${email.trim()}. Abra o e-mail e toque no link para ativar a conta.`)
        }
      } else {
        await sendPasswordReset(email)
        setNotice(`Se existir uma conta com ${email.trim()}, enviamos um link para criar uma nova senha.`)
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex flex-1 flex-col justify-center gap-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src="/icon.svg" alt="" className="h-20 w-20" />
        <h1 className="text-3xl font-bold text-teal-700">Futevôlei Stats</h1>
        <p className="text-slate-600">Placar, estatísticas e confrontos do seu grupo.</p>
      </div>

      <Card>
        {mode !== 'esqueci' && (
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {(['entrar', 'criar'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  mode === m ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'
                }`}
              >
                {TITLES[m]}
              </button>
            ))}
          </div>
        )}

        {notice ? (
          <div className="space-y-3 text-center">
            <p className="text-sm text-slate-700">{notice}</p>
            <Button variant="ghost" onClick={() => switchMode('entrar')}>
              Voltar para entrar
            </Button>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            {mode === 'esqueci' && (
              <p className="text-sm text-slate-600">
                Informe seu e-mail e enviaremos um link para criar uma nova senha.
              </p>
            )}
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-700" htmlFor="email">
                E-mail
              </label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="voce@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {mode !== 'esqueci' && (
              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-700" htmlFor="password">
                  Senha
                </label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={MIN_PASSWORD_LENGTH}
                  autoComplete={mode === 'criar' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'criar' ? `Mínimo de ${MIN_PASSWORD_LENGTH} caracteres` : ''}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}

            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={busy} className="w-full">
              {busy
                ? 'Aguarde…'
                : mode === 'entrar'
                  ? 'Entrar'
                  : mode === 'criar'
                    ? 'Criar conta'
                    : 'Enviar link'}
            </Button>

            {mode === 'entrar' && (
              <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode('esqueci')}>
                Esqueci a senha
              </Button>
            )}
            {mode === 'esqueci' && (
              <Button type="button" variant="ghost" className="w-full" onClick={() => switchMode('entrar')}>
                Voltar
              </Button>
            )}
          </form>
        )}
      </Card>
    </main>
  )
}
