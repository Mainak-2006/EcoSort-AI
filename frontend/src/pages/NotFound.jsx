import { Link } from 'react-router-dom'
import { ArrowLeft, Leaf, ScanLine } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="container-page grid min-h-[62vh] place-items-center py-16">
      <div className="text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-emerald-100 text-emerald-700">
          <Leaf className="h-7 w-7" />
        </span>
        <p className="mt-6 font-display text-6xl italic text-forest-900/20">404</p>
        <h1 className="mt-2 text-2xl font-extrabold text-forest-950">This page went to compost</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-forest-900/55">
          The page you were looking for does not exist. Head back and sort something real instead.
        </p>
        <div className="mt-7 flex flex-col justify-center gap-2 sm:flex-row">
          <Link to="/" className="btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Back home
          </Link>
          <Link to="/classify" className="btn-primary">
            <ScanLine className="h-4 w-4" />
            Classify a photo
          </Link>
        </div>
      </div>
    </div>
  )
}
