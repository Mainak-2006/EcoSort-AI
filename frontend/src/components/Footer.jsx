import { Link } from 'react-router-dom'
import { Github, Leaf, ShieldCheck } from 'lucide-react'
import Logo from './Logo'

const LINKS = [
  { to: '/classify', label: 'Dashboard' },
  { to: '/history', label: 'Classification history' },
  { to: '/settings', label: 'Settings' },
  { to: '/about', label: 'About EcoSort AI' },
  { to: '/#how-it-works', label: 'How it works' },
]

export default function Footer() {
  return (
    <footer className="mt-24 bg-forest-950 text-forest-100">
      <div className="container-page py-14">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <Logo dark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-forest-100/60">
              Photo-based waste sorting that gives you the next step, not just a label. Built with MobileNetV2,
              FastAPI, and a local SQLite history.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-forest-100/70">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Runs locally · no paid APIs
            </div>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-forest-100/40">Product</h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {LINKS.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="text-forest-100/70 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-forest-100/40">Notes</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-forest-100/70">
              <li className="flex items-center gap-2">
                <Leaf className="h-4 w-4 text-emerald-400" />
                Guidance only — follow local rules
              </li>
              <li>A model accuracy report ships with the repo</li>
              <li>Images stay on your machine</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-forest-100/40 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} EcoSort AI. Educational project.</p>
          <p className="flex items-center gap-2">
            <Github className="h-3.5 w-3.5" />
            Trained on RealWaste (CC-BY-4.0) · Report in ml/reports/MODEL_REPORT.md
          </p>
        </div>
      </div>
    </footer>
  )
}
