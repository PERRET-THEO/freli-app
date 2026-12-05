import { useRef, type KeyboardEvent } from 'react'

type SegmentedOption<T extends string | number> = { value: T; label: string }

type SegmentedControlProps<T extends string | number> = {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  disabled?: boolean
  'aria-label'?: string
  'aria-labelledby'?: string
}

/** Choix unique parmi 2 à 4 options courtes (role="radiogroup", flèches du clavier). */
export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  disabled = false,
  ...aria
}: SegmentedControlProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  // Valeur absente des options (ancienne donnée) : aucune option cochée, la première reste atteignable au clavier.
  const selectedIndex = options.findIndex((option) => option.value === value)

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      {...aria}
      className={`inline-flex max-w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface-warm)] p-1 ${
        disabled ? 'opacity-50' : ''
      }`}
    >
      {options.map((option, index) => {
        const selected = index === selectedIndex
        return (
          <button
            key={String(option.value)}
            ref={(el) => {
              refs.current[index] = el
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (selectedIndex === -1 && index === 0) ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            className={`min-h-10 min-w-12 flex-auto whitespace-nowrap rounded-[calc(var(--radius-sm)-2px)] px-3 text-sm sm:px-3.5 font-body font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] disabled:cursor-not-allowed ${
              selected
                ? 'bg-[var(--white)] text-[var(--ink)] shadow-[0_1px_3px_rgba(13,15,20,0.12)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
