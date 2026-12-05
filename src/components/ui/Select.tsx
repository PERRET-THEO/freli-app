import { forwardRef, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }

const borderCls = (invalid: boolean) =>
  invalid
    ? 'border-[var(--danger)] focus:border-[var(--danger)] focus:ring-[color:color-mix(in_srgb,var(--danger)_30%,transparent)]'
    : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-[var(--accent-soft)]'

/** Liste déroulante native, même hauteur et même texte (16 px) que les champs de saisie. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className = '', invalid = false, children, ...props },
  ref,
) {
  return (
    <div className={`relative ${className}`}>
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={`w-full appearance-none rounded-[var(--radius-sm)] border bg-[var(--white)] py-3 pl-4 pr-10 font-body text-base text-[var(--ink)] transition-all focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60 ${borderCls(invalid)}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]"
      />
    </div>
  )
})

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }

/** Zone de texte alignée sur les champs de saisie (16 px, évite le zoom d'iOS). */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className = '', invalid = false, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={`w-full rounded-[var(--radius-sm)] border bg-[var(--white)] px-4 py-3 font-body text-base leading-relaxed text-[var(--ink)] placeholder-[var(--ink-muted)] transition-all focus:outline-none focus:ring-2 ${borderCls(invalid)} ${className}`}
      {...props}
    />
  )
})
