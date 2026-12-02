import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useMe } from '../auth/AuthProvider.tsx'
import Layout from '../components/Layout.tsx'
import { Button, Card, ErrorText, Input, Spinner } from '../components/ui.tsx'
import {
  createMatch,
  deleteMatch,
  getMatch,
  listMatches,
  listMembers,
  updateMatch,
} from '../lib/api.ts'
import { fromLocalInput, toLocalInput } from '../lib/format.ts'
import type { Member } from '../lib/types.ts'
import {
  EMPTY_LINEUP,
  parseScore,
  sortByFrequency,
  togglePlayer,
  validateMatch,
  type Lineup,
} from '../stats/lineup.ts'
import type { Match } from '../stats/match.ts'

/**
 * Registrar (/g/:groupId/registrar) ou editar (/g/:groupId/partida/:matchId).
 */
export default function RecordMatch() {
  const { groupId = '', matchId } = useParams()
  const editing = Boolean(matchId)
  const me = useMe()
  const navigate = useNavigate()

  const [members, setMembers] = useState<Member[] | null>(null)
  const [recent, setRecent] = useState<Match[]>([])
  const [original, setOriginal] = useState<Match | null>(null)
  const [lineup, setLineup] = useState<Lineup>(EMPTY_LINEUP)
  const [scoreA, setScoreA] = useState('')
  const [scoreB, setScoreB] = useState('')
  const [playedAt, setPlayedAt] = useState('')
  const [seriesId, setSeriesId] = useState(() => crypto.randomUUID())
  const [saved, setSaved] = useState<Match | null>(null)
  const [setsInSeries, setSetsInSeries] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const scoreARef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    Promise.all([
      listMembers(groupId),
      listMatches(groupId, { limit: 100 }),
      matchId ? getMatch(matchId) : Promise.resolve(null),
    ])
      .then(([ms, recentMatches, m]) => {
        setMembers(ms)
        setRecent(recentMatches)
        if (m) {
          setOriginal(m)
          setLineup([m.a1, m.a2, m.b1, m.b2])
          setScoreA(String(m.score_a))
          setScoreB(String(m.score_b))
          setPlayedAt(toLocalInput(m.played_at))
        }
      })
      .catch((e: Error) => setError(e.message))
  }, [groupId, matchId])

  // Quando as 4 vagas ficam cheias, pula para o placar.
  const full = lineup.every(Boolean)
  useEffect(() => {
    if (full && !scoreA) scoreARef.current?.focus()
  }, [full, scoreA])

  const players = useMemo(
    () => sortByFrequency((members ?? []).map((m) => m.player), recent),
    [members, recent],
  )
  const names = useMemo(() => new Map(players.map((p) => [p.id, p.name])), [players])
  const isAdmin = members?.some((m) => m.player.id === me.id && m.role === 'admin') ?? false
  const canEdit = !original || original.created_by === me.id || isAdmin
  const last = recent[0]

  async function onSave(e: FormEvent) {
    e.preventDefault()
    const problem = validateMatch(lineup, scoreA, scoreB)
    if (problem) return setError(problem)
    const [a1, a2, b1, b2] = lineup as [string, string, string, string]
    const input = { a1, a2, b1, b2, score_a: parseScore(scoreA)!, score_b: parseScore(scoreB)! }

    setBusy(true)
    setError('')
    try {
      if (original) {
        await updateMatch(original.id, { ...input, played_at: fromLocalInput(playedAt) })
        navigate(`/g/${groupId}`)
      } else {
        const m = await createMatch(groupId, me.id, input, seriesId)
        setSaved(m)
        setSetsInSeries((n) => n + 1)
        setRecent((r) => [m, ...r])
      }
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function onDelete() {
    if (!original || !window.confirm('Excluir esta partida? Não dá para desfazer.')) return
    setBusy(true)
    try {
      await deleteMatch(original.id)
      navigate(`/g/${groupId}`)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  function anotherSet() {
    setSaved(null)
    setScoreA('')
    setScoreB('')
    setError('')
  }

  function newMatch() {
    anotherSet()
    setLineup(EMPTY_LINEUP)
    setSeriesId(crypto.randomUUID())
    setSetsInSeries(0)
  }

  const title = editing ? 'Editar partida' : 'Registrar partida'
  const back = `/g/${groupId}`

  if (!members && !error) return <Spinner />

  // ---------- depois de salvar ----------
  if (saved) {
    return (
      <Layout title={title} back={back}>
        <Card className="space-y-4 text-center">
          <p className="text-sm font-medium text-emerald-700">
            Set {setsInSeries} salvo!
          </p>
          <p className="text-lg">
            {names.get(saved.a1)} & {names.get(saved.a2)}{' '}
            <strong className="font-mono">
              {saved.score_a} x {saved.score_b}
            </strong>{' '}
            {names.get(saved.b1)} & {names.get(saved.b2)}
          </p>
          <Button onClick={anotherSet} className="w-full">
            + Outro set (mesmas duplas)
          </Button>
          <Button variant="secondary" onClick={newMatch} className="w-full">
            Nova partida
          </Button>
          <Link to={back} className="block text-sm text-teal-700 underline">
            Ver partidas do grupo
          </Link>
        </Card>
      </Layout>
    )
  }

  if (editing && original && !canEdit) {
    return (
      <Layout title={title} back={back}>
        <p>Só quem registrou a partida ou o admin do grupo pode editá-la.</p>
      </Layout>
    )
  }

  // ---------- formulário ----------
  return (
    <Layout title={title} back={back}>
      <form onSubmit={onSave} className="flex flex-col gap-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2">
          <Team label="Dupla A" ids={[lineup[0], lineup[1]]} names={names} onClear={(id) => setLineup(togglePlayer(lineup, id))} />
          <span className="self-center text-sm font-bold text-slate-400">x</span>
          <Team label="Dupla B" ids={[lineup[2], lineup[3]]} names={names} onClear={(id) => setLineup(togglePlayer(lineup, id))} />

          <Input
            ref={scoreARef}
            aria-label="Pontos da dupla A"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            placeholder="0"
            value={scoreA}
            onChange={(e) => setScoreA(e.target.value.replace(/\D/g, ''))}
            className="text-center text-2xl font-bold"
          />
          <span />
          <Input
            aria-label="Pontos da dupla B"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={3}
            placeholder="0"
            value={scoreB}
            onChange={(e) => setScoreB(e.target.value.replace(/\D/g, ''))}
            className="text-center text-2xl font-bold"
          />
        </div>

        {editing && (
          <label className="block text-sm text-slate-600">
            Data e hora
            <Input type="datetime-local" value={playedAt} onChange={(e) => setPlayedAt(e.target.value)} className="mt-1" />
          </label>
        )}

        <ErrorText>{error}</ErrorText>
        <Button type="submit" disabled={busy} className="py-3.5 text-base">
          {busy ? 'Salvando…' : editing ? 'Salvar alterações' : 'Salvar'}
        </Button>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-600">Toque para escalar</h2>
            {!editing && last && (
              <button
                type="button"
                className="text-sm font-medium text-teal-700"
                onClick={() => setLineup([last.a1, last.a2, last.b1, last.b2])}
              >
                Repetir últimas duplas
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {players.map((p) => {
              const slot = lineup.indexOf(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setLineup(togglePlayer(lineup, p.id))}
                  disabled={slot < 0 && full}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium transition ${
                    slot >= 0
                      ? slot < 2
                        ? 'bg-teal-700 text-white'
                        : 'bg-amber-500 text-white'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200 disabled:opacity-40'
                  }`}
                >
                  {p.name}
                </button>
              )
            })}
          </div>
          {players.length < 4 && (
            <p className="text-sm text-slate-500">
              O grupo precisa de pelo menos 4 jogadores. Adicione na aba Jogadores.
            </p>
          )}
        </Card>

        {editing && (
          <Button type="button" variant="danger" onClick={onDelete} disabled={busy}>
            Excluir partida
          </Button>
        )}
      </form>
    </Layout>
  )
}

function Team({ label, ids, names, onClear }: {
  label: string
  ids: [string | null, string | null]
  names: Map<string, string>
  onClear: (id: string) => void
}) {
  return (
    <div className="rounded-2xl bg-white p-2 ring-1 ring-slate-200">
      <p className="mb-1 text-center text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      {ids.map((id, i) =>
        id ? (
          <button
            key={i}
            type="button"
            onClick={() => onClear(id)}
            className="block w-full truncate rounded-lg px-2 py-1.5 text-center text-sm font-semibold hover:bg-slate-50"
            title="Tocar para remover"
          >
            {names.get(id) ?? '?'}
          </button>
        ) : (
          <p key={i} className="rounded-lg px-2 py-1.5 text-center text-sm text-slate-300">
            —
          </p>
        ),
      )}
    </div>
  )
}
