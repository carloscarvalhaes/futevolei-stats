import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { computeOpponents, rivals, type OpponentRecord } from '../stats/headToHead.ts'
import { useMe } from '../auth/AuthProvider.tsx'
import Layout from '../components/Layout.tsx'
import MatchRow from '../components/MatchRow.tsx'
import { Card, ErrorText, Spinner } from '../components/ui.tsx'
import { listMatches, listMembers } from '../lib/api.ts'
import type { Member } from '../lib/types.ts'
import type { Match } from '../stats/match.ts'
import { computePlayerStats } from '../stats/player.ts'

/** /g/:groupId/jogador/:playerId — desempenho do jogador dentro do grupo. */
export default function PlayerPage() {
  const { groupId = '', playerId = '' } = useParams()
  const me = useMe()
  const [members, setMembers] = useState<Member[] | null>(null)
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([listMembers(groupId), listMatches(groupId, { playerId, limit: 1000 })])
      .then(([ms, mt]) => {
        setMembers(ms)
        setMatches(mt)
      })
      .catch((e: Error) => setError(e.message))
  }, [groupId, playerId])

  const stats = useMemo(() => (matches ? computePlayerStats(matches, playerId) : null), [matches, playerId])
  const names = useMemo(() => new Map((members ?? []).map((m) => [m.player.id, m.player.name])), [members])
  const isAdmin = members?.some((m) => m.player.id === me.id && m.role === 'admin') ?? false
  const name = names.get(playerId) ?? 'Jogador'
  const back = `/g/${groupId}`

  if (error) {
    return (
      <Layout title="Jogador" back={back}>
        <ErrorText>{error}</ErrorText>
      </Layout>
    )
  }
  if (!stats || !matches) return <Spinner />

  return (
    <Layout title={playerId === me.id ? `${name} (você)` : name} back={back}>
      {stats.played === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">Ainda sem partidas neste grupo.</p>
      ) : (
        <>
          <Card className="space-y-4">
            <div className="text-center">
              <p className="text-5xl font-bold text-teal-700">{Math.round(stats.winRate! * 100)}%</p>
              <p className="text-sm text-slate-500">de vitórias</p>
            </div>
            <div className="grid grid-cols-3 text-center">
              <Stat label="Jogos" value={stats.played} />
              <Stat label="Vitórias" value={stats.wins} className="text-emerald-700" />
              <Stat label="Derrotas" value={stats.losses} className="text-red-700" />
            </div>
          </Card>

          <div className="grid grid-cols-2 gap-3">
            <Card className="text-center">
              <p className="text-3xl font-bold">
                {stats.currentStreak}
                {stats.currentStreak >= 3 && ' 🔥'}
              </p>
              <p className="text-xs text-slate-500">vitórias seguidas agora</p>
            </Card>
            <Card className="text-center">
              <p className="text-3xl font-bold">{stats.bestStreak}</p>
              <p className="text-xs text-slate-500">maior sequência</p>
            </Card>
          </div>

          <Card className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-600">Últimos {stats.last5.length}</h2>
            <div className="flex gap-2" aria-label="Últimos resultados, do mais recente ao mais antigo">
              {stats.last5.map((r, i) => (
                <span
                  key={i}
                  title={r === 'W' ? 'Vitória' : 'Derrota'}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white ${
                    r === 'W' ? 'bg-emerald-600' : 'bg-red-600'
                  }`}
                >
                  {r === 'W' ? 'V' : 'D'}
                </span>
              ))}
            </div>
            <p className="text-xs text-slate-400">Mais recente à esquerda.</p>
          </Card>

          <RivalsCard
            matches={matches}
            playerId={playerId}
            names={names}
            h2hHref={(oppId) => `/g/${groupId}/confronto?x=${playerId}&y=${oppId}`}
          />

          <Card className="py-1">
            <h2 className="pt-3 text-sm font-semibold text-slate-600">Partidas</h2>
            <ul className="divide-y divide-slate-100">
              {matches.map((m) => (
                <MatchRow
                  key={m.id}
                  match={m}
                  names={names}
                  editHref={m.created_by === me.id || isAdmin ? `/g/${groupId}/partida/${m.id}` : undefined}
                />
              ))}
            </ul>
          </Card>
        </>
      )}
    </Layout>
  )
}

/** Fregueses (mais vence) e carrascos (mais perde), mínimo de 3 confrontos. */
function RivalsCard({ matches, playerId, names, h2hHref }: {
  matches: Match[]
  playerId: string
  names: Map<string, string>
  h2hHref: (opponentId: string) => string
}) {
  const { fregueses, carrascos } = useMemo(
    () => rivals(computeOpponents(matches, playerId)),
    [matches, playerId],
  )

  const list = (items: OpponentRecord[], empty: string) =>
    items.length === 0 ? (
      <p className="text-sm text-slate-400">{empty}</p>
    ) : (
      <ul className="space-y-1">
        {items.map((r) => (
          <li key={r.id}>
            <Link to={h2hHref(r.id)} className="flex items-center justify-between rounded-lg py-1 hover:text-teal-700">
              <span className="truncate">{names.get(r.id) ?? 'Ex-membro'}</span>
              <span className="font-mono text-sm tabular-nums text-slate-500">
                {r.wins} x {r.losses} ›
              </span>
            </Link>
          </li>
        ))}
      </ul>
    )

  return (
    <div className="grid grid-cols-2 gap-3">
      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-emerald-700">😎 Fregueses</h2>
        {list(fregueses, 'Ninguém ainda.')}
      </Card>
      <Card className="space-y-2">
        <h2 className="text-sm font-semibold text-red-700">😬 Carrascos</h2>
        {list(carrascos, 'Ninguém ainda.')}
      </Card>
      <p className="col-span-2 -mt-1 text-xs text-slate-400">Mínimo de 3 confrontos. Toque para ver o confronto.</p>
    </div>
  )
}

function Stat({ label, value, className = '' }: { label: string; value: number; className?: string }) {
  return (
    <div>
      <p className={`text-2xl font-bold ${className}`}>{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  )
}
