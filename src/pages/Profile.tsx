import { useState, type FormEvent } from 'react'
import { useAuth, useMe } from '../auth/AuthProvider.tsx'
import Layout from '../components/Layout.tsx'
import { Button, Card, ErrorText, Input } from '../components/ui.tsx'
import { requestPhoneClaim, updateMyName } from '../lib/api.ts'

export default function Profile() {
  const me = useMe()
  const { session, setPlayer, signOut } = useAuth()

  return (
    <Layout title="Meu perfil" back="/">
      <NameForm
        initial={me.name}
        onSave={async (name) => setPlayer(await updateMyName(me.id, name))}
      />
      <p className="px-1 text-sm text-slate-500">Logado como {session?.user.email}</p>
      <PhoneClaimForm />
      <Button variant="danger" className="mt-6" onClick={signOut}>
        Sair da conta
      </Button>
    </Layout>
  )
}

function NameForm({ initial, onSave }: { initial: string; onSave: (name: string) => Promise<void> }) {
  const [name, setName] = useState(initial)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      await onSave(name)
      setMsg('Salvo!')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-3">
        <label className="block text-sm font-medium" htmlFor="name">
          Nome ou apelido
        </label>
        <Input id="name" required maxLength={60} value={name} onChange={(e) => { setName(e.target.value); setMsg('') }} />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={!name.trim() || name === initial} className="w-full">
          {msg || 'Salvar'}
        </Button>
      </form>
    </Card>
  )
}

/** Pedir para herdar o histórico de um convidado cadastrado com o seu telefone. */
function PhoneClaimForm() {
  const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setMsg('')
    try {
      const guestName = await requestPhoneClaim(phone)
      setMsg(`Pedido enviado. Um admin do grupo precisa aprovar o vínculo com "${guestName}".`)
      setPhone('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-3">
        <h2 className="font-semibold">Já jogou como convidado?</h2>
        <p className="text-sm text-slate-600">
          Se te cadastraram pelo telefone, informe o número para trazer seu histórico.
        </p>
        <Input
          type="tel"
          placeholder="(11) 99999-8888"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
        <ErrorText>{error}</ErrorText>
        <Button type="submit" variant="secondary" disabled={busy || !phone.trim()} className="w-full">
          Pedir vínculo
        </Button>
      </form>
    </Card>
  )
}
