import { cn } from '../lib/cn'

export default function SectionHeading({ eyebrow, title, description, align = 'left', className }) {
  return (
    <div className={cn(align === 'center' && 'mx-auto max-w-2xl text-center', className)}>
      {eyebrow ? (
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-700">{eyebrow}</p>
      ) : null}
      <h2 className="mt-2 text-3xl font-extrabold leading-tight text-forest-950 sm:text-4xl">{title}</h2>
      {description ? (
        <p className="mt-3 text-base leading-relaxed text-forest-900/60">{description}</p>
      ) : null}
    </div>
  )
}
