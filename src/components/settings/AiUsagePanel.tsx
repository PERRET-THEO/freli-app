import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { formatRelative } from '../../lib/formatRelative'

type UsageRow = {
  feature: string
  operation: string
  success: boolean | null
  created_at: string
}

type Props = {
  agencyId: string | null
  enabled: boolean
}

const FEATURE_LABELS: Record<string, string> = {
  extraction: 'Lecture d’un document',
  reminders: 'Relance rédigée',
  contracts: 'Contrat',
}

export function AiUsagePanel({ agencyId, enabled }: Props) {
  const [rows, setRows] = useState<UsageRow[]>([])
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    if (!agencyId || !enabled) return
    let cancelled = false
    void (async () => {
      const monthStart = new Date()
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)

      const { data } = await supabase
        .from('ai_usage_logs')
        .select('feature, operation, success, created_at')
        .eq('agency_id', agencyId)
        .gte('created_at', monthStart.toISOString())
        .order('created_at', { ascending: false })
        .limit(20)

      if (!cancelled) setRows((data as UsageRow[]) ?? [])
    })()
    return () => {
      cancelled = true
    }
  }, [agencyId, enabled])

  if (!enabled || !agencyId) return null

  if (rows.length === 0) {
    return <p className="text-sm font-body text-[var(--ink-muted)]">Aucune utilisation ce mois-ci.</p>
  }

  const visible = showAll ? rows : rows.slice(0, 8)

  return (
    <div>
    <ul className="divide-y divide-[var(--border)] font-body">
      {visible.map((row, index) => (
        <li
          key={`${row.created_at}-${index}`}
          className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-sm text-[var(--ink-soft)]"
        >
          <span>
            {FEATURE_LABELS[row.feature] ?? 'Traitement IA'}
            {row.success === false ? ' · échec' : ''}
          </span>
          <span className="text-[var(--ink-muted)]">{formatRelative(row.created_at)}</span>
        </li>
      ))}
    </ul>
      {rows.length > 8 ? (
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="mt-1 inline-flex min-h-11 items-center text-sm font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline"
        >
          {showAll ? 'Réduire' : `Tout afficher (${rows.length})`}
        </button>
      ) : null}
    </div>
  )
}
