// What this does: If someone visits an incorrect URL, they will see a professional 404 page with a button to return home.
import { Link } from 'react-router-dom'
import { Home, AlertCircle } from 'lucide-react'

function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
      <div className="max-w-md text-center">
        <div className="mb-6 flex justify-center">
          <div className="rounded-full bg-blue-100 p-5 text-blue-600">
            <AlertCircle size={48} />
          </div>
        </div>

        <h1 className="text-7xl font-extrabold text-blue-600">
          404
        </h1>

        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Page Not Found
        </h2>

        <p className="mt-3 text-slate-500">
          Sorry, the page you are looking for does not exist
          or may have been moved.
        </p>

        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700"
        >
          <Home size={18} />
          Back to Home
        </Link>
      </div>
    </div>
  )
}

export default NotFound
