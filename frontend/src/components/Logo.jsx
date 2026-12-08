import { Link } from 'react-router-dom'
import { Recycle } from 'lucide-react'
import { cn } from '../lib/cn'

export default function Logo({ dark = false, className }) {
  return (
    <Link
      to="/"
      className={cn('group flex items-center gap-2.5 rounded-2xl focus-visible:ring-offset-2', className)}
      aria-label="EcoSort AI home"
    >
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 via-emerald-600 to-forest-900 shadow-[0_8px_20px_-8px_rgba(16,185,129,0.7)] transition-transform duration-300 group-hover:-rotate-6">
        <Recycle className="h-[22px] w-[22px] text-white" strokeWidth={2.4} />
      </span>
      <span className={cn('text-[17px] font-extrabold tracking-tight', dark ? 'text-white' : 'text-forest-950')}>
        EcoSort<span className="text-emerald-500"> AI</span>
      </span>
    </Link>
  )
}
