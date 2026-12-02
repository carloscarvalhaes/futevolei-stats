import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import Layout from '../components/Layout.tsx'
import { Button, Card, ErrorText, Input, Spinner } from '../components/ui.tsx'
import { createGroup, listMyGroups } from '../lib/api.ts'
import type { Group } from '../lib/types.ts'

export default function Groups() {
  const navigate = useNavigate()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    listMyGroups()
      .then(setGroups)
      .catch((e: Error) => setError(e.message))
  }, [])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const g = await createGroup(name)
      navigate(`/g/${g.id}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Layout title="Meus grupos">
      {!groups && !error && <Spinner />}
      <ErrorText>{error}</ErrorText>

      {groups && groups.length === 0 && (
        <p className="text-sm text-slate-600">
          Você ainda não está em nenhum grupo. Crie um ou peça o link de convite para alguém do grupo.
        </p>
      )}

      <ul className="space-y-2">
        {groups?.map((g) => (
          <li key={g.id}>
            <Link to={`/g/${g.id}`}>
              <Card className="flex items-center justify-between hover:ring-teal-400">
                <span className="font-semibold">{g.name}</span>
                <span className="text-slate-400">›</span>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      {creating ? (
        <Card>
          <form onSubmit={onCreate} className="space-y-3">
            <label className="block text-sm font-medium" htmlFor="group-name">
              Nome do grupo
            </label>
            <Input
              id="group-name"
              required
              maxLength={60}
              autoFocus
              placeholder="Ex.: Futevôlei de sábado"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setCreating(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={busy || !name.trim()} className="flex-1">
                Criar grupo
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <Button onClick={() => setCreating(true)}>+ Criar grupo</Button>
      )}
    </Layout>
  )
}
