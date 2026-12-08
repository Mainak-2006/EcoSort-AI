import { categoryStyle } from '../lib/categories'

export default function PredictionBars({ predictions = [] }) {
  if (!predictions.length) return null
  const top = Math.max(...predictions.map((item) => item.confidence), 0.0001)

  return (
    <ul className="space-y-3" aria-label="Prediction breakdown">
      {predictions.map((item, index) => {
        const style = categoryStyle(item.category)
        const isTop = index === 0
        return (
          <li key={item.category}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className={isTop ? 'font-bold text-forest-950' : 'font-medium text-forest-900/60'}>
                {item.category}
              </span>
              <span className={isTop ? 'font-bold tabular-nums text-forest-950' : 'tabular-nums text-forest-900/50'}>
                {(item.confidence * 100).toFixed(1)}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-forest-900/[0.07]">
              <div
                className="h-full rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${(item.confidence / top) * 100}%`,
                  backgroundColor: style.hex,
                  opacity: isTop ? 1 : 0.45,
                }}
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
