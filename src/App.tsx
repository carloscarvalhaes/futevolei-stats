import { useEffect } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router'
import { useAuth } from './auth/AuthProvider.tsx'
import { ErrorText, Spinner } from './components/ui.tsx'
import { NEW_PASSWORD_PATH } from './lib/api.ts'
import { isSupabaseConfigured } from './lib/supabase.ts'
import GroupPage from './pages/GroupPage.tsx'
import Groups from './pages/Groups.tsx'
import HeadToHeadPage from './pages/HeadToHeadPage.tsx'
import Join from './pages/Join.tsx'
import Login from './pages/Login.tsx'
import NewPassword from './pages/NewPassword.tsx'
import NotFound from './pages/NotFound.tsx'
import Onboarding from './pages/Onboarding.tsx'
import PlayerPage from './pages/PlayerPage.tsx'
import Profile from './pages/Profile.tsx'
import RecordMatch from './pages/RecordMatch.tsx'

// Se a pessoa abriu um convite sem estar logada, lembramos o caminho
// para voltar a ele depois do login (ou da confirmação do cadastro).
const PENDING_PATH_KEY = 'pendingPath'

function safeStorage<T>(fn: () => T): T | null {
  try {
    return fn()
  } catch {
    return null
  }
}

export default function App() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-6">
      <Gate />
    </div>
  )
}

function Gate() {
  const { loading, session, player, error, recovering } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  // sem login: guarda o convite para depois
  useEffect(() => {
    if (!loading && !session && location.pathname.startsWith('/convite/')) {
      safeStorage(() => localStorage.setItem(PENDING_PATH_KEY, location.pathname))
    }
  }, [loading, session, location.pathname])

  // logado: se havia convite pendente, vai para ele
  useEffect(() => {
    if (!player || player.needs_name) return
    const pending = safeStorage(() => localStorage.getItem(PENDING_PATH_KEY))
    if (pending) {
      safeStorage(() => localStorage.removeItem(PENDING_PATH_KEY))
      if (pending !== location.pathname) navigate(pending, { replace: true })
    }
  }, [player, location.pathname, navigate])

  if (!isSupabaseConfigured) {
    return <ErrorText>Supabase não configurado: preencha o .env.local (veja env.example).</ErrorText>
  }
  if (loading) return <Spinner />
  if (!session) return <Login />
  if (recovering || location.pathname === NEW_PASSWORD_PATH) return <NewPassword />
  if (error || !player) return <ErrorText>Erro ao carregar seu jogador: {error}</ErrorText>
  if (player.needs_name) return <Onboarding />

  return (
    <Routes>
      <Route path="/" element={<Groups />} />
      <Route path="/g/:groupId" element={<GroupPage />} />
      <Route path="/g/:groupId/registrar" element={<RecordMatch />} />
      <Route path="/g/:groupId/partida/:matchId" element={<RecordMatch />} />
      <Route path="/g/:groupId/jogador/:playerId" element={<PlayerPage />} />
      <Route path="/g/:groupId/confronto" element={<HeadToHeadPage />} />
      <Route path="/convite/:code" element={<Join />} />
      <Route path="/perfil" element={<Profile />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
