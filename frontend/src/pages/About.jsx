import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Cpu,
  Database,
  Leaf,
  Microscope,
  Recycle,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import ModelBadge from '../components/ModelBadge'
import { getMeta } from '../services/api'
import { CATEGORIES, CATEGORY_META } from '../lib/categories'

const FACTS = [
  {
    value: '2.01Bt',
    label: 'municipal solid waste generated worldwide each year',
    source: 'World Bank, What a Waste 2.0',
  },
  {
    value: '44%',
    label: 'of global municipal waste is food and green organics',
    source: 'World Bank, What a Waste 2.0',
  },
  {
    value: '32.1%',
    label: 'U.S. municipal solid waste recycling and composting rate',
    source: 'U.S. EPA',
  },
]

export default function About() {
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

  const model = meta?.model
  const metrics = model?.metrics

  return (
    <div>
      <section className="relative overflow-hidden bg-forest-950 pb-20 pt-16 text-white">
        <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-[0.14]" />
        <div
          aria-hidden="true"
          className="absolute -right-20 top-0 h-80 w-80 rounded-full bg-emerald-500/20 blur-[100px]"
        />
        <div className="container-page relative max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-200">
            <Leaf className="h-3.5 w-3.5" />
            About EcoSort AI
          </span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
            Waste Less. Sort Smarter.{' '}
            <span className="serif-accent text-emerald-300">Live Greener.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-forest-100/70">
            EcoSort AI is a local-first waste classification prototype. It looks at a photo of a single item,
            predicts one of three disposal streams, and returns a practical plan for what to do next.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/classify" className="btn-accent h-12 px-6">
              <ScanLine className="h-4 w-4" />
              Open the dashboard
            </Link>
            <a
              href="/#how-it-works"
              className="btn h-12 border border-white/15 bg-white/[0.04] px-6 text-white hover:bg-white/10"
            >
              How it works
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      <section className="container-page -mt-10">
        <div className="card grid gap-px overflow-hidden bg-forest-900/[0.06] sm:grid-cols-3">
          {FACTS.map((fact) => (
            <div key={fact.label} className="bg-white px-6 py-5">
              <p className="text-2xl font-extrabold tracking-tight text-forest-950">{fact.value}</p>
              <p className="mt-1 text-[13px] leading-snug text-forest-900/60">{fact.label}</p>
              <p className="mt-2 text-[10px] font-semibold text-forest-900/30">{fact.source}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-start">
          <SectionHeading
            eyebrow="Why it matters"
            title={
              <>
                Sorting is the step
                <br />
                <span className="serif-accent text-emerald-700">most people skip.</span>
              </>
            }
            description="A recyclable bottle in the residual bin is lost material. A greasy takeaway box in the recycling bin can contaminate a whole batch. Point-of-disposal guidance is where behaviour actually changes."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: Microscope,
                title: 'What the model sees',
                text: 'A 224×224 crop of the dominant object, normalised with ImageNet-style scaling and scored by MobileNetV2.',
              },
              {
                icon: Database,
                title: 'What it learned from',
                text: 'RealWaste, 4,752 photographs captured at a real resource recovery centre, merged into three EcoSort categories.',
              },
              {
                icon: ShieldCheck,
                title: 'What it does not do',
                text: 'It does not detect multiple objects, read labels, or replace your local council rules.',
              },
              {
                icon: ShieldAlert,
                title: 'Where it can fail',
                text: 'Cluttered backgrounds, partial objects, and heavily soiled materials. Confidence bands flag uncertain results.',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl border border-forest-900/[0.07] bg-white p-5">
                <item.icon className="h-5 w-5 text-emerald-600" />
                <h3 className="mt-3 text-sm font-bold text-forest-950">{item.title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-forest-900/55">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page mt-20">
        <SectionHeading
          eyebrow="Three categories"
          title="One item, one answer"
          description="Every prediction resolves to exactly one stream, each with its own disposal playbook."
        />
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {CATEGORIES.map((name) => {
            const style = CATEGORY_META[name]
            const Icon = style.icon
            return (
              <article key={name} className="card overflow-hidden">
                <div className={`h-1 bg-gradient-to-r ${style.gradient}`} />
                <div className="p-5">
                  <span className={`grid h-11 w-11 place-items-center rounded-xl ${style.bg} ${style.text}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-extrabold text-forest-950">{name}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-forest-900/55">{style.tagline}</p>
                  <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.12em] text-forest-900/35">
                    {style.bin_label}
                  </p>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-forest-900/[0.06] bg-forest-50/60 px-6 py-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-forest-950">
              <Cpu className="h-4 w-4 text-forest-700" />
              Model transparency
            </h2>
            <ModelBadge model={model} />
          </div>
          {error ? (
            <p className="px-6 py-6 text-sm text-forest-900/55">
              The API is unreachable, so live model status is unavailable.
            </p>
          ) : (
            <div className="grid gap-px bg-forest-900/[0.06] sm:grid-cols-2 lg:grid-cols-4">
              {[
                ['Architecture', 'MobileNetV2 + Dense(128) + Dense(3)'],
                ['Input', '224 × 224 × 3'],
                ['Held-out accuracy', metrics?.accuracy != null ? `${(metrics.accuracy * 100).toFixed(1)}%` : '—'],
                ['Macro F1', metrics?.macro_f1 != null ? `${(metrics.macro_f1 * 100).toFixed(1)}%` : '—'],
              ].map(([label, value]) => (
                <div key={label} className="bg-white px-5 py-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-forest-900/35">{label}</p>
                  <p className="mt-1.5 text-sm font-extrabold text-forest-950">{value}</p>
                </div>
              ))}
            </div>
          )}
          <p className="px-6 py-4 text-[12px] leading-relaxed text-forest-900/45">
            Metrics come from a held-out test split that groups near-duplicate photos before splitting, so the
            evaluation is not inflated by adjacent video frames. Full report:{' '}
            <code className="font-mono">ml/reports/MODEL_REPORT.md</code>.
          </p>
        </div>
      </section>

      <section className="container-page mt-20">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-forest-950 px-6 py-12 text-center text-white sm:px-14">
          <div aria-hidden="true" className="absolute inset-0 bg-grid opacity-[0.12]" />
          <div className="relative mx-auto max-w-xl">
            <Recycle className="mx-auto h-8 w-8 text-emerald-300" />
            <h2 className="mt-4 text-3xl font-extrabold">Ready to classify your first item?</h2>
            <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-forest-100/60">
              Open the dashboard to upload an image or test with verified sample items.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/classify" className="btn-accent h-11 px-6">
                Go to Dashboard
              </Link>
              <Link
                to="/history"
                className="btn h-11 border border-white/15 bg-white/[0.04] px-6 text-white hover:bg-white/10"
              >
                View History
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
