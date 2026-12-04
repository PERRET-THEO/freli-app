import { ChevronDown } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Card } from './Card'

type CollapsibleCardProps = {
  id?: string
  title: string
  /** Ligne de résumé, visible quand la carte est repliée. */
  summary?: ReactNode
  /** Pastille à droite du titre (ex. « 2 à valider »). */
  badge?: ReactNode
  defaultOpen?: boolean
  className?: string
  children: ReactNode
}

/**
 * Carte dont le contenu se replie. Le contenu reste monté quand la carte est repliée,
 * pour ne pas perdre une saisie en cours.
 */
export function CollapsibleCard({
  id,
  title,
  summary,
  badge,
  defaultOpen = false,
  className = '',
  children,
}: CollapsibleCardProps) {
  const [open, setOpen] = useState(defaultOpen)
  const contentId = useId()

  return (
    <Card id={id} className={`scroll-mt-6 ${className}`}>
      <h2 className="font-display text-xl font-semibold text-[var(--ink)]">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={() => setOpen((value) => !value)}
          className="-m-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-[var(--radius-sm)] p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
        >
          <span className="min-w-0 flex-1">
            <span className="block">{title}</span>
            {!open && summary ? (
              <span className="mt-0.5 block font-body text-sm font-normal text-[var(--ink-muted)]">{summary}</span>
            ) : null}
          </span>
          {badge ? <span className="shrink-0 font-body text-sm font-normal">{badge}</span> : null}
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-[var(--ink-muted)] transition-transform duration-150 motion-reduce:transition-none ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden
          />
        </button>
      </h2>
      <div id={contentId} hidden={!open}>
        {children}
      </div>
    </Card>
  )
}
