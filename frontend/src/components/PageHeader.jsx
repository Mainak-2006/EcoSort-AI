import { cn } from '../lib/cn'

export default function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <div className={cn('flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">{eyebrow}</p>
        ) : null}
        <h1 className="mt-2 text-4xl font-extrabold leading-[1.05] text-forest-950 sm:text-5xl">{title}</h1>
        {description ? (
          <p className="mt-3 text-base leading-relaxed text-forest-900/60">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
