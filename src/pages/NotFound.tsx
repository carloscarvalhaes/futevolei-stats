import { Link } from 'react-router'

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
      <h1 className="text-2xl font-bold">Página não encontrada</h1>
      <Link to="/" className="text-teal-700 underline">
        Voltar ao início
      </Link>
    </main>
  )
}
