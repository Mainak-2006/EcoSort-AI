import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  History as HistoryIcon,
  Images,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import PageHeader from '../components/PageHeader'
import HistorySkeleton from '../components/HistorySkeleton'
import CategoryPill from '../components/CategoryPill'
import EmptyState from '../components/EmptyState'
import ConfirmDialog from '../components/ConfirmDialog'
import { assetUrl, clearHistory, deleteHistoryItem, getHistory } from '../services/api'
import { CATEGORIES, categoryStyle } from '../lib/categories'
import { formatDateTime, timeAgo } from '../lib/format'
import { cn } from '../lib/cn'

const PAGE_SIZE = 15

const FILTERS = [{ label: 'All', value: '' }, ...CATEGORIES.map((name) => ({ label: name, value: name }))]

function HistoryRow({ item, onDelete }) {
  const style = categoryStyle(item.category)
  const confidence = `${(item.confidence * 100).toFixed(1)}%`

  return (
    <div className="group grid items-center gap-3 px-4 py-3 transition-colors hover:bg-forest-50/50 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_92px_150px_40px] sm:gap-4 sm:px-5">
      <Link to={`/result/${item.id}`} className="flex min-w-0 items-center gap-3">
        <span className="relative block h-12 w-14 shrink-0 overflow-hidden rounded-lg bg-forest-950">
          <img
            src={assetUrl(item.image_url)}
            alt={`Waste classified as ${item.category}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-bold text-forest-950 transition group-hover:text-emerald-700">
            {item.original_filename || 'Uploaded image'}
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-forest-900/40">
            <CalendarDays className="h-3 w-3" />
            {timeAgo(item.created_at)}
            {item.demo_mode ? (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-800">
                Demo
              </span>
            ) : null}
          </span>
        </span>
      </Link>

      <div className="flex items-center justify-between gap-2 sm:justify-start">
        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-forest-900/35 sm:hidden">Category</span>
        <CategoryPill category={item.category} />
      </div>

      <div className="flex items-center gap-2 sm:block">
        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-forest-900/35 sm:hidden">Confidence</span>
        <div className="flex items-center gap-2">
          <span className="h-1.5 w-10 overflow-hidden rounded-full bg-forest-900/[0.06]">
            <span
              className="block h-full rounded-full"
              style={{ width: `${Math.max(item.confidence * 100, 3)}%`, backgroundColor: style.hex }}
            />
          </span>
          <span className="text-[13px] font-extrabold tabular-nums text-forest-950">{confidence}</span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 sm:block">
        <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-forest-900/35 sm:hidden">Timestamp</span>
        <span className="text-[12px] tabular-nums text-forest-900/55">{formatDateTime(item.created_at)}</span>
      </div>

      <div className="flex items-center justify-end gap-1">
        <Link
          to={`/result/${item.id}`}
          className="grid h-8 w-8 place-items-center rounded-full text-forest-900/35 transition hover:bg-forest-900/[0.05] hover:text-forest-900"
          aria-label="Open result"
        >
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => onDelete(item)}
          className="grid h-8 w-8 place-items-center rounded-full text-forest-900/30 transition hover:bg-red-50 hover:text-red-600"
          aria-label={`Delete classification of ${item.original_filename || 'this image'}`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

export default function History() {
  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [offset, setOffset] = useState(0)
  const [filter, setFilter] = useState(() => {
    const stored = localStorage.getItem('ecosort:historyFilter')
    return CATEGORIES.includes(stored) ? stored : ''
  })
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(null)
  const [clearing, setClearing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async (nextOffset, activeFilter, activeSearch) => {
    const isFirstPage = nextOffset === 0
    if (isFirstPage) setLoading(true)
    else setLoadingMore(true)
    setError('')
    try {
      const page = await getHistory({
        category: activeFilter || undefined,
        q: activeSearch || undefined,
        limit: PAGE_SIZE,
        offset: nextOffset,
      })
      setTotal(page.total)
      setOffset(nextOffset)
      setItems((current) => (isFirstPage ? page.items : [...current, ...page.items]))
    } catch (err) {
      setError(err.message || 'Could not load your history.')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => {
    load(0, filter, debouncedSearch)
  }, [filter, debouncedSearch, load])

  const hasMore = items.length < total
  const hasQuery = Boolean(filter || debouncedSearch)

  const handleDelete = async () => {
    if (!pending) return
    setDeleting(true)
    try {
      await deleteHistoryItem(pending.id)
      setItems((current) => current.filter((item) => item.id !== pending.id))
      setTotal((current) => Math.max(0, current - 1))
      setPending(null)
    } catch (err) {
      setError(err.message || 'Could not delete that record.')
    } finally {
      setDeleting(false)
    }
  }

  const handleClear = async () => {
    setClearing(true)
    try {
      await clearHistory()
      setItems([])
      setTotal(0)
      setOffset(0)
      setSearch('')
      setFilter('')
      setConfirmClear(false)
    } catch (err) {
      setError(err.message || 'Could not clear history.')
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Classification History"
        description="Review past waste scans, confidence scores, and disposal logs stored in SQLite."
        actions={
          total > 0 ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="btn h-11 border border-red-200 bg-red-50 px-4 text-sm text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-4 w-4" />
              Clear History
            </button>
          ) : null
        }
      />

      <div className="mt-6 rounded-2xl border border-forest-900/[0.07] bg-white p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block w-full lg:max-w-xs">
            <span className="sr-only">Search by item name</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-forest-900/35" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by item name..."
              className="h-10 w-full rounded-full border border-forest-900/10 bg-forest-50/50 pl-10 pr-9 text-sm text-forest-950 placeholder:text-forest-900/35 focus:border-emerald-400 focus:bg-white focus:outline-none"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-forest-900/35 hover:bg-forest-900/[0.06] hover:text-forest-900"
                aria-label="Clear search"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </label>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {FILTERS.map((option) => {
              const active = filter === option.value
              return (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setFilter(option.value)}
                  className={cn(
                    'shrink-0 rounded-full px-3.5 py-2 text-xs font-bold transition-colors',
                    active
                      ? 'bg-forest-900 text-white'
                      : 'bg-forest-900/[0.05] text-forest-900/60 hover:bg-forest-900/10 hover:text-forest-950',
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="mt-2 flex items-center justify-between px-2 pt-2 text-[11px] font-semibold text-forest-900/40">
          <span className="flex items-center gap-1.5">
            <Images className="h-3.5 w-3.5" />
            {loading ? 'Loading records…' : `${total} saved record${total === 1 ? '' : 's'}`}
            {hasQuery ? <span className="text-forest-900/30">· filtered</span> : null}
          </span>
          {hasQuery ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setFilter('')
              }}
              className="font-bold text-emerald-700 hover:text-emerald-800"
            >
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p>{error}</p>
            <button
              type="button"
              onClick={() => load(0, filter, debouncedSearch)}
              className="mt-1 font-bold underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-5">
        {loading ? (
          <HistorySkeleton count={5} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title={hasQuery ? 'No matching classifications' : 'No classifications yet'}
            description={
              hasQuery
                ? 'Try a different search term or category filter.'
                : 'Your sorted items will appear here with their confidence scores and disposal plans.'
            }
            action={{ to: '/classify', label: 'Classify your first photo' }}
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-2xl border border-forest-900/[0.07] bg-white">
              <div className="hidden grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_92px_150px_40px] gap-4 border-b border-forest-900/[0.06] bg-forest-50/70 px-5 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-forest-900/40 sm:grid">
                <span>Uploaded Image</span>
                <span>Predicted Category</span>
                <span>Confidence</span>
                <span>Timestamp</span>
                <span className="sr-only">Actions</span>
              </div>
              <div className="divide-y divide-forest-900/[0.05]">
                {items.map((item) => (
                  <HistoryRow key={item.id} item={item} onDelete={setPending} />
                ))}
              </div>
            </div>

            {hasMore ? (
              <div className="mt-6 flex justify-center">
                <button
                  type="button"
                  onClick={() => load(offset + PAGE_SIZE, filter, debouncedSearch)}
                  disabled={loadingMore}
                  className="btn-ghost h-11 px-6"
                >
                  {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              </div>
            ) : (
              <p className="mt-6 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-forest-900/25">
                End of history
              </p>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        title="Delete this record?"
        description="The image and its predictions will be removed from history and deleted from disk. This cannot be undone."
        confirmLabel="Delete record"
        loading={deleting}
        onCancel={() => !deleting && setPending(null)}
        onConfirm={handleDelete}
      />

      <ConfirmDialog
        open={confirmClear}
        title="Clear all history?"
        description={`This permanently deletes ${total} saved classification${total === 1 ? '' : 's'} and their images. This cannot be undone.`}
        confirmLabel="Clear everything"
        loading={clearing}
        onCancel={() => !clearing && setConfirmClear(false)}
        onConfirm={handleClear}
      />
    </div>
  )
}
