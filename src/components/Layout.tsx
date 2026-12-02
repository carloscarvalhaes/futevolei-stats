import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useMe } from '../auth/AuthProvider.tsx'

export default function Layout({
  title,
  back,
  children,
}: {
  title: string
  back?: string
  children: ReactNode
}) {
  const me = useMe()
  return (
    <div className="flex flex-1 flex-col gap-4">
      <header className="flex items-center gap-3">
        {back && (
          <Link to={back} className="-ml-2 rounded-lg px-2 py-1 text-xl text-teal-700" aria-label="Voltar">
            ←
          </Link>
        )}
        <h1 className="flex-1 truncate text-xl font-bold">{title}</h1>
        <Link
          to="/perfil"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white"
          aria-label="Meu perfil"
          title={me.name}
        >
          {me.name.slice(0, 1).toUpperCase()}
        </Link>
      </header>
      {children}
    </div>
  )
}
