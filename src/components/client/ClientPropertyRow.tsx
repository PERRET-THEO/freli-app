import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import type { FieldSaveStatus } from '../../hooks/useClientFieldSave'

type ClientPropertyRowProps = {
  label: string
  value: string | null | undefined
  displayValue?: ReactNode
  emptyLabel?: string
  multiline?: boolean
  inputType?: 'text' | 'email' | 'tel' | 'url'
  status?: FieldSaveStatus
  error?: string
  readOnly?: boolean
  onCommit: (raw: string) => void | Promise<boolean | void>
  onDraftChange?: (raw: string) => void
  onCancelEdit?: () => void
}

export function ClientPropertyRow({
  label,
  value,
  displayValue,
  emptyLabel = '—',
  multiline = false,
  inputType = 'text',
  status = 'idle',
  error,
  readOnly = false,
  onCommit,
  onDraftChange,
  onCancelEdit,
}: ClientPropertyRowProps) {
  const inputId = useId()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(() => value ?? '')
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const ignoreBlurRef = useRef(false)
  const draftRef = useRef(draft)

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  useEffect(() => {
    if (!editing) return
    inputRef.current?.focus()
  }, [editing])

  const statusLabel =
    status === 'saving'
      ? 'Enregistrement…'
      : status === 'saved'
        ? 'Enregistré'
        : status === 'error'
          ? error ?? 'Échec'
          : ''

  const plainValue = value?.trim() ? value : ''
  const shownText = plainValue || emptyLabel

  const startEdit = () => {
    if (readOnly) return
    setDraft(value ?? '')
    setEditing(true)
  }

  const commit = async () => {
    setEditing(false)
    await onCommit(draftRef.current)
  }

  const cancelEdit = () => {
    ignoreBlurRef.current = true
    setDraft(value ?? '')
    setEditing(false)
    onCancelEdit?.()
  }

  const onValueKeyDown = (event: KeyboardEvent) => {
    if (readOnly) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      startEdit()
    }
  }

  return (
    <div className="group min-w-0 border-b border-[color:color-mix(in_srgb,var(--border)_70%,transparent)] py-2 last:border-b-0">
      <div className="flex min-h-9 items-start gap-3">
        <label
          htmlFor={editing ? inputId : undefined}
          className="w-[5.5rem] shrink-0 pt-1.5 text-xs font-body font-medium text-[var(--ink-muted)] sm:w-28"
        >
          {label}
        </label>
        <div className="min-w-0 flex-1">
          {editing ? (
            multiline ? (
              <textarea
                id={inputId}
                ref={(node) => {
                  inputRef.current = node
                }}
                value={draft}
                rows={3}
                aria-invalid={status === 'error'}
                onChange={(event) => {
                  setDraft(event.target.value)
                  onDraftChange?.(event.target.value)
                }}
                onBlur={() => {
                  if (ignoreBlurRef.current) {
                    ignoreBlurRef.current = false
                    return
                  }
                  void commit()
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelEdit()
                  }
                }}
                className="w-full rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--white)] px-2.5 py-1.5 text-sm font-body text-[var(--ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              />
            ) : (
              <input
                id={inputId}
                ref={(node) => {
                  inputRef.current = node
                }}
                type={inputType}
                value={draft}
                aria-invalid={status === 'error'}
                onChange={(event) => {
                  setDraft(event.target.value)
                  onDraftChange?.(event.target.value)
                }}
                onBlur={() => {
                  if (ignoreBlurRef.current) {
                    ignoreBlurRef.current = false
                    return
                  }
                  void commit()
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    void commit()
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    cancelEdit()
                  }
                }}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--accent)] bg-[var(--white)] px-2.5 text-sm font-body text-[var(--ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              />
            )
          ) : (
            <div className="flex min-h-9 items-start gap-1">
              {readOnly ? (
                <div
                  className={`min-w-0 flex-1 break-words pt-1.5 text-sm font-body ${plainValue ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'}`}
                  title={plainValue || undefined}
                >
                  {displayValue ?? shownText}
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={startEdit}
                    onKeyDown={onValueKeyDown}
                    className={`min-w-0 flex-1 rounded-[var(--radius-sm)] break-words px-1 py-1.5 text-left text-sm font-body hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                      plainValue ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)]'
                    }`}
                    title={plainValue || undefined}
                    aria-label={`Modifier ${label}`}
                  >
                    {displayValue ?? shownText}
                  </button>
                  <button
                    type="button"
                    onClick={startEdit}
                    className="mt-1 shrink-0 rounded-[var(--radius-sm)] p-1.5 text-[var(--accent)] opacity-0 transition hover:bg-[var(--accent-soft)] group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    aria-label={`Modifier ${label}`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </>
              )}
            </div>
          )}
          <p className="sr-only" aria-live="polite">
            {statusLabel}
          </p>
          {statusLabel && status !== 'idle' ? (
            <p
              className={`mt-0.5 text-xs font-body ${
                status === 'error' ? 'text-[var(--danger)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {statusLabel}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  )
}
