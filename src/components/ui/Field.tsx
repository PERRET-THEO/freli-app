import { useId, type ReactNode } from 'react'

type FieldControlProps = {
  id: string
  'aria-describedby'?: string
  invalid: boolean
}

type FieldProps = {
  label: ReactNode
  /** Mention « (facultatif) » à côté du libellé. */
  optional?: boolean
  hint?: ReactNode
  error?: string | null
  className?: string
  children: (control: FieldControlProps) => ReactNode
}

/** Libellé visible relié au champ, aide et erreur annoncées par les lecteurs d'écran. */
export function Field({ label, optional = false, hint, error, className = '', children }: FieldProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : null
  const errorId = error ? `${id}-error` : null
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-body font-medium text-[var(--ink-soft)]">
        {label}
        {optional ? (
          <>
            {' '}
            <span className="font-normal text-[var(--ink-muted)]">(facultatif)</span>
          </>
        ) : null}
      </label>
      {children({ id, 'aria-describedby': describedBy, invalid: Boolean(error) })}
      {hint ? (
        <p id={hintId ?? undefined} className="mt-1.5 text-xs font-body text-[var(--ink-muted)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId ?? undefined} className="mt-1.5 text-sm font-body text-[var(--danger)]">
          {error}
        </p>
      ) : null}
    </div>
  )
}
