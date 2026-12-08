import { Link } from 'react-router-dom'
import { cn } from '../lib/cn'

export default function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'card flex flex-col items-center justify-center px-6 py-16 text-center',
        className,
      )}
    >
      {Icon ? (
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest-900/[0.05] text-forest-700">
          <Icon className="h-6 w-6" />
        </span>
      ) : null}
      <h2 className="mt-5 text-lg font-bold text-forest-950">{title}</h2>
      {description ? <p className="mt-1.5 max-w-sm text-sm text-forest-900/55">{description}</p> : null}
      {action ? (
        <Link to={action.to} className="btn-primary mt-6">
          {action.label}
        </Link>
      ) : null}
    </div>
  )
}
