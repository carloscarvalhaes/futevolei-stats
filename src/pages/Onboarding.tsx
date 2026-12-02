import { useState, type FormEvent } from 'react'
import { useAuth, useMe } from '../auth/AuthProvider.tsx'
import { updateMyName } from '../lib/api.ts'
import { Button, Card, ErrorText, Input } from '../components/ui.tsx'

/** Primeiro acesso: escolher nome/apelido. */
export default function Onboarding() {
  const me = useMe()
  const { setPlayer } = useAuth()
  const [name, setName] = useState(me.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      setPlayer(await updateMyName(me.id, name))
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <main className="flex flex-1 flex-col justify-center">
      <Card>
        <form onSubmit={onSubmit} className="space-y-3">
          <h1 className="text-xl font-bold">Bem-vindo(a)!</h1>
          <label className="block text-sm text-slate-600" htmlFor="name">
            Como você quer aparecer para o grupo?
          </label>
          <Input
            id="name"
            required
            maxLength={60}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy || !name.trim()} className="w-full">
            Continuar
          </Button>
        </form>
      </Card>
    </main>
  )
}
