import { useEffect, useId, useRef, type ReactNode } from 'react'

type ConfirmDialogProps = {
  title: string
  children: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** Bouton qui reçoit le focus à l'ouverture : « annuler » pour une action qui fait perdre quelque chose. */
  initialFocus?: 'confirm' | 'cancel'
  busy?: boolean
  tone?: 'primary' | 'danger'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Annuler',
  initialFocus = 'confirm',
  busy = false,
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const confirmRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    ;(initialFocus === 'cancel' ? cancelRef : confirmRef).current?.focus()
    // Focus initial seulement à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel()
      // Le focus reste dans la fenêtre : Tab passe d'un bouton à l'autre.
      if (e.key === 'Tab') {
        const buttons = [cancelRef.current, confirmRef.current].filter(
          (el): el is HTMLButtonElement => Boolean(el) && !el?.disabled,
        )
        if (buttons.length === 0) return
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
        e.preventDefault()
        const step = e.shiftKey ? -1 : 1
        buttons[(index + step + buttons.length) % buttons.length].focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="modal-panel w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)] p-5"
      >
        <h2 id={titleId} className="font-display text-lg font-bold text-[var(--ink)]">
          {title}
        </h2>
        <div className="mt-2 space-y-2 text-sm font-body text-[var(--ink-soft)]">{children}</div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex w-full items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] min-h-11 px-4 text-sm sm:w-auto font-body font-medium text-[var(--ink)] transition hover:border-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`inline-flex w-full items-center justify-center rounded-[var(--radius-sm)] min-h-11 px-4 text-sm sm:w-auto font-body font-medium text-[var(--white)] transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
              tone === 'danger'
                ? 'bg-[var(--danger)] hover:bg-[var(--danger-hover)] focus-visible:outline-[var(--danger)]'
                : 'bg-[var(--accent)] focus-visible:outline-[var(--accent)]'
            }`}
          >
            {busy ? 'Patientez…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
