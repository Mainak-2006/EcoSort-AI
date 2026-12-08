import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Camera,
  Check,
  Cpu,
  Droplets,
  Leaf,
  Recycle,
  ScanLine,
  Sparkles,
  Trash2,
  UploadCloud,
  Wind,
} from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import ModelBadge from '../components/ModelBadge'
import { getMeta } from '../services/api'
import { CATEGORIES, CATEGORY_META } from '../lib/categories'

const STEPS = [
  {
    icon: Camera,
    title: 'Capture the item',
    text: 'Drop a photo or use your phone camera. One item, good light, plain background.',
  },
  {
    icon: Cpu,
    title: 'AI vision classification',
    text: 'The image is resized to 224×224 and scored against the three waste categories.',
  },
  {
    icon: Leaf,
    title: 'Dispose responsibly',
    text: 'You get a disposal method, environmental impact, and practical sorting tips.',
  },
]

const ILLUSTRATIVE_STATS = [
  {
    value: '2.01Bt',
    unit: '',
    label: 'annual global municipal solid waste generated worldwide',
    source: 'World Bank, What a Waste 2.0',
  },
  {
    value: '44%',
    unit: '',
    label: 'share of global municipal waste composed of food and green organics',
    source: 'World Bank, What a Waste 2.0',
  },
  {
    value: '32.1%',
    unit: '',
    label: 'U.S. municipal solid waste recycling and composting rate',
    source: 'U.S. EPA',
  },
]

function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[430px]">
      <div aria-hidden="true" className="absolute -inset-8 rounded-[3rem] bg-emerald-400/10 blur-3xl" />

      <div className="relative animate-fade-up rounded-[2rem] border border-white/10 bg-white/[0.06] p-3.5 shadow-lift backdrop-blur-md sm:p-4">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-gradient-to-br from-forest-800 via-forest-900 to-forest-950">
          <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-[0.18]" />
          <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,rgba(16,185,129,0.28),transparent_62%)]" />

          <div aria-hidden="true" className="absolute left-5 top-5 h-7 w-7 rounded-tl-lg border-l-2 border-t-2 border-emerald-300/70" />
          <div aria-hidden="true" className="absolute right-5 top-5 h-7 w-7 rounded-tr-lg border-r-2 border-t-2 border-emerald-300/70" />
          <div aria-hidden="true" className="absolute bottom-5 left-5 h-7 w-7 rounded-bl-lg border-b-2 border-l-2 border-emerald-300/70" />
          <div aria-hidden="true" className="absolute bottom-5 right-5 h-7 w-7 rounded-br-lg border-b-2 border-r-2 border-emerald-300/70" />

          <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center">
            <span className="mx-auto grid h-24 w-24 place-items-center rounded-full border border-emerald-300/20 bg-emerald-400/10 text-emerald-200 shadow-[0_0_60px_-10px_rgba(16,185,129,0.6)]">
              <Recycle className="h-11 w-11" strokeWidth={1.6} />
            </span>
          </div>

          <div aria-hidden="true" className="scan-line absolute inset-x-6 h-px bg-gradient-to-r from-transparent via-emerald-300/80 to-transparent" />

          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-100/80 backdrop-blur">
            Example preview
          </span>
        </div>

        <div className="mt-3.5 rounded-2xl bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-sky-100 text-sky-700">
                <Recycle className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-forest-900/40">Detected</p>
                <p className="text-sm font-extrabold text-forest-950">Recyclable</p>
              </div>
            </div>
            <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-extrabold tabular-nums text-sky-800">
              94.2%
            </span>
          </div>

          <div className="mt-3.5 space-y-2">
            {[
              ['Recyclable', 94.2, 'bg-sky-500'],
              ['Non-Recyclable', 4.1, 'bg-slate-400'],
              ['Biodegradable', 1.7, 'bg-lime-500'],
            ].map(([label, value, color], index) => (
              <div key={label} className="flex items-center gap-2">
                <span className="w-[92px] shrink-0 text-[10px] font-semibold text-forest-900/50">{label}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-forest-900/[0.06]">
                  <span
                    className={`block h-full rounded-full ${color}`}
                    style={{ width: `${value}%`, opacity: index === 0 ? 1 : 0.45 }}
                  />
                </span>
                <span className="w-9 shrink-0 text-right text-[10px] tabular-nums text-forest-900/40">
                  {value}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute -left-4 top-16 hidden animate-float items-center gap-2 rounded-2xl border border-white/20 bg-white px-3 py-2 shadow-lift sm:flex">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-lime-100 text-lime-700">
          <Leaf className="h-3.5 w-3.5" />
        </span>
        <div>
          <p className="text-[11px] font-extrabold leading-none text-forest-950">Biodegradable</p>
          <p className="mt-0.5 text-[9px] font-semibold text-forest-900/45">Compost bin</p>
        </div>
      </div>

      <div className="absolute -right-3 bottom-24 hidden items-center gap-2 rounded-2xl border border-white/20 bg-white px-3 py-2 shadow-lift md:flex">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-100 text-emerald-700">
          <Check className="h-3.5 w-3.5" />
        </span>
        <p className="text-[11px] font-extrabold text-forest-950">Trained on 4,752 photos</p>
      </div>

      <p className="mt-4 text-center text-[11px] font-medium text-forest-100/40">
        Illustrative interface preview — real predictions appear after you upload.
      </p>
    </div>
  )
}

function ModelSection({ meta, error }) {
  const model = meta?.model
  const metrics = model?.metrics

  return (
    <section className="container-page mt-24">
      <div className="grid gap-8 lg:grid-cols-[1fr_1.05fr] lg:items-center">
        <SectionHeading
          eyebrow="Transparent by design"
          title={
            <>
              Real model.
              <br />
              <span className="serif-accent text-emerald-700">Real numbers.</span>
            </>
          }
          description="Most demos show a fake confidence score. EcoSort ships the evaluation that produced it — accuracy, precision, recall, F1, and a confusion matrix on a held-out test set."
        />

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-forest-900/[0.06] bg-forest-50/60 px-6 py-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-forest-700" />
              <span className="text-sm font-bold text-forest-950">Model card</span>
            </div>
            <ModelBadge model={model} />
          </div>

          {error ? (
            <div className="px-6 py-6 text-sm text-forest-900/60">
              API unreachable — start the backend to see live model status.
            </div>
          ) : model?.demo ? (
            <div className="px-6 py-6">
              <p className="text-sm font-bold text-amber-800">Not trained yet</p>
              <p className="mt-1 text-sm leading-relaxed text-forest-900/60">
                The API is running without a model file, so classifications are labelled demo mode. Train once with{' '}
                <code className="rounded bg-forest-900/[0.06] px-1.5 py-0.5 font-mono text-xs">python ml/train.py</code>{' '}
                and this card fills with real metrics.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 divide-x divide-forest-900/[0.06]">
              {[
                ['Accuracy', metrics?.accuracy],
                ['Macro F1', metrics?.macro_f1],
                ['Test images', metrics?.test_size],
              ].map(([label, value]) => (
                <div key={label} className="px-5 py-6 text-center">
                  <p className="text-2xl font-extrabold tabular-nums text-forest-950">
                    {label === 'Test images'
                      ? value ?? '—'
                      : value !== null && value !== undefined
                        ? `${(value * 100).toFixed(1)}%`
                        : '—'}
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.12em] text-forest-900/40">{label}</p>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-forest-900/[0.06] px-6 py-4 text-xs leading-relaxed text-forest-900/50">
            Trained on RealWaste (CC-BY-4.0) with MobileNetV2 transfer learning. Split by perceptual-hash groups so
            near-duplicate frames cannot leak between train and test. Full report:{' '}
            <code className="font-mono">ml/reports/MODEL_REPORT.md</code>.
          </div>
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let active = true
    getMeta()
      .then((data) => active && setMeta(data))
      .catch(() => active && setError(true))
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-forest-950 pb-28 pt-16 text-white sm:pt-20">
        <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-[0.14]" />
        <div
          aria-hidden="true"
          className="absolute -left-32 top-0 h-[420px] w-[420px] rounded-full bg-emerald-500/20 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="absolute -right-24 bottom-0 h-[380px] w-[380px] rounded-full bg-lime-400/10 blur-[100px]"
        />

        <div className="container-page relative grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Waste Less. Sort Smarter. Live Greener.
            </span>

            <h1 className="mt-6 text-[42px] font-extrabold leading-[1.03] tracking-tight sm:text-6xl">
              Turn Waste Into a
              <br className="hidden sm:block" />{' '}
              <span className="serif-accent text-emerald-300">Smarter Future.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-forest-100/70 sm:text-lg">
              AI-powered waste classification that helps you identify, categorize, and dispose of waste responsibly.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to="/classify" className="btn-accent h-12 px-6 text-[15px]">
                <ScanLine className="h-4 w-4" />
                Classify Waste
              </Link>
              <a
                href="#how-it-works"
                className="btn h-12 border border-white/15 bg-white/[0.04] px-6 text-[15px] text-white hover:bg-white/10"
              >
                Explore How It Works
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <ul className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-forest-100/60">
              {['Three clear categories', 'Disposal guidance, not just labels', 'History stays on your machine'].map(
                (item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-emerald-400" strokeWidth={3} />
                    {item}
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="animate-fade-up [animation-delay:150ms]">
            <HeroPreview />
          </div>
        </div>
      </section>

      {/* Why sorting matters */}
      <section className="container-page mt-20">
        <SectionHeading
          eyebrow="Why accurate sorting matters"
          title="Small decisions. Global consequences."
          description="Verified global municipal waste benchmarks underscore the urgency of point-of-disposal guidance."
        />
        <div className="card mt-8 animate-fade-up overflow-hidden p-2">
          <div className="grid divide-y divide-forest-900/[0.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {ILLUSTRATIVE_STATS.map((stat) => (
              <div key={stat.label} className="px-6 py-5">
                <p className="text-2xl font-extrabold tracking-tight text-forest-950">
                  {stat.value}
                  <span className="ml-1 text-xs font-bold uppercase tracking-wider text-forest-900/35">{stat.unit}</span>
                </p>
                <p className="mt-1 text-[13px] leading-snug text-forest-900/60">{stat.label}</p>
                <p className="mt-2 text-[10px] font-semibold text-forest-900/30">{stat.source}</p>
              </div>
            ))}
            <div className="flex flex-col justify-center bg-forest-950 px-6 py-5 text-white">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300/80">This model</p>
              <p className="mt-1 text-sm font-bold">
                {meta?.model?.demo ? 'Demo mode — not trained' : 'MobileNetV2, 3 classes'}
              </p>
              <p className="mt-1 text-xs leading-snug text-forest-100/50">
                {meta?.model?.demo
                  ? 'Heuristic output, clearly labelled.'
                  : meta?.model?.metrics?.accuracy
                    ? `${(meta.model.metrics.accuracy * 100).toFixed(1)}% held-out accuracy`
                    : 'Trained model loaded.'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="container-page mt-24 scroll-mt-24">
        <SectionHeading
          align="center"
          eyebrow="Three steps"
          title="From photo to proper disposal"
          description="Three straightforward steps from photo capture to responsible disposal."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.title} className="card group relative overflow-hidden p-6 transition-shadow hover:shadow-lift">
              <span className="absolute right-5 top-4 font-display text-6xl leading-none text-forest-900/[0.06]">
                0{index + 1}
              </span>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-900/[0.05] text-forest-800 transition-colors group-hover:bg-emerald-500 group-hover:text-forest-950">
                <step.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-5 text-lg font-bold text-forest-950">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-forest-900/60">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="container-page mt-24">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            eyebrow="The three categories"
            title="One answer. Three bins."
            description="Every photo resolves to exactly one category, each with its own disposal playbook."
          />
          <Link to="/classify" className="btn-ghost shrink-0">
            Try it now
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {CATEGORIES.map((name) => {
            const style = CATEGORY_META[name]
            const Icon = style.icon
            return (
              <article
                key={name}
                className="card group relative overflow-hidden p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
              >
                <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${style.gradient}`} />
                <div className="flex items-start justify-between">
                  <span className={`grid h-12 w-12 place-items-center rounded-2xl ${style.bg} ${style.text}`}>
                    <Icon className="h-5 w-5" strokeWidth={2.2} />
                  </span>
                  <span className={`chip ${style.chip}`}>{style.short}</span>
                </div>
                <h3 className="mt-5 text-xl font-extrabold text-forest-950">{name}</h3>
                <p className="mt-1 text-sm leading-relaxed text-forest-900/55">{style.tagline}</p>
                <ul className="mt-4 space-y-1.5">
                  {style.examples.slice(0, 3).map((example) => (
                    <li key={example} className="flex items-center gap-2 text-[13px] text-forest-900/65">
                      <span className={`h-1 w-1 rounded-full ${style.dot}`} />
                      {example}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 border-t border-forest-900/[0.06] pt-3 text-[11px] font-bold uppercase tracking-[0.1em] text-forest-900/35">
                  {style.bin_label}
                </p>
              </article>
            )
          })}
        </div>
      </section>

      <ModelSection meta={meta} error={error} />

      {/* Impact strip */}
      <section className="container-page mt-24">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Wind, title: 'Less methane', text: 'Composting organic waste keeps it out of landfill, where it would decompose without oxygen.' },
            { icon: Droplets, title: 'Cleaner recycling', text: 'Rinsed, separated material actually gets recycled instead of contaminating a batch.' },
            { icon: Trash2, title: 'Smarter residuals', text: 'Knowing what cannot be recycled is the first step to buying less of it.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-forest-900/[0.06] bg-white/60 p-5">
              <item.icon className="h-5 w-5 text-emerald-600" />
              <h3 className="mt-3 text-sm font-bold text-forest-950">{item.title}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-forest-900/55">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container-page mt-24">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-forest-950 px-6 py-14 text-center text-white sm:px-14">
          <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-[0.12]" />
          <div
            aria-hidden="true"
            className="absolute left-1/2 top-0 h-64 w-[560px] -translate-x-1/2 rounded-full bg-emerald-400/20 blur-[90px]"
          />
          <div className="relative mx-auto max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200">
              <UploadCloud className="h-3.5 w-3.5" />
              Ready when you are
            </span>
            <h2 className="mt-5 text-3xl font-extrabold leading-tight sm:text-4xl">
              The next item you throw away <span className="serif-accent text-emerald-300">could be sorted right.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-forest-100/60">
              Takes about five seconds. Bring a photo of a bottle, a banana peel, or that mystery packaging in your
              hand.
            </p>
            <Link to="/classify" className="btn-accent mt-7 h-12 px-7 text-[15px]">
              <Camera className="h-4 w-4" />
              Classify a waste photo
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
