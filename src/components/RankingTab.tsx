import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useMe } from '../auth/AuthProvider.tsx'
import { listMatches } from '../lib/api.ts'
import type { Member } from '../lib/types.ts'
import type { Match } from '../stats/match.ts'
import { computeRanking, DEFAULT_MIN_GAMES, type RankingRow } from '../stats/ranking.ts'
import { Card, ErrorText, Spinner } from './ui.tsx'

export default function RankingTab({ groupId, members }: { groupId: string; members: Member[] }) {
  const me = useMe()
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listMatches(groupId, { limit: 1000 })
      .then(setMatches)
      .catch((e: Error) => setError(e.message))
  }, [groupId])

  const ranking = useMemo(
    () => (matches ? computeRanking(matches, members.map((m) => m.player)) : null),
    [matches, members],
  )

  if (error) return <ErrorText>{error}</ErrorText>
  if (!ranking) return <Spinner />

  const href = (id: string) => `/g/${groupId}/jogador/${id}`

  if (ranking.ranked.length === 0 && ranking.provisional.length === 0) {
    return <p className="py-6 text-center text-sm text-slate-500">Registre partidas para ver o ranking.</p>
  }

  return (
    <div className="flex flex-col gap-4">
      {ranking.hottest && (
        <Link to={href(ranking.hottest.id)}>
          <Card className="flex items-center gap-3 bg-amber-50 ring-amber-200">
            <span className="text-3xl">🔥</span>
            <div>
              <p className="font-semibold">{ranking.hottest.name} está on fire</p>
              <p className="text-sm text-slate-600">{ranking.hottest.currentStreak} vitórias seguidas</p>
            </div>
          </Card>
        </Link>
      )}

      {ranking.ranked.length > 0 ? (
        <Card className="py-1">
          <ol className="divide-y divide-slate-100">
            {ranking.ranked.map((r, i) => (
              <Row key={r.id} row={r} pos={i + 1} href={href(r.id)} isMe={r.id === me.id} />
            ))}
          </ol>
        </Card>
      ) : (
        <p className="text-center text-sm text-slate-500">
          Ninguém tem {DEFAULT_MIN_GAMES} jogos ainda para entrar no ranking.
        </p>
      )}

      {ranking.provisional.length > 0 && (
        <div className="space-y-2">
          <h2 className="px-1 text-sm font-semibold text-slate-500">
            Menos de {DEFAULT_MIN_GAMES} jogos (fora do ranking)
          </h2>
          <Card className="py-1">
            <ul className="divide-y divide-slate-100">
              {ranking.provisional.map((r) => (
                <Row key={r.id} row={r} href={href(r.id)} isMe={r.id === me.id} />
              ))}
            </ul>
          </Card>
        </div>
      )}
    </div>
  )
}

const MEDALS = ['🥇', '🥈', '🥉']

function Row({ row, pos, href, isMe }: { row: RankingRow; pos?: number; href: string; isMe: boolean }) {
  return (
    <li>
      <Link to={href} className={`flex items-center gap-3 py-2.5 ${isMe ? 'font-semibold' : ''}`}>
        <span className="w-7 text-center text-sm text-slate-500">
          {pos ? (MEDALS[pos - 1] ?? `${pos}º`) : '·'}
        </span>
        <span className="min-w-0 flex-1 truncate">
          {row.name}
          {row.currentStreak >= 3 && ' 🔥'}
        </span>
        <span className="text-right text-xs tabular-nums text-slate-500">
          {row.wins}V {row.losses}D
        </span>
        <span className="w-12 text-right font-mono font-semibold tabular-nums text-teal-700">
          {Math.round((row.winRate ?? 0) * 100)}%
        </span>
      </Link>
    </li>
  )
}
