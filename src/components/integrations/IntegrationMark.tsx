import { Webhook } from 'lucide-react'

type IntegrationKind = 'stripe' | 'google-drive' | 'webhooks'

// Sans cadre : le logo seul, dans une zone fixe pour garder les titres alignés.
const TILE_CLASS = 'flex h-11 w-14 shrink-0 items-center justify-center'

/**
 * Logo du service en tête de chaque section d'intégration.
 * Décoratif : le titre de la section nomme déjà le service.
 */
export function IntegrationMark({ kind }: { kind: IntegrationKind }) {
  return (
    <span aria-hidden="true" className={TILE_CLASS}>
      {kind === 'stripe' && (
        // Wordmark officiel « Blurple » du kit Stripe, prévu pour les fonds clairs.
        <img src="/logos/stripe-blurple.svg" alt="" width={48} height={20} className="h-5 w-auto" />
      )}
      {kind === 'google-drive' && (
        <img src="/logos/google-drive.svg" alt="" width={32} height={32} className="h-8 w-8" />
      )}
      {kind === 'webhooks' && <Webhook size={22} strokeWidth={1.75} className="text-[var(--accent)]" />}
    </span>
  )
}
