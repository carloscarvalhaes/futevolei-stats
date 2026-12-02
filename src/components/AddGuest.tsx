import { useState, type FormEvent } from 'react'
import { addGuest, findPlayerByContact } from '../lib/api.ts'
import { Button, Card, ErrorText, Input } from './ui.tsx'

type Step =
  | { kind: 'search' }
  | { kind: 'found'; id: string; name: string }
  | { kind: 'new' }

/**
 * Adicionar jogador ao grupo:
 * 1) busca pelo e-mail ou telefone EXATO (pode pular);
 * 2) se achou, confirma; se não, cria um convidado só com o nome.
 */
export default function AddGuest({ groupId, onAdded, onCancel }: {
  groupId: string
  onAdded: () => void
  onCancel: () => void
}) {
  const [step, setStep] = useState<Step>({ kind: 'search' })
  const [contact, setContact] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      if (!contact.trim()) return setStep({ kind: 'new' })
      const found = await findPlayerByContact(contact)
      setStep(found ? { kind: 'found', ...found } : { kind: 'new' })
    })
  }

  const onAdd = (e?: FormEvent) => {
    e?.preventDefault()
    run(async () => {
      await addGuest(groupId, name, contact.trim())
      onAdded()
    })
  }

  return (
    <Card className="space-y-3">
      <h2 className="font-semibold">Adicionar jogador</h2>

      {step.kind === 'search' && (
        <form onSubmit={onSearch} className="space-y-3">
          <label className="block text-sm text-slate-600" htmlFor="contact">
            E-mail ou telefone (opcional, ajuda a não duplicar)
          </label>
          <Input
            id="contact"
            autoFocus
            placeholder="email@exemplo.com ou (11) 99999-8888"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" disabled={busy} className="flex-1">
              {contact.trim() ? 'Buscar' : 'Continuar sem contato'}
            </Button>
          </div>
        </form>
      )}

      {step.kind === 'found' && (
        <div className="space-y-3">
          <p>
            Encontrado: <strong>{step.name}</strong>
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setStep({ kind: 'search' })}>
              Voltar
            </Button>
            <Button onClick={() => onAdd()} disabled={busy} className="flex-1">
              Adicionar ao grupo
            </Button>
          </div>
        </div>
      )}

      {step.kind === 'new' && (
        <form onSubmit={onAdd} className="space-y-3">
          <p className="text-sm text-slate-600">
            {contact.trim() ? 'Ninguém cadastrado com esse contato. ' : ''}
            Criar convidado:
          </p>
          <Input
            autoFocus
            required
            maxLength={60}
            placeholder="Nome ou apelido"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={() => setStep({ kind: 'search' })}>
              Voltar
            </Button>
            <Button type="submit" disabled={busy || !name.trim()} className="flex-1">
              Criar e adicionar
            </Button>
          </div>
        </form>
      )}

      <ErrorText>{error}</ErrorText>
    </Card>
  )
}
