import { useId, type ReactNode } from 'react'

type SwitchProps = {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** Nom accessible quand le libellé visible est ailleurs. */
  'aria-label'?: string
  'aria-labelledby'?: string
  'aria-describedby'?: string
  id?: string
}

/** Interrupteur oui / non (role="switch"), cible tactile de 44 px. */
export function Switch({ checked, onChange, disabled = false, id, ...aria }: SwitchProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="group relative inline-flex h-11 w-14 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
      {...aria}
    >
      <span
        aria-hidden
        className={`relative h-7 w-12 rounded-full transition-colors duration-150 ${
          checked ? 'bg-[var(--accent)]' : 'bg-[color:color-mix(in_srgb,var(--ink)_22%,transparent)]'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-[var(--white)] shadow-[0_1px_3px_rgba(13,15,20,0.3)] transition-transform duration-150 motion-reduce:transition-none ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  )
}

type SwitchRowProps = {
  label: ReactNode
  description?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** Contenu affiché sous la ligne (ex. lien). */
  children?: ReactNode
}

/** Ligne de réglage : libellé et phrase d'aide à gauche, interrupteur à droite. */
export function SwitchRow({ label, description, checked, onChange, disabled, children }: SwitchRowProps) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <div className="min-w-0 flex-1 pt-2">
        <p id={`${id}-label`} className="text-base font-body font-medium text-[var(--ink)]">
          {label}
        </p>
        {description ? (
          <p id={`${id}-desc`} className="mt-0.5 text-sm font-body text-[var(--ink-muted)]">
            {description}
          </p>
        ) : null}
        {children}
      </div>
      <Switch
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
      />
    </div>
  )
}
