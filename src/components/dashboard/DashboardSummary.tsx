import { formatCount } from '../../lib/formatCount'
import { formatTimeSaved, type DashboardKpis } from './dashboardKpis'

type Stat = { label: string; value: string; detail: string }

/** « En bref » : quatre chiffres exacts sur une seule bande, sans tuiles. */
export function DashboardSummary({
  kpis,
  now,
  className = '',
}: {
  kpis: DashboardKpis
  now: number
  className?: string
}) {
  const month = new Date(now).toLocaleDateString('fr-FR', { month: 'long' })
  const stats: Stat[] = [
    {
      label: 'Projets en cours',
      value: String(kpis.inProgress),
      detail: kpis.notStarted > 0 ? `dont ${kpis.notStarted} non commencé${kpis.notStarted > 1 ? 's' : ''}` : 'tous commencés',
    },
    {
      label: 'Avancement moyen',
      value: `${kpis.averageProgress} %`,
      detail: 'des projets en cours',
    },
    {
      label: `Démarrés en ${month}`,
      value: String(kpis.startedThisMonth),
      detail: `sur ${formatCount(kpis.total, 'projet')} au total`,
    },
    {
      label: 'Relances auto ce mois',
      value: String(kpis.autoRemindersThisMonth),
      detail: formatTimeSaved(kpis.autoRemindersThisMonth) ?? 'aucune envoyée pour l’instant',
    },
  ]

  return (
    <section aria-labelledby="summary-heading" className={`mt-6 ${className}`}>
      <h2 id="summary-heading" className="sr-only">
        En bref
      </h2>
      <dl className="grid grid-cols-2 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)] lg:grid-cols-4">
        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className={`min-w-0 px-4 py-3 sm:px-5 ${index % 2 === 1 ? 'border-l border-[var(--border)]' : ''} ${
              index >= 2 ? 'border-t border-[var(--border)] lg:border-t-0' : ''
            } ${index === 2 ? 'lg:border-l' : ''}`}
          >
            <dt className="truncate text-xs font-medium text-[var(--ink-muted)]">{stat.label}</dt>
            <dd className="mt-0.5 font-display text-xl font-bold tabular-nums text-[var(--ink)] sm:text-2xl">
              {stat.value}
            </dd>
            <dd className="truncate text-xs text-[var(--ink-muted)]">{stat.detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
