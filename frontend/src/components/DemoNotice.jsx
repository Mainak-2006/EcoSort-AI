import { FlaskConical } from 'lucide-react'

export default function DemoNotice({ model, className = '' }) {
  if (!model?.demo) return null
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50 p-4 ${className}`}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
        <FlaskConical className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold text-amber-900">Demo mode — no trained model installed</p>
        <p className="mt-0.5 text-sm leading-relaxed text-amber-900/70">
          Predictions below come from a simple colour heuristic, not the CNN. Run{' '}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono text-[12px]">python ml/train.py</code> to
          enable real MobileNetV2 inference.
        </p>
      </div>
    </div>
  )
}
