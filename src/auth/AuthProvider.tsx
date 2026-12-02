import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase.ts'
import { ensurePlayer, signOut as apiSignOut } from '../lib/api.ts'
import type { Player } from '../lib/types.ts'

interface AuthState {
  loading: boolean
  session: Session | null
  player: Player | null
  error: string | null
  /** true quando a pessoa entrou pelo link de "Esqueci a senha" e ainda não definiu a nova. */
  recovering: boolean
  finishRecovery: () => void
  setPlayer: (p: Player) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [player, setPlayer] = useState<Player | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [recovering, setRecovering] = useState(false)

  // 1) acompanha a sessão (login/logout, confirmação de e-mail, link de nova senha)
  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (!data.session) setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (!s) {
        setPlayer(null)
        setRecovering(false)
        setLoading(false)
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // 2) com sessão, garante o jogador vinculado à conta
  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    setLoading(true)
    ensurePlayer()
      .then((p) => {
        setPlayer(p)
        setError(null)
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
  }, [userId])

  const signOut = useCallback(async () => {
    await apiSignOut()
  }, [])

  const finishRecovery = useCallback(() => setRecovering(false), [])

  return (
    <AuthContext.Provider
      value={{ loading, session, player, error, recovering, finishRecovery, setPlayer, signOut }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}

/** Atalho para telas que só aparecem com jogador carregado. */
export function useMe(): Player {
  const { player } = useAuth()
  if (!player) throw new Error('jogador não carregado')
  return player
}
