import { Link } from 'react-router'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16 text-ink">
      <h1 className="font-display text-4xl font-bold">404 · Page not found</h1>
      <Link to="/" className="mt-6 inline-block text-red underline">
        Back to Sunday Loaf
      </Link>
    </main>
  )
}
