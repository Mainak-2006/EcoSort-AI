export function percent(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(1)}%`
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function timeAgo(iso) {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const seconds = Math.round((Date.now() - then) / 1000)
  if (seconds < 45) return 'just now'
  const units = [
    ['minute', 60],
    ['hour', 3600],
    ['day', 86400],
    ['week', 604800],
    ['month', 2592000],
    ['year', 31536000],
  ]
  let label = 'just now'
  let amount = 0
  for (let i = units.length - 1; i >= 0; i -= 1) {
    const [name, size] = units[i]
    if (seconds >= size) {
      amount = Math.floor(seconds / size)
      label = `${amount} ${name}${amount === 1 ? '' : 's'} ago`
      break
    }
  }
  return label
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Turn a training-run timestamp into a short, readable model label. */
export function modelVersionLabel(version) {
  if (!version) return '—'
  if (!/^\d{4}-\d{2}-\d{2}T/.test(version)) return version
  const date = new Date(version)
  if (Number.isNaN(date.getTime())) return version
  return `run ${date.toISOString().slice(0, 10)}`
}
