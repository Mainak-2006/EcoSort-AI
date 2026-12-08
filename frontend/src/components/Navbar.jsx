import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, ScanLine, X } from 'lucide-react'
import Logo from './Logo'
import { cn } from '../lib/cn'

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/#how-it-works', label: 'How It Works' },
  { to: '/about', label: 'About' },
  { to: '/classify', label: 'Dashboard' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.hash])

  return (
    <header className="sticky top-0 z-40 border-b border-forest-900/[0.06] bg-cream/85 backdrop-blur-xl">
      <div className="container-page flex h-[68px] items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((link) => (
            <NavLink
              key={link.label}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                cn(
                  'rounded-full px-4 py-2 text-sm font-semibold transition-colors',
                  isActive ? 'bg-forest-900/[0.06] text-forest-950' : 'text-forest-900/60 hover:text-forest-950',
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/classify" className="btn-primary hidden h-11 px-4 sm:inline-flex">
            <ScanLine className="h-4 w-4" />
            Classify Waste
          </Link>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="grid h-11 w-11 place-items-center rounded-full border border-forest-900/10 bg-white/70 text-forest-900 transition hover:bg-white md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-nav" className="border-t border-forest-900/[0.06] bg-cream/95 md:hidden">
          <nav aria-label="Mobile" className="container-page flex flex-col gap-1 py-4">
            {LINKS.map((link) => (
              <NavLink
                key={link.label}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-2xl px-4 py-3 text-base font-semibold transition-colors',
                    isActive ? 'bg-white text-forest-950 shadow-soft' : 'text-forest-900/70 hover:bg-white/60',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link to="/classify" className="btn-primary mt-2">
              <ScanLine className="h-4 w-4" />
              Classify Waste
            </Link>
          </nav>
        </div>
      )}
    </header>
  )
}
