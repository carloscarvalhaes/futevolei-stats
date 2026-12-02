import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Card, ErrorText, Spinner } from '../components/ui.tsx'
import { getInvitePreview, joinGroup, type InvitePreview } from '../lib/api.ts'

/** /convite/:code — entrar num grupo pelo link. */
export default function Join() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getInvitePreview(code)
      .then(setPreview)
      .catch((e: Error) => setError(e.message))
  }, [code])

  async function onJoin() {
    setBusy(true)
    try {
      const gid = await joinGroup(code)
      navigate(`/g/${gid}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  if (preview === undefined && !error) return <Spinner />

  return (
    <main className="flex flex-1 flex-col justify-center">
      <Card className="space-y-4 text-center">
        {preview ? (
          <>
            <p className="text-sm text-slate-600">Você foi convidado(a) para o grupo</p>
            <h1 className="text-2xl font-bold">{preview.name}</h1>
            <p className="text-sm text-slate-500">{preview.member_count} jogador(es)</p>
            <Button onClick={onJoin} disabled={busy} className="w-full">
              Entrar no grupo
            </Button>
          </>
        ) : (
          <p className="font-semibold">Convite inválido ou expirado.</p>
        )}
        <ErrorText>{error}</ErrorText>
        <Button variant="ghost" onClick={() => navigate('/')}>
          Ir para meus grupos
        </Button>
      </Card>
    </main>
  )
}
