import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Cpu,
  ImageIcon,
  Info,
  Leaf,
  Loader2,
  Recycle,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import Dropzone from '../components/Dropzone'
import DemoNotice from '../components/DemoNotice'
import ModelBadge from '../components/ModelBadge'
import { assetUrl, classifyImage, getMeta, getSamples, getStats } from '../services/api'
import { validateImageFile } from '../lib/validate'
import { CATEGORIES, CATEGORY_META } from '../lib/categories'
import { cn } from '../lib/cn'

const LOADING_STEPS = [
  'Uploading the image',
  'Validating and resizing to 224×224',
  'Running the classifier',
  'Preparing disposal guidance',
]

const TIPS = [
  { icon: Camera, title: 'One item per photo', text: 'The model classifies the dominant object.' },
  { icon: Sparkles, title: 'Good, even light', text: 'Avoid harsh shadows and backlight.' },
  { icon: ImageIcon, title: 'Plain background', text: 'A tabletop beats a cluttered counter.' },
]

const STAT_STYLES = {
  total: { icon: ScanLine, wrap: 'bg-forest-900 text-white', label: 'text-white/55', value: 'text-white' },
  Biodegradable: { icon: Leaf, wrap: 'bg-lime-50 text-lime-700', label: 'text-forest-900/45', value: 'text-forest-950' },
  Recyclable: { icon: Recycle, wrap: 'bg-sky-50 text-sky-700', label: 'text-forest-900/45', value: 'text-forest-950' },
  'Non-Recyclable': { icon: Trash2, wrap: 'bg-slate-100 text-slate-600', label: 'text-forest-900/45', value: 'text-forest-950' },
}

const STAT_COPY = {
  Biodegradable: 'Compostable organics',
  Recyclable: 'Plastics, glass & metal',
  'Non-Recyclable': 'Residual & multi-layer',
}

function StatsRow({ stats, loading }) {
  const cards = [
    { key: 'total', label: 'Total Scans', value: stats?.total ?? 0, sub: 'All classified items' },
    ...CATEGORIES.map((name) => ({
      key: name,
      label: `${name} Waste`,
      value: stats?.categories?.[name] ?? 0,
      sub: STAT_COPY[name],
    })),
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const style = STAT_STYLES[card.key]
        const Icon = style.icon
        return (
          <div
            key={card.key}
            className={cn(
              'rounded-2xl border p-4',
              card.key === 'total' ? 'border-forest-950 bg-forest-950' : 'border-forest-900/[0.07] bg-white',
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className={cn('text-[11px] font-bold uppercase tracking-[0.1em]', style.label)}>{card.label}</p>
                <p className={cn('mt-2 text-3xl font-extrabold tabular-nums leading-none', style.value)}>
                  {loading ? '—' : card.value.toLocaleString()}
                </p>
              </div>
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', style.wrap)}>
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p
              className={cn(
                'mt-3 text-[11px] font-medium',
                card.key === 'total' ? 'text-white/40' : 'text-forest-900/40',
              )}
            >
              {card.sub}
            </p>
          </div>
        )
      })}
    </div>
  )
}

function Samples({ samples, onPick, disabled }) {
  if (!samples.length) return null
  return (
    <div className="mt-5 rounded-2xl border border-forest-900/[0.07] bg-forest-50/50 p-3">
      <p className="px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-forest-900/40">
        Try a sample waste image
      </p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {samples.map((sample) => (
          <button
            key={sample.id}
            type="button"
            onClick={() => onPick(sample)}
            disabled={disabled}
            className="group overflow-hidden rounded-xl border border-forest-900/[0.07] bg-white text-left transition hover:-translate-y-0.5 hover:shadow-soft disabled:opacity-50"
          >
            <span className="block aspect-[4/3] overflow-hidden bg-forest-900/5">
              <img
                src={assetUrl(sample.image_url)}
                alt={sample.label}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </span>
            <span className="block truncate px-2.5 py-2 text-[11px] font-bold text-forest-950">{sample.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Classify() {
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [error, setError] = useState('')
  const [apiError, setApiError] = useState('')
  const [loading, setLoading] = useState(false)
  const [step, setStep] = useState(0)
  const [meta, setMeta] = useState(null)
  const [stats, setStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [samples, setSamples] = useState([])

  const maxMb = meta?.limits?.max_upload_mb ?? 8

  useEffect(() => {
    let active = true
    getMeta()
      .then((data) => active && setMeta(data))
      .catch(() => {})
    getStats()
      .then((data) => active && setStats(data))
      .catch(() => {})
      .finally(() => active && setStatsLoading(false))
    getSamples()
      .then((data) => active && setSamples(data.items || []))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    if (!loading) return undefined
    const timer = setInterval(() => {
      setStep((current) => Math.min(current + 1, LOADING_STEPS.length - 1))
    }, 1100)
    return () => clearInterval(timer)
  }, [loading])

  const handleFile = (next) => {
    const message = validateImageFile(next, maxMb)
    if (message) {
      setError(message)
      return
    }
    setError('')
    setApiError('')
    setFile(next)
  }

  const handleSample = async (sample) => {
    if (loading) return
    setError('')
    setApiError('')
    try {
      const response = await fetch(assetUrl(sample.image_url))
      if (!response.ok) throw new Error('Sample unavailable')
      const blob = await response.blob()
      handleFile(new File([blob], `${sample.id}.jpg`, { type: blob.type || 'image/jpeg' }))
    } catch {
      setError('That sample could not be loaded. Upload your own photo instead.')
    }
  }

  const handleClear = () => {
    setFile(null)
    setError('')
    setApiError('')
  }

  const handleClassify = async () => {
    const message = validateImageFile(file, maxMb)
    if (message) {
      setError(message)
      return
    }

    setLoading(true)
    setStep(0)
    setApiError('')
    setError('')

    try {
      const persist = localStorage.getItem('ecosort:persist') !== 'false'
      const result = await classifyImage(file, { persist })
      navigate(`/result/${result.id}`, { state: { result } })
    } catch (err) {
      setApiError(err.message || 'Classification failed. Please try again.')
      setLoading(false)
    }
  }

  return (
    <div className="animate-fade-up">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">
            <Leaf className="h-3.5 w-3.5" />
            Waste Less. Sort Smarter.
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-forest-950 sm:text-4xl">
            Welcome to EcoSort AI
          </h1>
          <p className="mt-1.5 text-sm text-forest-900/50">Let&apos;s make waste management smarter.</p>
        </div>
        <div className="flex items-center gap-2">
          <ModelBadge model={meta?.model} />
          <span className="hidden items-center gap-1.5 rounded-full bg-forest-900/[0.05] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-forest-900/45 sm:flex">
            <ShieldCheck className="h-3.5 w-3.5" />
            Local only
          </span>
        </div>
      </header>

      <div className="mt-6">
        <StatsRow stats={stats} loading={statsLoading} />
      </div>

      <div className="mt-4">
        <DemoNotice model={meta?.model} />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.55fr_1fr] xl:items-start">
        <section id="upload" className="card scroll-mt-24 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-forest-950">Identify Your Waste</h2>
              <p className="mt-0.5 text-sm text-forest-900/50">Upload or pick a sample to inspect results.</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              AI Analysis Ready
            </span>
          </div>

          <div className="mt-5">
            <Dropzone
              file={file}
              previewUrl={previewUrl}
              onFile={handleFile}
              onClear={handleClear}
              error={error}
              disabled={loading}
              maxMb={maxMb}
            />
          </div>

          {apiError ? (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">
                <p>{apiError}</p>
                <button type="button" onClick={handleClassify} className="mt-1 font-bold underline underline-offset-2">
                  Try again
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleClassify}
              disabled={!file || loading}
              className="btn-primary h-12 flex-1 text-[15px]"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
              {loading ? 'Classifying…' : 'Analyze Waste'}
            </button>
            <button type="button" onClick={handleClear} disabled={!file || loading} className="btn-ghost h-12 px-5">
              Clear
            </button>
          </div>

          {loading ? (
            <div className="mt-5 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-4">
              <ul className="space-y-2.5" aria-live="polite">
                {LOADING_STEPS.map((label, index) => (
                  <li key={label} className="flex items-center gap-2.5 text-sm">
                    {index < step ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : index === step ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-600" />
                    ) : (
                      <span className="h-4 w-4 shrink-0 rounded-full border border-forest-900/15" />
                    )}
                    <span className={cn(index <= step ? 'font-semibold text-emerald-900' : 'text-forest-900/40')}>
                      {label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <Samples samples={samples} onPick={handleSample} disabled={loading} />

          <p className="mt-4 flex items-start gap-2 text-[12px] leading-relaxed text-forest-900/40">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Supported formats: JPG, PNG, WEBP — up to {maxMb} MB. Images are processed securely via FastAPI.
          </p>
        </section>

        <aside className="space-y-4">
          <div className="card p-5">
            <h2 className="text-sm font-bold text-forest-950">Waste Categories</h2>
            <div className="mt-3 space-y-2.5">
              {CATEGORIES.map((name) => {
                const style = CATEGORY_META[name]
                const Icon = style.icon
                return (
                  <div key={name} className="flex items-center gap-3 rounded-xl border border-forest-900/[0.06] p-3">
                    <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg', style.bg, style.text)}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-bold text-forest-950">{name}</p>
                      <p className="truncate text-[11px] text-forest-900/45">{style.examples[0]}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-forest-900/[0.06] bg-forest-50/60 px-5 py-3.5">
              <span className="flex items-center gap-2 text-sm font-bold text-forest-950">
                <Cpu className="h-4 w-4 text-forest-700" />
                Engine
              </span>
              <ModelBadge model={meta?.model} />
            </div>
            <div className="space-y-2.5 p-5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-forest-900/50">Architecture</span>
                <span className="font-semibold text-forest-950">MobileNetV2</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-forest-900/50">Input size</span>
                <span className="font-semibold tabular-nums text-forest-950">224 × 224</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-forest-900/50">Categories</span>
                <span className="font-semibold text-forest-950">3</span>
              </div>
              {!meta?.model?.demo && meta?.model?.metrics?.accuracy ? (
                <div className="flex items-center justify-between border-t border-forest-900/[0.06] pt-2.5">
                  <span className="text-forest-900/50">Held-out accuracy</span>
                  <span className="font-bold text-emerald-700">
                    {(meta.model.metrics.accuracy * 100).toFixed(1)}%
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <div className="card p-5">
            <h2 className="text-sm font-bold text-forest-950">Photo tips</h2>
            <ul className="mt-3 space-y-3">
              {TIPS.map((tip) => (
                <li key={tip.title} className="flex gap-2.5">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-forest-900/[0.05] text-forest-700">
                    <tip.icon className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[12px] font-bold text-forest-950">{tip.title}</p>
                    <p className="text-[11px] leading-snug text-forest-900/45">{tip.text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <Link
              to="/#how-it-works"
              className="mt-4 inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-700 hover:text-emerald-800"
            >
              How classification works
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </aside>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-forest-900/[0.06] bg-white/60 px-5 py-4">
        <p className="flex items-center gap-2 text-[13px] text-forest-900/55">
          <Check className="h-4 w-4 text-emerald-600" />
          Every result comes with a disposal plan and confidence breakdown.
        </p>
        <Link to="/history" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-forest-800 hover:text-forest-950">
          View History
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  )
}
