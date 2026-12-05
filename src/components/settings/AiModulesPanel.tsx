import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { AI_CREDITS_EXHAUSTED_MESSAGE, FRELI_AI_ADDON } from '../../lib/billing/entitlements'
import { SwitchRow } from '../ui'
import { SettingsSection } from './SettingsSection'

export type AiModuleFlags = {
  extraction: boolean
  contracts: boolean
}

type AiModulesPanelProps = {
  flags: AiModuleFlags
  onFlagsChange: (flags: AiModuleFlags) => void
  aiAddonActive: boolean
  creditsBalance: number | null
  creditsLoading?: boolean
  /** État du module « Relances intelligentes », réglé sur la page Relances. */
  remindersAiEnabled: boolean
  remindersPath: string
  subscriptionPath: string
  clausesPath: string
}

const linkRow =
  'flex min-h-12 items-center justify-between gap-3 rounded-[var(--radius-sm)] text-sm font-body transition hover:text-[var(--accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export function AiModulesPanel({
  flags,
  onFlagsChange,
  aiAddonActive,
  creditsBalance,
  creditsLoading,
  remindersAiEnabled,
  remindersPath,
  subscriptionPath,
  clausesPath,
}: AiModulesPanelProps) {
  const locked = !aiAddonActive
  const creditsLabel = creditsLoading
    ? 'Chargement…'
    : creditsBalance == null
      ? '—'
      : `${creditsBalance} sur ${FRELI_AI_ADDON.includedCreditsPerMonth} crédits restants ce mois-ci`

  return (
    <div className="space-y-4">
      {locked ? (
        <SettingsSection
          title="Option Modules IA"
          description={`Non incluse dans votre abonnement. ${FRELI_AI_ADDON.monthlyLabelHt} par mois, ${FRELI_AI_ADDON.includedCreditsPerMonth} crédits inclus.`}
        >
          <Link
            to={subscriptionPath}
            className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-5 text-sm font-body font-medium text-[var(--white)] transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          >
            Ajouter l’option IA
          </Link>
        </SettingsSection>
      ) : null}

      <SettingsSection
        title="Modules"
        description="Chaque module s’active séparément. Les informations lues et les contrats rédigés restent à valider par vous."
        action={
          locked ? null : (
            <Link
              to={subscriptionPath}
              className="inline-flex min-h-11 items-center text-sm font-body text-[var(--ink-muted)] underline-offset-2 hover:text-[var(--ink)] hover:underline"
            >
              {creditsLabel}
            </Link>
          )
        }
      >
        {!locked && !creditsLoading && creditsBalance === 0 ? (
          <p role="status" className="mb-4 rounded-[var(--radius-sm)] bg-[var(--amber-soft)] px-3 py-2.5 text-sm font-body text-[var(--amber-ink)]">
            {AI_CREDITS_EXHAUSTED_MESSAGE}
          </p>
        ) : null}
        <div className="divide-y divide-[var(--border)]">
          <div className="pb-4">
            <SwitchRow
              label="Lecture des documents"
              description="Les pièces envoyées par vos clients (pièce d’identité, Kbis, RIB) sont lues et les informations vous sont proposées, à valider."
              checked={!locked && flags.extraction}
              onChange={(value) => onFlagsChange({ ...flags, extraction: value })}
              disabled={locked}
            />
          </div>
          <div className="py-4">
            <SwitchRow
              label="Rédaction de contrats"
              description="Décrivez le projet : Freli propose un premier contrat à relire, à partir de vos clauses."
              checked={!locked && flags.contracts}
              onChange={(value) => onFlagsChange({ ...flags, contracts: value })}
              disabled={locked}
            >
              {!locked ? (
                <Link to={clausesPath} className={`${linkRow} mt-1 inline-flex text-[var(--accent)]`}>
                  Gérer ma bibliothèque de clauses
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </Link>
              ) : null}
            </SwitchRow>
          </div>
          <Link to={remindersPath} className={`${linkRow} pt-4`}>
            <span>
              <span className="block text-base font-medium text-[var(--ink)]">Relances rédigées par l’IA</span>
              <span className="mt-0.5 block text-sm text-[var(--ink-muted)]">
                {remindersAiEnabled && !locked ? 'Activées' : 'Désactivées'} · se règlent dans Relances
              </span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-muted)]" aria-hidden />
          </Link>
        </div>
      </SettingsSection>
    </div>
  )
}
