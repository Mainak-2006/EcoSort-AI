import { categoryStyle } from '../lib/categories'
import { cn } from '../lib/cn'

export default function CategoryPill({ category, className, size = 'md', onDark = false }) {
  const style = categoryStyle(category)
  const Icon = style.icon
  const sizes = {
    sm: 'px-2.5 py-1 text-[11px]',
    md: 'px-3 py-1.5 text-xs',
    lg: 'px-4 py-2 text-sm',
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-bold',
        onDark ? 'bg-white/10 text-white backdrop-blur' : style.chip,
        sizes[size] ?? sizes.md,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', onDark ? 'bg-white/80' : style.dot)} />
      <Icon className="h-3.5 w-3.5" strokeWidth={2.4} />
      {category}
    </span>
  )
}
