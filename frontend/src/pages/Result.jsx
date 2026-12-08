import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  History as HistoryIcon,
  Leaf,
  Lightbulb,
  Sparkles,
  Trash2,
  Wind,
  X,
} from 'lucide-react'
import ConfidenceRing from '../components/ConfidenceRing'
import PredictionBars from '../components/PredictionBars'
import CategoryPill from '../components/CategoryPill'
import DemoNotice from '../components/DemoNotice'
import ModelBadge from '../components/ModelBadge'
import { getHistoryItem, assetUrl } from '../services/api'
import { categoryStyle, CATEGORIES } from '../lib/categories'
import { formatDateTime, modelVersionLabel, percent } from '../lib/format'
import { cn } from '../lib/cn'

function ResultSkeleton() {
  return (
    <div className="py-10" aria-busy="true" aria-label="Loading classification">
      <div className="skeleton h-4 w-32" />
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="skeleton aspect-[4/3] rounded-3xl" />
        <div className="space-y-4">
          <div className="skeleton h-10 w-2/3" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-40 w-full rounded-3xl" />
        </div>
      </div>
    </div>
  )
}

function DisposalPlan({ disposal, style }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest-900/[0.06] bg-forest-50/60 px-6 py-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-forest-950">
          <Sparkles className="h-4 w-4 text-emerald-600" />
          Disposal plan
        </h2>
        <span className={cn('chip', style.chip)}>
          <style.icon className="h-3.5 w-3.5" />
          {disposal.bin_label}
        </span>
      </div>
      <ol className="divide-y divide-forest-900/[0.05]">
        {disposal.steps.map((step, index) => (
          <li key={step} className="flex gap-4 px-6 py-4">
            <span
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold',
                style.bg,
                style.text,
              )}
            >
              {index + 1}
            </span>
            <p className="pt-0.5 text-sm leading-relaxed text-forest-900/75">{step}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default function Result() {
  const { id } = useParams()
  const location = useLocation()
  const cached = location.state?.result

  const [result, setResult] = useState(cached?.id === id ? cached : null)
  const [loading, setLoading] = useState(!(cached?.id === id))
  const [error, setError] = useState('')
  const [status, setStatus] = useState(0)

  useEffect(() => {
    if (cached?.id === id) {
      setResult(cached)
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    getHistoryItem(id)
      .then((data) => {
        if (active) setResult(data)
      })
      .catch((err) => {
        if (!active) return
        setError(err.message || 'That classification could not be loaded.')
        setStatus(err.status || 0)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id, cached])

  if (loading) return <ResultSkeleton />

  if (error || !result) {
    return (
      <div className="py-16">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertCircle className="h-6 w-6" />
          </span>
          <h1 className="mt-5 text-xl font-extrabold text-forest-950">Classification not available</h1>
          <p className="mt-2 text-sm leading-relaxed text-forest-900/55">
            {status === 404
              ? 'This record is no longer in your history — it may have been cleared.'
              : error || 'Something went wrong loading this result.'}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Link to="/classify" className="btn-primary">
              <ArrowLeft className="h-4 w-4" />
              Classify a photo
            </Link>
            <Link to="/history" className="btn-ghost">
              <HistoryIcon className="h-4 w-4" />
              View history
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const style = categoryStyle(result.category)
  const Icon = style.icon
  const disposal = result.disposal

  return (
    <div className="pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/classify"
          className="inline-flex items-center gap-1.5 rounded-full text-sm font-semibold text-forest-900/55 transition hover:text-forest-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Classify another
        </Link>
        <div className="flex items-center gap-2">
          <ModelBadge model={result.model} />
          <span className="chip bg-forest-900/[0.05] text-forest-900/50">
            <Clock className="h-3.5 w-3.5" />
            {formatDateTime(result.created_at)}
          </span>
        </div>
      </div>

      <div className="mt-5">
        <DemoNotice model={result.model} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.02fr_1fr] lg:items-start">
        <div className="card overflow-hidden">
          <div className="relative aspect-[4/3] bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.10),transparent_70%)] bg-forest-950">
            <img
              src={assetUrl(result.image_url)}
              alt={`Uploaded waste classified as ${result.category}`}
              className="h-full w-full object-contain"
            />
            <div className="absolute left-3 top-3">
              <CategoryPill category={result.category} onDark />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs text-forest-900/45">
            <span className="min-w-0 truncate font-medium">{result.original_filename || 'Uploaded image'}</span>
            <span className="flex items-center gap-1.5 tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              {result.latency_ms} ms inference
            </span>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className={cn('h-1.5 bg-gradient-to-r', style.gradient)} />
          <div className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-forest-900/35">Classification result</p>

            <div className="mt-3 flex items-start gap-4">
              <span className={cn('grid h-14 w-14 shrink-0 place-items-center rounded-2xl', style.bg, style.text)}>
                <Icon className="h-7 w-7" strokeWidth={2} />
              </span>
              <div className="min-w-0">
                <h1 className="text-3xl font-extrabold leading-tight text-forest-950 sm:text-4xl">
                  {result.category}
                </h1>
                <p className="mt-1 text-sm leading-snug text-forest-900/55">{disposal.tagline}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-col items-center gap-5 rounded-2xl border border-forest-900/[0.06] bg-forest-50/40 p-5 sm:flex-row">
              <ConfidenceRing value={result.confidence} color={style.hex} />
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <span
                  className={cn(
                    'chip',
                    result.low_confidence ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800',
                  )}
                >
                  {result.confidence_label}
                </span>
                <p className="mt-2 text-[13px] leading-relaxed text-forest-900/60">{result.advisory}</p>
              </div>
            </div>

            <div className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-forest-950">Top predictions</h2>
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-forest-900/30">
                  softmax
                </span>
              </div>
              <div className="mt-3">
                <PredictionBars predictions={result.predictions} />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-forest-900/[0.06] px-6 py-3 text-[11px] text-forest-900/35">
            <span className="truncate">
              {result.demo_mode ? 'Demo heuristic' : `Model ${modelVersionLabel(result.model.version)}`}
            </span>
            <span className="shrink-0 tabular-nums">{percent(result.confidence)} top-1</span>
          </div>
        </div>
      </div>

      {result.low_confidence && !result.demo_mode ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-bold">Low confidence.</span> The model is unsure about this one. Check the item
            yourself, or retake the photo with better light and a single object in frame.
          </p>
        </div>
      ) : null}

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_1fr] lg:items-start">
        <DisposalPlan disposal={disposal} style={style} />

        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-forest-950">
            <Wind className="h-4 w-4 text-emerald-600" />
            Environmental impact
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-forest-900/65">{disposal.impact}</p>
          <div className="mt-5 rounded-xl bg-forest-900/[0.04] px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-forest-900/35">Category</p>
            <p className="mt-1 text-[13px] font-semibold text-forest-900/70">{disposal.examples.join(' · ')}</p>
          </div>
        </section>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-forest-950">
            <Lightbulb className="h-4 w-4 text-emerald-600" />
            Practical tips
          </h2>
          <ul className="mt-4 space-y-3">
            {disposal.tips.map((tip) => (
              <li key={tip} className="flex gap-2.5 text-sm leading-relaxed text-forest-900/65">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" strokeWidth={2.6} />
                {tip}
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-forest-950">
            <Trash2 className="h-4 w-4 text-red-500" />
            Avoid this
          </h2>
          <ul className="mt-4 space-y-3">
            {disposal.avoid.map((item) => (
              <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-forest-900/65">
                <X className="mt-0.5 h-4 w-4 shrink-0 text-red-500" strokeWidth={2.6} />
                {item}
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-[12px] leading-relaxed text-amber-900/80">
            <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {disposal.confidence_note}
          </p>
        </section>
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Link to="/classify" className="btn-primary h-12 px-6">
          <Sparkles className="h-4 w-4" />
          Classify another item
        </Link>
        <Link to="/history" className="btn-ghost h-12 px-6">
          <HistoryIcon className="h-4 w-4" />
          View history
        </Link>
        <div className="sm:ml-auto">
          <span className="text-[11px] text-forest-900/35">
            Guidance only. Follow your local waste authority&apos;s rules.
          </span>
        </div>
      </div>

      <p className="mt-8 text-center text-[11px] text-forest-900/25">
        Categories: {CATEGORIES.join(' · ')}
      </p>
      <div className="sr-only">
        <Link to="/classify">
          Next <ArrowRight />
        </Link>
      </div>
    </div>
  )
}
