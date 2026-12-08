const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function assetUrl(path) {
  if (!path) return ''
  if (/^(https?:|data:|blob:)/i.test(path)) return path
  return `${API_BASE}${path}`
}

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, options)
  } catch {
    throw new ApiError(
      'Cannot reach the EcoSort API. Make sure the FastAPI server is running on port 8000.',
      0,
    )
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`
    try {
      const body = await response.json()
      if (typeof body.detail === 'string') detail = body.detail
      else if (Array.isArray(body.detail) && body.detail[0]?.msg) detail = body.detail[0].msg
    } catch {
      /* keep the fallback message */
    }
    throw new ApiError(detail, response.status)
  }

  if (response.status === 204) return null
  return response.json()
}

export function getHealth() {
  return request('/api/health')
}

export function getMeta() {
  return request('/api/meta')
}

export function classifyImage(file, { persist = true } = {}) {
  const form = new FormData()
  form.append('file', file)
  form.append('persist', String(persist))
  return request('/api/classify', { method: 'POST', body: form })
}

export function getSamples() {
  return request('/api/samples')
}

export function getStats() {
  return request('/api/stats')
}

export function getHistory({ category, q, limit = 24, offset = 0 } = {}) {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (category) params.set('category', category)
  if (q) params.set('q', q)
  return request(`/api/history?${params.toString()}`)
}

export function getHistoryItem(id) {
  return request(`/api/history/${encodeURIComponent(id)}`)
}

export function deleteHistoryItem(id) {
  return request(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function clearHistory() {
  return request('/api/history', { method: 'DELETE' })
}
