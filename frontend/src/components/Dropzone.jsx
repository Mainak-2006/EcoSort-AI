import { useRef, useState } from 'react'
import { Camera, ImagePlus, RefreshCw, UploadCloud, X } from 'lucide-react'
import { ACCEPT_ATTRIBUTE } from '../lib/validate'
import { formatBytes } from '../lib/format'
import { cn } from '../lib/cn'

export default function Dropzone({ file, previewUrl, onFile, onClear, error, disabled = false, maxMb = 8 }) {
  const inputRef = useRef(null)
  const cameraRef = useRef(null)
  const dragDepth = useRef(0)
  const [dragging, setDragging] = useState(false)

  const openPicker = () => {
    if (!disabled) inputRef.current?.click()
  }

  const handleFiles = (fileList) => {
    const next = fileList?.[0]
    if (next) onFile(next)
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        onChange={(event) => {
          handleFiles(event.target.files)
          event.target.value = ''
        }}
        disabled={disabled}
        tabIndex={-1}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(event) => {
          handleFiles(event.target.files)
          event.target.value = ''
        }}
        disabled={disabled}
        tabIndex={-1}
      />

      {previewUrl ? (
        <div className="overflow-hidden rounded-2xl border border-forest-900/10">
          <div className="relative grid aspect-[4/3] place-items-center bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.10),transparent_70%)] bg-forest-950">
            <img src={previewUrl} alt="Selected waste preview" className="h-full w-full object-contain" />
            <button
              type="button"
              onClick={onClear}
              disabled={disabled}
              className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70 disabled:opacity-50"
              aria-label="Remove selected image"
            >
              <X className="h-4 w-4" />
            </button>
            {disabled && (
              <div className="absolute inset-0 grid place-items-center bg-forest-950/55 backdrop-blur-[2px]">
                <div className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-white">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Analyzing image…
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3">
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-forest-900/70">
              {file?.name}
              {file?.size ? <span className="ml-2 text-forest-900/40">{formatBytes(file.size)}</span> : null}
            </p>
            <button type="button" onClick={openPicker} disabled={disabled} className="btn-subtle h-9 px-3 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div
          role="presentation"
          onClick={openPicker}
          onDragEnter={(event) => {
            event.preventDefault()
            dragDepth.current += 1
            setDragging(true)
          }}
          onDragOver={(event) => event.preventDefault()}
          onDragLeave={(event) => {
            event.preventDefault()
            dragDepth.current -= 1
            if (dragDepth.current <= 0) setDragging(false)
          }}
          onDrop={(event) => {
            event.preventDefault()
            dragDepth.current = 0
            setDragging(false)
            if (!disabled) handleFiles(event.dataTransfer.files)
          }}
          className={cn(
            'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-all duration-200',
            dragging
              ? 'border-emerald-500 bg-emerald-50/80 scale-[1.01]'
              : 'border-forest-900/15 bg-forest-50/40 hover:border-emerald-500/50 hover:bg-emerald-50/40',
            disabled && 'pointer-events-none opacity-60',
          )}
        >
          <span
            className={cn(
              'grid h-16 w-16 place-items-center rounded-2xl bg-white shadow-soft transition-transform duration-300',
              dragging ? 'scale-110' : 'group-hover:-translate-y-0.5',
            )}
          >
            {dragging ? (
              <UploadCloud className="h-7 w-7 text-emerald-600" />
            ) : (
              <ImagePlus className="h-7 w-7 text-forest-700" />
            )}
          </span>
          <p className="mt-5 text-lg font-bold text-forest-950">
            {dragging ? 'Drop it right here' : 'Drag & drop a waste photo'}
          </p>
          <p className="mt-1 max-w-xs text-sm text-forest-900/55">
            One item, good light, plain background works best.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                openPicker()
              }}
              className="btn-primary h-10 px-4 text-xs"
            >
              <UploadCloud className="h-4 w-4" />
              Browse files
            </button>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                cameraRef.current?.click()
              }}
              className="btn-ghost h-10 px-4 text-xs"
            >
              <Camera className="h-4 w-4" />
              Use camera
            </button>
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-forest-900/35">
            JPG · PNG · WEBP — up to {maxMb} MB
          </p>
        </div>
      )}

      {error ? (
        <p role="alert" className="field-error mt-3">
          <X className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  )
}
