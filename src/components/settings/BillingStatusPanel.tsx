import { useEffect, useState } from 'react'
import { FRELI_SUBSCRIPTION } from '../../lib/billing/entitlements'
import { fetchBillingAccount } from '../../lib/billing/saasCheckout'
import { supportMailto } from '../../lib/support'

type Props = {
  agencyId: string
}

const STATUS_LABELS: Record<string, string> = {
  active: 'Actif',
  trialing: 'Période d’essai',
  past_due: 'Paiement en retard',
  unpaid: 'Impayé',
  canceled: 'Résilié',
  incomplete: 'Paiement à finaliser',
  incomplete_expired: 'Paiement expiré',
  paused: 'En pause',
}

type BillingView = {
  status: string
  formula: string | null
  detail: string | null
  warning: boolean
}

export function BillingStatusPanel({ agencyId }: Props) {
  const [view, setView] = useState<BillingView | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const billing = await fetchBillingAccount(agencyId)
      if (cancelled) return
      if (!billing || !billing.hasRow) {
        setView({
          status: 'Accès offert',
          formula: null,
          detail: 'Votre accès à Freli ne passe pas par un abonnement payant.',
          warning: false,
        })
        return
      }
      const interval =
        billing.billing_interval === 'year'
          ? `${FRELI_SUBSCRIPTION.yearlyLabelHt} par an`
          : `${FRELI_SUBSCRIPTION.monthlyLabelHt} par mois`
      const status = billing.status ?? ''
      setView({
        status: STATUS_LABELS[status] ?? 'Statut inconnu',
        formula: `${FRELI_SUBSCRIPTION.name} · ${interval}${billing.ai_addon_active ? ' + option IA' : ''}`,
        detail: billing.current_period_end
          ? `Prochaine échéance le ${new Date(billing.current_period_end).toLocaleDateString('fr-FR')}`
          : null,
        warning: status !== 'active' && status !== 'trialing',
      })
    })()
    return () => {
      cancelled = true
    }
  }, [agencyId])

  if (!view) {
    return <p className="text-sm font-body text-[var(--ink-muted)]">Chargement…</p>
  }

  return (
    <div className="space-y-3 font-body">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${
            view.warning
              ? 'bg-[var(--amber-soft)] text-[var(--amber-ink)]'
              : 'bg-[var(--mint-soft)] text-[var(--mint-ink)]'
          }`}
        >
          {view.status}
        </span>
        {view.formula ? <span className="text-base text-[var(--ink)]">{view.formula}</span> : null}
      </div>
      {view.detail ? <p className="text-sm text-[var(--ink-muted)]">{view.detail}</p> : null}
      <p className="text-sm text-[var(--ink-muted)]">
        Changer de formule, résilier ou obtenir une facture :{' '}
        <a href={supportMailto} className="font-medium text-[var(--accent)] underline-offset-2 hover:underline">
          écrivez-nous
        </a>
        .
      </p>
    </div>
  )
}
