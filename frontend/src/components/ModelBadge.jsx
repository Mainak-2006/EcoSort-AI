import { Cpu, FlaskConical } from 'lucide-react'
import { cn } from '../lib/cn'

export default function ModelBadge({ model, className }) {
  if (!model) return null

  if (model.demo) {
    return (
      <span
        className={cn('chip bg-amber-100 text-amber-800', className)}
        title="No trained model is loaded. Predictions use a rule-based heuristic."
      >
        <FlaskConical className="h-3.5 w-3.5" />
        Demo mode
      </span>
    )
  }

  const accuracy = model.metrics?.accuracy
  const label = accuracy ? `MobileNetV2 · ${(accuracy * 100).toFixed(1)}% test acc.` : 'MobileNetV2'

  return (
    <span
      className={cn('chip bg-emerald-100 text-emerald-800', className)}
      title={`Trained model: ${model.version}. Accuracy is measured on a held-out test set — see ml/reports/MODEL_REPORT.md.`}
    >
      <Cpu className="h-3.5 w-3.5" />
      {label}
    </span>
  )
}
