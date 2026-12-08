import { useEffect, useState } from 'react'
import { CATEGORIES } from '../lib/categories'
import { modelVersionLabel } from '../lib/format'
import ConfirmDialog from '../components/ConfirmDialog'
import { clearHistory, getHealth, getMeta, getStats } from '../services/api'
import { cn } from '../lib/cn'

const API_BASE = (import.meta.env.VITE_API_URL || window.location.origin).replace(/\/$/, '')

function Toggle({ checked, onChange, label, description }) {
  return (
    <div className="flex items-start justify-between gap-4 py-4">
      <div>
        <p className="text-[13px] font-bold text-forest-950">{label}</p>
        <p className="mt-0.5 max-w-md text-[12px] leading-relaxed text-forest-900/50">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors',
          checked ? 'bg-emerald-600' : 'bg-forest-900/15',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
            checked ? 'left-[22px]' : 'left-0.5',
          )}
        />
      </button>
    </div>
  )
}

export default function Settings() {
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [health, setHealth] = useState(null)
  const [healthError, setHealthError] = useState(false)
  const [persist, setPersist] = useState(() => localStorage.getItem('ecosort:persist') !== 'false')
  const [defaultFilter, setDefaultFilter] = useState(() => localStorage.getItem('ecosort:historyFilter') || '')
  const [saved, setSaved] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState('')

  useEffect(() => {
    let active = true
    getMeta()
      .then((data) => active && setMeta(data))
      .catch(() => {})
    getStats()
      .then((data) => active && setStats(data))
      .catch(() => {})
    getHealth()
      .then((data) => active && setHealth(data))
      .catch(() => active && setHealthError(true))
    return () => {
      active = false
    }
  }, [])

  const flash = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 1800)
  }

  const updatePersist = (value) => {
    setPersist(value)
    localStorage.setItem('ecosort:persist', String(value))
    flash()
  }

  const updateFilter = (value) => {
    setDefaultFilter(value)
    localStorage.setItem('ecosort:historyFilter', value)
    flash()
  }

  const clearAll = async () => {
    setClearing(true)
    setClearError('')
    try {
      await clearHistory()
      setStats({ total: 0, categories: Object.fromEntries(CATEGORIES.map((name) => [name, 0])) })
      setConfirmClear(false)
      flash()
    } catch (err) {
      setClearError(err.message || 'Could not clear history.')
    } finally {
      setClearing(false)
    }
  }

  const model = meta?.model
  const storage = meta?.storage

  return (
    <div className="animate-fade-up">
      <header>
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">
          Settings
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-forest-950 sm:text-4xl">Settings</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-forest-900/50">
          Configure your FastAPI inference endpoint, disposal preferences, and local SQLite storage.
        </p>
      </header>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.4fr_1fr] xl:items-start">
        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-forest-950">Inference endpoint</h2>
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em]',
                  healthError ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800',
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', healthError ? 'bg-red-500' : 'bg-emerald-500')} />
                {healthError ? 'Unreachable' : 'Connected'}
              </span>
            </div>

            <dl className="mt-4 divide-y divide-forest-900/[0.05] text-[13px]">
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-forest-900/50">API base</dt>
                <dd className="truncate font-mono text-[12px] font-semibold text-forest-950">{API_BASE}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-forest-900/50">Classify</dt>
                <dd className="font-mono text-[12px] text-forest-900/70">POST /api/classify</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-forest-900/50">Model mode</dt>
                <dd className="font-semibold text-forest-950">
                  {model?.demo ? 'Demo heuristic' : 'Trained MobileNetV2'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-forest-900/50">Model version</dt>
                <dd className="font-mono text-[12px] text-forest-900/70">{modelVersionLabel(model?.version)}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-forest-900/50">Upload limit</dt>
                <dd className="font-semibold text-forest-950">{meta?.limits?.max_upload_mb ?? 8} MB</dd>
              </div>
            </dl>

            <p className="mt-3 text-[11px] leading-relaxed text-forest-900/40">
              The endpoint is read-only here. Point the frontend at another API by setting{' '}
              <code className="font-mono">VITE_API_URL</code> at build time.
            </p>
          </section>

          <section className="card p-5 sm:p-6">
            <h2 className="text-base font-bold text-forest-950">Preferences</h2>
            <p className="mt-0.5 text-[12px] text-forest-900/45">Stored in this browser only.</p>
            <div className="mt-1 divide-y divide-forest-900/[0.05]">
              <Toggle
                checked={persist}
                onChange={updatePersist}
                label="Save scans to history"
                description="When off, a classification is shown once and nothing is written to SQLite or the uploads folder."
              />
              <div className="py-4">
                <p className="text-[13px] font-bold text-forest-950">Default history filter</p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-forest-900/50">
                  The category pre-selected when you open Classification History.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[{ label: 'All', value: '' }, ...CATEGORIES.map((name) => ({ label: name, value: name }))].map(
                    (option) => (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => updateFilter(option.value)}
                        className={cn(
                          'rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors',
                          defaultFilter === option.value
                            ? 'bg-forest-900 text-white'
                            : 'bg-forest-900/[0.05] text-forest-900/60 hover:bg-forest-900/10',
                        )}
                      >
                        {option.label}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>
            <p
              className={cn(
                'mt-2 text-[11px] font-bold text-emerald-700 transition-opacity',
                saved ? 'opacity-100' : 'opacity-0',
              )}
              aria-live="polite"
            >
              Saved.
            </p>
          </section>
        </div>

        <div className="space-y-5">
          <section className="card p-5">
            <h2 className="flex items-center justify-between gap-2 text-base font-bold text-forest-950">
              Local storage
              <span className="text-[11px] font-bold text-emerald-700">{stats?.total ?? 0} scans</span>
            </h2>
            <dl className="mt-3 space-y-2.5 text-[12px]">
              <div>
                <dt className="text-forest-900/40">SQLite database</dt>
                <dd className="mt-0.5 break-all font-mono text-[11px] text-forest-900/70">
                  {storage?.database || 'backend/database/ecosort.db'}
                </dd>
              </div>
              <div>
                <dt className="text-forest-900/40">Uploads folder</dt>
                <dd className="mt-0.5 break-all font-mono text-[11px] text-forest-900/70">
                  {storage?.uploads || 'backend/uploads'}
                </dd>
              </div>
            </dl>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {CATEGORIES.map((name) => (
                <div key={name} className="rounded-xl border border-forest-900/[0.06] px-2 py-2 text-center">
                  <p className="text-lg font-extrabold tabular-nums text-forest-950">
                    {stats?.categories?.[name] ?? 0}
                  </p>
                  <p className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-forest-900/35">
                    {name}
                  </p>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={!stats?.total}
              className="btn mt-4 h-10 w-full border border-red-200 bg-red-50 text-xs text-red-700 hover:bg-red-100 disabled:border-forest-900/10 disabled:bg-forest-900/[0.04] disabled:text-forest-900/30"
            >
              Clear classification history
            </button>
            {clearError ? (
              <p role="alert" className="mt-2 text-[11px] font-semibold text-red-600">
                {clearError}
              </p>
            ) : null}
            <p className="mt-2 text-[10px] leading-relaxed text-forest-900/35">
              Deletes rows from SQLite and removes their images from the uploads folder.
            </p>
          </section>

          <section className="card p-5">
            <h2 className="text-base font-bold text-forest-950">About this build</h2>
            <dl className="mt-3 space-y-2.5 text-[12px]">
              <div className="flex items-center justify-between">
                <dt className="text-forest-900/45">App version</dt>
                <dd className="font-semibold text-forest-950">{meta?.service?.version || health?.version || '—'}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-forest-900/45">Architecture</dt>
                <dd className="font-semibold text-forest-950">MobileNetV2 + Dense(128) + Dense(3)</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-forest-900/45">Held-out accuracy</dt>
                <dd className="font-semibold text-forest-950">
                  {model?.metrics?.accuracy != null
                    ? `${(model.metrics.accuracy * 100).toFixed(1)}%`
                    : 'Not trained'}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-[10px] leading-relaxed text-forest-900/35">
              EcoSort AI is an educational prototype. Disposal guidance is generic; follow your local council rules.
            </p>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Clear all history?"
        description={`This permanently deletes ${stats?.total ?? 0} saved classification${
          stats?.total === 1 ? '' : 's'
        } and their images. This cannot be undone.`}
        confirmLabel="Clear everything"
        loading={clearing}
        onCancel={() => !clearing && setConfirmClear(false)}
        onConfirm={clearAll}
      />
    </div>
  )
}
