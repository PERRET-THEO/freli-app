/** Squelette du tableau de bord : même structure que la page chargée (À faire, En bref, liste). */
export function DashboardSkeleton() {
  const bar = 'rounded-[var(--radius-xs)] bg-[var(--surface-warm)]'
  return (
    <div className="motion-safe:animate-pulse" aria-hidden>
      <div className="space-y-2">
        <div className={`h-9 w-64 ${bar}`} />
        <div className={`h-4 w-80 max-w-full ${bar}`} />
      </div>

      <div className={`mt-6 h-6 w-48 ${bar}`} />
      <div className="mt-2 divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)]">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <div className="h-8 w-8 shrink-0 rounded-full bg-[var(--surface-warm)]" />
            <div className={`h-4 w-1/3 ${bar}`} />
            <div className={`ml-auto h-8 w-20 ${bar}`} />
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)] lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 px-4 py-3 sm:px-5">
            <div className={`h-3 w-24 ${bar}`} />
            <div className={`h-6 w-10 ${bar}`} />
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-full bg-[var(--surface-warm)]" />
        ))}
      </div>
      <div className="mt-4 divide-y divide-[var(--border)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)]">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
            <div className="h-8 w-8 shrink-0 rounded-[var(--radius-sm)] bg-[var(--surface-warm)]" />
            <div className="flex-1 space-y-2">
              <div className={`h-4 w-1/4 ${bar}`} />
              <div className={`h-3 w-1/3 ${bar}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
