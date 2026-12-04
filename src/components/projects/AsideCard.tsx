import type { ReactNode } from 'react'

type AsideCardProps = {
  id?: string
  title: string
  /** Élément à droite du titre (pastille d'état, lien). */
  aside?: ReactNode
  className?: string
  children: ReactNode
}

/** Carte compacte de la colonne latérale d'une fiche projet. */
export function AsideCard({ id, title, aside, className = '', children }: AsideCardProps) {
  return (
    <section
      id={id}
      aria-label={title}
      tabIndex={id ? -1 : undefined}
      className={`min-w-0 scroll-mt-6 rounded-[var(--radius-lg)] bg-[var(--white)] p-4 shadow-[0_2px_16px_rgba(13,15,20,0.06),0_0_0_1px_rgba(13,15,20,0.04)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:p-6 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
