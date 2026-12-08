import { useEffect, useState } from 'react'

export default function ConfidenceRing({ value = 0, size = 156, stroke = 11, color = '#10b981' }) {
  const [progress, setProgress] = useState(0)
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(1, value))

  useEffect(() => {
    const id = requestAnimationFrame(() => setProgress(clamped))
    return () => cancelAnimationFrame(id)
  }, [clamped])

  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(10,31,23,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          style={{ transition: 'stroke-dashoffset 1000ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-[28px] font-extrabold leading-none tracking-tight text-forest-950">
          {(clamped * 100).toFixed(1)}
          <span className="text-base font-bold text-forest-900/50">%</span>
        </div>
        <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.16em] text-forest-900/40">confidence</div>
      </div>
    </div>
  )
}
