import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useMe } from '../auth/AuthProvider.tsx'
import Layout from '../components/Layout.tsx'
import MatchRow from '../components/MatchRow.tsx'
import { Card, ErrorText, Spinner } from '../components/ui.tsx'
import { listMatches, listMembers } from '../lib/api.ts'
import type { Member } from '../lib/types.ts'
import { computeHeadToHead } from '../stats/headToHead.ts'
import type { Match } from '../stats/match.ts'

/** /g/:groupId/confronto?x=...&y=... — retrospecto de X contra Y. */
export default function HeadToHeadPage() {
  const { groupId = '' } = useParams()
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const x = params.get('x') ?? me.id
  const y = params.get('y') ?? ''

  const [members, setMembers] = useState<Member[] | null>(null)
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listMembers(groupId)
      .then(setMembers)
      .catch((e: Error) => setError(e.message))
  }, [groupId])

  // Busca só as partidas de X; o confronto é filtrado em memória.
  useEffect(() => {
    if (!x) return
    setMatches(null)
    listMatches(groupId, { playerId: x, limit: 1000 })
      .then(setMatches)
      .catch((e: Error) => setError(e.message))
  }, [groupId, x])

  const names = useMemo(() => new Map((members ?? []).map((m) => [m.player.id, m.player.name])), [members])
  const isAdmin = members?.some((m) => m.player.id === me.id && m.role === 'admin') ?? false
  const h2h = useMemo(
    () => (matches && y && y !== x ? computeHeadToHead(matches, x, y) : null),
    [matches, x, y],
  )

  function pick(key: 'x' | 'y', value: string) {
    const next = { x, y, [key]: value }
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)), { replace: true })
  }

  const back = `/g/${groupId}`
  if (!members && !error) return <Spinner />

  return (
    <Layout title="Confronto" back={back}>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <PlayerSelect label="Jogador X" value={x} members={members ?? []} onChange={(v) => pick('x', v)} />
        <span className="text-sm font-bold text-slate-400">vs</span>
        <PlayerSelect label="Jogador Y" value={y} members={members ?? []} onChange={(v) => pick('y', v)} />
      </div>

      <ErrorText>{error}</ErrorText>

      {!y && <p className="py-6 text-center text-sm text-slate-500">Escolha o adversário.</p>}
      {y && y === x && <p className="py-6 text-center text-sm text-slate-500">Escolha dois jogadores diferentes.</p>}
      {y && y !== x && !h2h && !error && <Spinner />}

      {h2h && (
        <>
          <Card className="text-center">
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <Side name={names.get(x)} wins={h2h.xWins} leading={h2h.xWins > h2h.yWins} />
              <span className="text-2xl font-bold text-slate-300">x</span>
              <Side name={names.get(y)} wins={h2h.yWins} leading={h2h.yWins > h2h.xWins} />
            </div>
            <p className="mt-3 text-sm text-slate-500">
              {h2h.matches.length === 0
                ? 'Ainda não se enfrentaram.'
                : `${h2h.matches.length} confronto(s) em lados opostos`}
            </p>
          </Card>

          {h2h.matches.length > 0 && (
            <Card className="py-1">
              <ul className="divide-y divide-slate-100">
                {h2h.matches.map((m) => (
                  <MatchRow
                    key={m.id}
                    match={m}
                    names={names}
                    editHref={m.created_by === me.id || isAdmin ? `/g/${groupId}/partida/${m.id}` : undefined}
                  />
                ))}
              </ul>
            </Card>
          )}

          <p className="text-center text-xs text-slate-400">
            Partidas em que jogaram juntos não contam.{' '}
            <Link to={`/g/${groupId}/jogador/${y}`} className="text-teal-700 underline">
              Ver perfil de {names.get(y)}
            </Link>
          </p>
        </>
      )}
    </Layout>
  )
}

function PlayerSelect({ label, value, members, onChange }: {
  label: string
  value: string
  members: Member[]
  onChange: (id: string) => void
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full min-w-0 rounded-xl border border-slate-300 bg-white px-2 py-2.5 text-sm font-semibold"
    >
      <option value="">Escolher…</option>
      {members.map((m) => (
        <option key={m.player.id} value={m.player.id}>
          {m.player.name}
        </option>
      ))}
    </select>
  )
}

function Side({ name, wins, leading }: { name?: string; wins: number; leading: boolean }) {
  return (
    <div className="min-w-0">
      <p className={`text-5xl font-bold ${leading ? 'text-teal-700' : 'text-slate-700'}`}>{wins}</p>
      <p className="mt-1 truncate text-sm font-semibold">{name ?? 'Ex-membro'}</p>
    </div>
  )
}
