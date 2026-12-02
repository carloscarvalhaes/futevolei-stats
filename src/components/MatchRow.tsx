import { Link } from 'react-router'
import { formatDateTime } from '../lib/format.ts'
import { winnerSide, type Match } from '../stats/match.ts'

/** Uma linha da lista: "Ana & Bia  18 x 15  Caio & Davi". */
export default function MatchRow({ match, names, editHref }: {
  match: Match
  names: Map<string, string>
  editHref?: string
}) {
  const n = (id: string) => names.get(id) ?? 'Ex-membro'
  const aWon = winnerSide(match) === 'A'

  const body = (
    <div className="flex items-center gap-2 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
          <span className={`truncate text-right ${aWon ? 'font-semibold' : 'text-slate-500'}`}>
            {n(match.a1)} & {n(match.a2)}
          </span>
          <span className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono font-semibold tabular-nums">
            {match.score_a} x {match.score_b}
          </span>
          <span className={`truncate ${!aWon ? 'font-semibold' : 'text-slate-500'}`}>
            {n(match.b1)} & {n(match.b2)}
          </span>
        </div>
        <p className="mt-0.5 text-center text-xs text-slate-400">{formatDateTime(match.played_at)}</p>
      </div>
      {editHref && <span className="text-slate-300">›</span>}
    </div>
  )

  return <li>{editHref ? <Link to={editHref}>{body}</Link> : body}</li>
}
