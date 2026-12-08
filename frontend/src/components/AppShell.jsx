import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Cpu,
  History as HistoryIcon,
  Info,
  LayoutDashboard,
  Menu,
  ScanLine,
  Settings,
  X,
} from 'lucide-react'
import Logo from './Logo'
import { getMeta } from '../services/api'
import { cn } from '../lib/cn'

const NAV = [
  {
    to: '/classify',
    label: 'Dashboard',
    icon: LayoutDashboard,
    match: (pathname, hash) => pathname === '/classify' && hash !== '#upload',
  },
  {
    to: '/classify#upload',
    label: 'Classify Waste',
    icon: ScanLine,
    match: (pathname, hash) => pathname === '/classify' && hash === '#upload',
  },
  {
    to: '/history',
    label: 'Classification History',
    icon: HistoryIcon,
    match: (pathname) => pathname === '/history' || pathname.startsWith('/result'),
  },
  {
    to: '/about',
    label: 'About EcoSort AI',
    icon: Info,
    match: (pathname) => pathname === '/about',
  },
  {
    to: '/settings',
    label: 'Settings',
    icon: Settings,
    match: (pathname) => pathname === '/settings',
  },
]

function ModelStatus() {
  const [meta, setMeta] = useState(null)

  useEffect(() => {
    let active = true
    getMeta()
      .then((data) => active && setMeta(data))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const demo = meta?.model?.demo

  return (
    <div className="rounded-2xl border border-forest-900/[0.07] bg-forest-50/70 p-3.5">
      <div className="flex items-center gap-2">
        <span className="relative flex h-2 w-2">
          <span
            className={cn(
              'absolute inline-flex h-full w-full animate-ping rounded-full opacity-60',
              demo ? 'bg-amber-400' : 'bg-emerald-500',
            )}
          />
          <span
            className={cn('relative inline-flex h-2 w-2 rounded-full', demo ? 'bg-amber-500' : 'bg-emerald-600')}
          />
        </span>
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-forest-900/45">
          {demo ? 'Demo mode' : 'MobileNetV2 engine'}
        </p>
      </div>
      <p className="mt-2 text-[13px] font-bold leading-snug text-forest-950">
        {demo ? 'Heuristic fallback active' : '3-class classifier ready'}
      </p>
      <p className="mt-0.5 text-[11px] leading-snug text-forest-900/45">
        {demo
          ? 'Train the model to enable real inference.'
          : meta?.model?.metrics?.accuracy
            ? `${(meta.model.metrics.accuracy * 100).toFixed(1)}% held-out accuracy`
            : 'Model loaded from ml/saved_model.'}
      </p>
    </div>
  )
}

function SidebarContent({ onNavigate }) {
  const { pathname, hash } = useLocation()

  return (
    <div className="flex h-full flex-col gap-6 p-5">
      <Logo />

      <nav aria-label="Dashboard" className="flex flex-1 flex-col gap-1">
        {NAV.map((item) => {
          const isActive = item.match(pathname, hash)
          return (
            <Link
              key={item.label}
              to={item.to}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-forest-900 text-white shadow-[0_10px_22px_-14px_rgba(15,61,46,0.9)]'
                  : 'text-forest-900/60 hover:bg-forest-900/[0.05] hover:text-forest-950',
              )}
            >
              <item.icon className="h-[18px] w-[18px]" />
              {item.label}
            </Link>
          )
        })}
      </nav>

      <div className="space-y-3">
        <ModelStatus />
        <p className="px-1 text-[10px] font-semibold leading-snug text-forest-900/30">
          Local-first: images and history stay in SQLite on this machine.
        </p>
      </div>
    </div>
  )
}

export default function AppShell({ children }) {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    setOpen(false)
  }, [location.pathname, location.hash])

  return (
    <div className="min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[264px] border-r border-forest-900/[0.07] bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile bar */}
      <div className="sticky top-0 z-40 border-b border-forest-900/[0.07] bg-white/90 backdrop-blur-xl lg:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <Link to="/classify#upload" className="btn-primary h-10 px-3.5 text-xs">
              <ScanLine className="h-4 w-4" />
              Scan
            </Link>
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="grid h-10 w-10 place-items-center rounded-full border border-forest-900/10 text-forest-900"
              aria-expanded={open}
              aria-controls="app-mobile-nav"
              aria-label={open ? 'Close menu' : 'Open menu'}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {open && (
          <div id="app-mobile-nav" className="border-t border-forest-900/[0.07] bg-white">
            <SidebarContent onNavigate={() => setOpen(false)} />
          </div>
        )}
      </div>

      <div className="lg:pl-[264px]">
        <main className="mx-auto w-full max-w-[1180px] px-4 pb-16 pt-6 sm:px-6 lg:px-10 lg:pt-10">{children}</main>
      </div>
    </div>
  )
}
