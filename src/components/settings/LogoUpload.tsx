import { useCallback, useEffect, useRef, useState } from 'react'
import { ImageUp } from 'lucide-react'

const MAX_RASTER_BYTES = 2 * 1024 * 1024
const MAX_SVG_BYTES = 512 * 1024
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
const SVG_DANGER_RE = /<script|onload\s*=|onerror\s*=|javascript:/i

type LogoUploadProps = {
  currentUrl: string | null
  file: File | null
  onFileChange: (file: File | null) => void
  onError: (message: string | null) => void
}

async function assertSvgSafe(file: File): Promise<string | null> {
  const text = await file.text()
  if (SVG_DANGER_RE.test(text)) {
    return 'Ce SVG contient des éléments non autorisés.'
  }
  return null
}

export function LogoUpload({ currentUrl, file, onFileChange, onError }: LogoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const validateAndSet = useCallback(
    (next: File | null) => {
      if (!next) {
        onFileChange(null)
        onError(null)
        return
      }

      const isSvg =
        next.type === 'image/svg+xml' || next.name.toLowerCase().endsWith('.svg')

      if (!ACCEPTED_TYPES.includes(next.type) && !isSvg) {
        onError('Format accepté : PNG, JPG, WebP ou SVG.')
        return
      }

      if (isSvg) {
        if (next.size > MAX_SVG_BYTES) {
          onError('SVG trop volumineux (max 512 Ko).')
          return
        }
        void assertSvgSafe(next).then((err) => {
          if (err) {
            onError(err)
            return
          }
          onError(null)
          onFileChange(next)
        })
        return
      }

      if (next.size > MAX_RASTER_BYTES) {
        onError('Logo trop volumineux (max 2 Mo).')
        return
      }
      onError(null)
      onFileChange(next)
    },
    [onError, onFileChange],
  )

  const displayUrl = previewUrl ?? currentUrl

  return (
    <div>
      <p id="logo-upload-label" className="mb-1.5 text-sm font-body font-medium text-[var(--ink-soft)]">
        Logo de l’agence
      </p>
      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          validateAndSet(e.dataTransfer.files?.[0] ?? null)
        }}
        className={`flex min-w-0 items-center gap-4 rounded-[var(--radius-md)] border border-dashed p-3 transition ${
          dragOver ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)]'
        }`}
      >
        {displayUrl ? (
          <img
            src={displayUrl}
            alt="Aperçu du logo"
            className="h-16 w-16 shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] object-contain p-1"
          />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--surface-warm)] text-[var(--ink-muted)]">
            <ImageUp className="h-7 w-7" strokeWidth={1.5} aria-hidden />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              aria-describedby="logo-upload-hint"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] px-4 text-sm font-body font-medium text-[var(--ink)] transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
            >
              {displayUrl ? 'Changer le logo' : 'Choisir un logo'}
            </button>
            {file ? (
              <button
                type="button"
                onClick={() => {
                  onFileChange(null)
                  onError(null)
                  if (inputRef.current) inputRef.current.value = ''
                }}
                className="inline-flex min-h-11 items-center px-2 text-sm font-body text-[var(--ink-muted)] underline-offset-2 hover:text-[var(--ink)] hover:underline"
              >
                Annuler ce choix
              </button>
            ) : null}
          </div>
          <p id="logo-upload-hint" className="mt-1 break-words text-xs font-body text-[var(--ink-muted)]">
            {file ? `${file.name} · ` : ''}SVG recommandé, ou PNG, JPG, WebP (2 Mo max).
          </p>
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => validateAndSet(e.target.files?.[0] ?? null)}
      />
    </div>
  )
}
