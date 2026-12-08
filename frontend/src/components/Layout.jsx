import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import AppShell from './AppShell'

const APP_ROUTES = ['/classify', '/history', '/result', '/settings']

export default function Layout() {
  const { pathname } = useLocation()
  const isApp = APP_ROUTES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))

  if (isApp) {
    return (
      <AppShell>
        <Outlet />
      </AppShell>
    )
  }

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.12),transparent_62%)]"
      />
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
