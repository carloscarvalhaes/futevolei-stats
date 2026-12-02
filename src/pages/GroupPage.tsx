import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMe } from '../auth/AuthProvider.tsx'
import AddGuest from '../components/AddGuest.tsx'
import Layout from '../components/Layout.tsx'
import MatchRow from '../components/MatchRow.tsx'
import RankingTab from '../components/RankingTab.tsx'
import { Button, Card, ErrorText, Spinner } from '../components/ui.tsx'
import type { Match } from '../stats/match.ts'
import {
  decidePhoneClaim,
  getGroup,
  listMatches,
  listMembers,
  listPendingPhoneClaims,
  removeMember,
  setMemberRole,
} from '../lib/api.ts'
import type { Group, Member, PhoneClaim } from '../lib/types.ts'

export default function GroupPage() {
  const { groupId = '' } = useParams()
  const me = useMe()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const aba = searchParams.get('aba')
  const tab: Tab = aba === 'jogadores' || aba === 'ranking' ? aba : 'partidas'
  const [group, setGroup] = useState<Group | null | undefined>(undefined)
  const [members, setMembers] = useState<Member[]>([])
  const [claims, setClaims] = useState<PhoneClaim[]>([])
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')

  const isAdmin = members.some((m) => m.player.id === me.id && m.role === 'admin')

  const load = useCallback(async () => {
    try {
      const [g, ms] = await Promise.all([getGroup(groupId), listMembers(groupId)])
      setGroup(g)
      setMembers(ms)
      if (ms.some((m) => m.player.id === me.id && m.role === 'admin')) {
        setClaims(await listPendingPhoneClaims(groupId))
      }
    } catch (e) {
      setError((e as Error).message)
    }
  }, [groupId, me.id])

  useEffect(() => {
    load()
  }, [load])

  async function act(fn: () => Promise<unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return
    setError('')
    try {
      await fn()
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (group === undefined && !error) return <Spinner />
  if (!group) {
    return (
      <Layout title="Grupo" back="/">
        <p>Grupo não encontrado ou você não é membro.</p>
        <ErrorText>{error}</ErrorText>
      </Layout>
    )
  }

  const inviteUrl = `${window.location.origin}/convite/${group.invite_code}`

  return (
    <Layout title={group.name} back="/">
      <Tabs
        value={tab}
        onChange={(t) => setSearchParams(t === 'partidas' ? {} : { aba: t }, { replace: true })}
        badge={claims.length > 0 ? 'jogadores' : undefined}
      />

      {tab === 'partidas' ? (
        <MatchesTab groupId={group.id} members={members} isAdmin={isAdmin} />
      ) : tab === 'ranking' ? (
        <RankingTab groupId={group.id} members={members} />
      ) : (
      <>
      <InviteCard url={inviteUrl} />

      {claims.length > 0 && (
        <Card className="space-y-3">
          <h2 className="font-semibold">Pedidos de vínculo por telefone</h2>
          {claims.map((c) => (
            <div key={c.claim_id} className="space-y-2 border-t border-slate-100 pt-3 first:border-0 first:pt-0">
              <p className="text-sm">
                <strong>{c.claimant_name}</strong>
                {c.claimant_email ? ` (${c.claimant_email})` : ''} diz ser o convidado{' '}
                <strong>{c.guest_name}</strong>.
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => act(() => decidePhoneClaim(c.claim_id, false))}>
                  Recusar
                </Button>
                <Button
                  className="flex-1"
                  onClick={() =>
                    act(
                      () => decidePhoneClaim(c.claim_id, true),
                      `Aprovar? Todo o histórico de "${c.guest_name}" passa para ${c.claimant_name}. Não dá para desfazer.`,
                    )
                  }
                >
                  Aprovar
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <Card className="space-y-1">
        <h2 className="mb-2 font-semibold">Jogadores ({members.length})</h2>
        <ul className="divide-y divide-slate-100">
          {members.map((m) => (
            <MemberRow
              key={m.player.id}
              member={m}
              href={`/g/${group.id}/jogador/${m.player.id}`}
              isMe={m.player.id === me.id}
              canManage={isAdmin && m.player.id !== me.id}
              onRemove={() =>
                act(() => removeMember(group.id, m.player.id), `Remover ${m.player.name} do grupo? As partidas dele continuam.`)
              }
              onToggleAdmin={() =>
                act(() => setMemberRole(group.id, m.player.id, m.role === 'admin' ? 'member' : 'admin'))
              }
            />
          ))}
        </ul>
      </Card>

      {adding ? (
        <AddGuest
          groupId={group.id}
          onCancel={() => setAdding(false)}
          onAdded={() => {
            setAdding(false)
            load()
          }}
        />
      ) : (
        <Button variant="secondary" onClick={() => setAdding(true)}>
          + Adicionar jogador
        </Button>
      )}

      <ErrorText>{error}</ErrorText>

      <Button
        variant="danger"
        className="mt-6"
        onClick={() =>
          act(async () => {
            await removeMember(group.id, me.id)
            navigate('/')
          }, 'Sair deste grupo?')
        }
      >
        Sair do grupo
      </Button>
      </>
      )}
    </Layout>
  )
}

type Tab = 'partidas' | 'ranking' | 'jogadores'

function Tabs({ value, onChange, badge }: { value: Tab; onChange: (t: Tab) => void; badge?: Tab }) {
  const tabs: [Tab, string][] = [
    ['partidas', 'Partidas'],
    ['ranking', 'Ranking'],
    ['jogadores', 'Jogadores'],
  ]
  return (
    <div className="grid grid-cols-3 rounded-xl bg-slate-200/70 p-1">
      {tabs.map(([t, label]) => (
        <button
          key={t}
          onClick={() => onChange(t)}
          className={`relative rounded-lg py-2 text-sm font-semibold transition ${
            value === t ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
          }`}
        >
          {label}
          {badge === t && <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-red-500" />}
        </button>
      ))}
    </div>
  )
}

function MatchesTab({ groupId, members, isAdmin }: { groupId: string; members: Member[]; isAdmin: boolean }) {
  const me = useMe()
  const [playerId, setPlayerId] = useState('')
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setMatches(null)
    listMatches(groupId, { playerId: playerId || undefined })
      .then(setMatches)
      .catch((e: Error) => setError(e.message))
  }, [groupId, playerId])

  const names = new Map(members.map((m) => [m.player.id, m.player.name]))

  return (
    <div className="flex flex-col gap-4">
      <Link
        to={`/g/${groupId}/registrar`}
        className="rounded-2xl bg-teal-700 py-4 text-center text-base font-bold text-white shadow-sm hover:bg-teal-800"
      >
        + Registrar partida
      </Link>

      <div className="grid grid-cols-2 gap-2">
        <Link
          to={`/g/${groupId}/jogador/${me.id}`}
          className="rounded-2xl bg-white py-3 text-center text-sm font-semibold text-teal-700 ring-1 ring-slate-200 hover:ring-teal-400"
        >
          📊 Meu desempenho
        </Link>
        <Link
          to={`/g/${groupId}/confronto`}
          className="rounded-2xl bg-white py-3 text-center text-sm font-semibold text-teal-700 ring-1 ring-slate-200 hover:ring-teal-400"
        >
          ⚔️ Confronto
        </Link>
      </div>

      <select
        aria-label="Filtrar por jogador"
        value={playerId}
        onChange={(e) => setPlayerId(e.target.value)}
        className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
      >
        <option value="">Todos os jogadores</option>
        {members.map((m) => (
          <option key={m.player.id} value={m.player.id}>
            {m.player.name}
          </option>
        ))}
      </select>

      <ErrorText>{error}</ErrorText>
      {!matches && !error && <Spinner />}
      {matches?.length === 0 && (
        <p className="py-6 text-center text-sm text-slate-500">Nenhuma partida registrada ainda.</p>
      )}
      {matches && matches.length > 0 && (
        <Card className="py-1">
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
      )}
      {matches?.length === 100 && (
        <p className="text-center text-xs text-slate-400">Mostrando as 100 partidas mais recentes.</p>
      )}
    </div>
  )
}

function InviteCard({ url }: { url: string }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    // No celular abre o menu de compartilhar (WhatsApp etc.); no computador copia.
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Convite Futevôlei Stats', url })
        return
      } catch {
        /* usuário cancelou: cai para copiar */
      }
    }
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card className="space-y-2">
      <h2 className="font-semibold">Convidar para o grupo</h2>
      <p className="break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700">{url}</p>
      <Button onClick={share} className="w-full">
        {copied ? 'Link copiado!' : 'Compartilhar link'}
      </Button>
    </Card>
  )
}

function MemberRow({ member, href, isMe, canManage, onRemove, onToggleAdmin }: {
  member: Member
  href: string
  isMe: boolean
  canManage: boolean
  onRemove: () => void
  onToggleAdmin: () => void
}) {
  const [open, setOpen] = useState(false)
  const guest = member.player.user_id === null

  return (
    <li className="py-2">
      <div className="flex items-center gap-2">
        <Link to={href} className="flex-1 hover:text-teal-700">
          {member.player.name}
          {isMe && <span className="text-slate-400"> (você)</span>}
          <span className="ml-1 text-slate-300">›</span>
        </Link>
        {member.role === 'admin' && <Badge className="bg-teal-100 text-teal-800">admin</Badge>}
        {guest && <Badge className="bg-slate-100 text-slate-600">convidado</Badge>}
        {canManage && (
          <button className="px-2 text-slate-400" onClick={() => setOpen(!open)} aria-label="Opções">
            ⋯
          </button>
        )}
      </div>
      {open && (
        <div className="mt-2 flex gap-2">
          {!guest && (
            <Button variant="secondary" onClick={onToggleAdmin}>
              {member.role === 'admin' ? 'Tirar admin' : 'Tornar admin'}
            </Button>
          )}
          <Button variant="danger" onClick={onRemove}>
            Remover
          </Button>
        </div>
      )}
    </li>
  )
}

function Badge({ children, className }: { children: string; className: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>{children}</span>
}
