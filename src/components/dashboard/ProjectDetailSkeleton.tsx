import { Card } from '../ui'

const BAR = 'rounded bg-[var(--surface-warm)]'
const ASIDE_CARD =
  'rounded-[var(--radius-lg)] bg-[var(--white)] p-4 shadow-[0_2px_16px_rgba(13,15,20,0.06),0_0_0_1px_rgba(13,15,20,0.04)] sm:p-6'

/** Même composition que la fiche projet : en-tête, prochaine action, checklist et colonne latérale. */
export function ProjectDetailSkeleton() {
  return (
    <div className="motion-safe:animate-pulse" aria-hidden>
      <div className={`h-4 w-56 max-w-full ${BAR}`} />
      <div className={`mt-3 h-8 w-72 max-w-full ${BAR}`} />
      <div className={`mt-3 h-5 w-48 ${BAR}`} />
      <div className="mt-5 h-16 sm:mt-6 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)]" />
      <div className="@container mt-4 sm:mt-6">
        <div className="grid items-start gap-4 sm:gap-6 @[52rem]:grid-cols-[minmax(0,1fr)_20rem] @[72rem]:grid-cols-[minmax(0,1fr)_22rem]">
          <Card>
            <div className={`h-6 w-40 ${BAR}`} />
            <div className={`mt-4 h-2 w-full rounded-full ${BAR}`} />
            <div className="mt-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className={`h-12 w-full ${BAR}`} />
              ))}
            </div>
          </Card>
          <div className="grid gap-4 sm:gap-6 @[35rem]:grid-cols-2 @[52rem]:grid-cols-1">
            {[3, 2, 2].map((lines, i) => (
              <div key={i} className={ASIDE_CARD}>
                <div className={`h-4 w-24 ${BAR}`} />
                <div className="mt-4 space-y-2">
                  {Array.from({ length: lines }).map((_, j) => (
                    <div key={j} className={`h-3 w-full ${BAR}`} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
