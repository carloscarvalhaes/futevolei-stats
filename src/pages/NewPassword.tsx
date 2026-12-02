import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthProvider.tsx'
import { updatePassword } from '../lib/api.ts'
import { MIN_PASSWORD_LENGTH } from '../lib/authErrors.ts'
import { Button, Card, ErrorText, Input } from '../components/ui.tsx'

/** Tela aberta pelo link de "Esqueci a senha": a pessoa já está logada e define a nova senha. */
export default function NewPassword() {
  const { finishRecovery } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      return
    }
    if (password !== confirm) {
      setError('As senhas não são iguais.')
      return
    }
    setBusy(true)
    try {
      await updatePassword(password)
      finishRecovery()
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex flex-1 flex-col justify-center gap-6">
      <h1 className="text-center text-2xl font-bold text-teal-700">Nova senha</h1>
      <Card>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700" htmlFor="new-password">
              Nova senha
            </label>
            <Input
              id="new-password"
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              placeholder={`Mínimo de ${MIN_PASSWORD_LENGTH} caracteres`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-password">
              Repita a senha
            </label>
            <Input
              id="confirm-password"
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Salvando…' : 'Salvar senha'}
          </Button>
        </form>
      </Card>
    </main>
  )
}
