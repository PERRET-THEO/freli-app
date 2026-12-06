import { Check } from 'lucide-react'
import { formatEuro, type PaymentLifecycleState } from '../../lib/payments'

type CompletedItem = {
  id: string
  label: string
}

type PortalCompletedStateProps = {
  clientName: string
  agencyName: string
  items: CompletedItem[]
  paymentLifecycle: PaymentLifecycleState | null
  awaitingPaymentConfirmation: boolean
  paymentNotice: 'success' | 'cancelled' | null
  checkoutUrl: string | null
  checkoutTriggerError: boolean
  price?: number | null
}

export function PortalCompletedState({
  clientName,
  agencyName,
  items,
  paymentLifecycle,
  awaitingPaymentConfirmation,
  paymentNotice,
  checkoutUrl,
  checkoutTriggerError,
  price,
}: PortalCompletedStateProps) {
  const showPayCta =
    paymentLifecycle === 'available' ||
    paymentLifecycle === 'link_created' ||
    paymentLifecycle === 'link_sent'

  return (
    <div className="mb-8 overflow-hidden rounded-[var(--radius-lg)] bg-[var(--white)] p-6 text-center shadow-[0_2px_16px_rgba(13,15,20,0.06)] sm:p-10">
      <div
        aria-hidden
        className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--mint-soft)] text-[var(--mint-ink)]"
      >
        <Check className="h-7 w-7" strokeWidth={2.5} />
      </div>
      <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-[var(--accent)] sm:text-3xl">C’est tout bon !</h1>
      <p className="mx-auto mt-3 max-w-sm font-body text-base text-[var(--ink-soft)]">
        Merci <strong>{clientName}</strong>, {agencyName} a été notifié et vous contactera très bientôt.
      </p>
      <div className="mx-auto mt-6 max-w-xs space-y-2 text-left">
        {items.map((item) => (
          <div key={item.id} className="flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--mint-soft)] px-3 py-2">
            <Check aria-hidden className="h-4 w-4 shrink-0 text-[var(--mint-ink)]" strokeWidth={2.5} />
            <span className="font-body text-sm text-[var(--ink-soft)]">{item.label}</span>
          </div>
        ))}
      </div>
      {paymentLifecycle === 'paid' ? (
        <div className="mx-auto mt-6 max-w-sm rounded-[var(--radius-sm)] bg-[var(--mint-soft)] px-4 py-3">
          <p className="font-body text-sm font-medium text-[var(--ink)]">
            Paiement confirmé{price ? ` — ${formatEuro(price)}` : ''}. Merci !
          </p>
        </div>
      ) : awaitingPaymentConfirmation ? (
        <div className="mx-auto mt-6 max-w-sm rounded-[var(--radius-sm)] bg-[var(--surface-warm)] px-4 py-3">
          <p className="font-body text-sm font-medium text-[var(--ink)]">
            Paiement en cours de confirmation…
          </p>
          <p className="mt-1 font-body text-xs text-[var(--ink-muted)]">
            Merci, nous finalisons la validation. Cette page se mettra à jour automatiquement.
          </p>
        </div>
      ) : showPayCta ? (
        <div className="mx-auto mt-6 max-w-sm">
          {paymentNotice === 'cancelled' && (
            <p className="mb-3 font-body text-sm text-[var(--ink-soft)]">
              Paiement annulé — vous pouvez réessayer ci-dessous.
            </p>
          )}
          {checkoutUrl ? (
            <>
              <a
                href={checkoutUrl}
                className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] bg-[var(--accent)] px-6 py-3 font-body text-sm font-medium text-[var(--white)] transition hover:brightness-95"
              >
                Procéder au paiement{price ? ` (${formatEuro(price)})` : ''}
              </a>
              <p className="mt-3 font-body text-xs text-[var(--ink-muted)]">
                Un email avec le lien de paiement vous a également été envoyé.
              </p>
            </>
          ) : (
            <p className="font-body text-sm text-[var(--ink-soft)]">
              {checkoutTriggerError
                ? `${agencyName} finalise le lien de paiement — réessayez dans un instant ou contactez l’agence.`
                : `${agencyName} vous enverra le lien de paiement très bientôt.`}
            </p>
          )}
        </div>
      ) : paymentLifecycle === 'not_available' ? (
        <div className="mx-auto mt-6 max-w-sm rounded-[var(--radius-sm)] bg-[var(--surface-warm)] px-4 py-3">
          <p className="font-body text-sm text-[var(--ink-soft)]">
            Le paiement sera disponible une fois les étapes obligatoires soumises.
          </p>
        </div>
      ) : null}
      <p className="mt-6 font-body text-xs text-[var(--ink-muted)]">Vous pouvez fermer cette page.</p>
    </div>
  )
}
