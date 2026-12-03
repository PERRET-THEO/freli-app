import { Input } from '../ui'
import type { DraftChecklistItem } from '../../lib/checklist'
import {
  FIELD_PLACEHOLDERS,
  formatChoiceOptions,
  isValidHttpUrl,
  normalizePlaceholderInput,
  parseChoiceOptions,
  PLACEHOLDER_MAX_LENGTH,
} from '../../lib/checklistFields'
import { formatEuro } from '../../lib/payments'
import { isFreliPortalUrl } from '../../lib/scheduleEmbed'

const PLACEHOLDER_TYPES = new Set(['text', 'email', 'phone', 'url', 'file'])

type FieldItemConfigProps = {
  item: DraftChecklistItem
  priceEur: number | null
  onChange: (patch: Partial<DraftChecklistItem>) => void
}

const hintCls = 'mt-1 text-xs font-body text-[var(--ink-muted)]'
const warnCls = 'mt-1 text-xs font-body text-[var(--amber-ink)]'

/** Configuration des étapes non contractuelles qui en demandent une. */
export function FieldItemConfig({ item, priceEur, onChange }: FieldItemConfigProps) {
  if (item.type === 'choice') {
    const options = item.choiceOptions ?? []
    return (
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <label className="text-xs font-body font-medium text-[var(--ink-soft)]">
          Options proposées — une par ligne
        </label>
        <textarea
          rows={3}
          value={formatChoiceOptions(options)}
          onChange={(event) =>
            onChange({ choiceOptions: parseChoiceOptions(event.target.value) })
          }
          placeholder={'Oui\nNon\nÀ définir'}
          className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] px-3 py-2 text-xs font-body text-[var(--ink)] placeholder-[var(--ink-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        {options.filter((option) => option.trim()).length < 2 ? (
          <p className={warnCls}>Ajoutez au moins deux options.</p>
        ) : (
          <p className={hintCls}>
            {options.length} option{options.length > 1 ? 's' : ''} — le client en choisit une.
          </p>
        )}
      </div>
    )
  }

  if (item.type === 'schedule') {
    const scheduleUrl = item.scheduleUrl ?? ''
    return (
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <label className="text-xs font-body font-medium text-[var(--ink-soft)]">
          Lien de réservation (Calendly ou Cal.com recommandé)
        </label>
        <Input
          className="mt-1.5"
          value={scheduleUrl}
          placeholder="https://calendly.com/mon-agence/kickoff"
          onChange={(event) => onChange({ scheduleUrl: event.target.value })}
        />
        {scheduleUrl.trim() && !isValidHttpUrl(scheduleUrl) ? (
          <p className={warnCls}>Lien invalide.</p>
        ) : scheduleUrl.trim() && isFreliPortalUrl(scheduleUrl) ? (
          <p className={warnCls}>
            Ceci est le lien du portail Freli. Collez plutôt votre lien Calendly
            (ex. https://calendly.com/votre-nom/kickoff).
          </p>
        ) : (
          <p className={hintCls}>
            Avec Calendly ou Cal.com, le calendrier s&apos;affiche directement dans le
            portail client. Les autres liens s&apos;ouvrent dans un nouvel onglet.
          </p>
        )}
      </div>
    )
  }

  if (item.type === 'payment') {
    return (
      <div className="mt-3 border-t border-[var(--border)] pt-3 space-y-2">
        {priceEur && priceEur > 0 ? (
          <p className={hintCls}>
            Le client règle {formatEuro(priceEur)} à cette étape, via Stripe. Une seule étape de paiement
            par projet.
          </p>
        ) : (
          <p className={warnCls}>
            Renseignez le prix du projet pour utiliser une étape de paiement.
          </p>
        )}
        <p className={hintCls}>
          Déblocage basé sur les étapes précédentes <strong>soumises</strong> (contrat signé
          inclus), pas sur la validation agence. Une fois débloqué, le paiement reste accessible
          même en cas de correction.
        </p>
      </div>
    )
  }

  if (item.type === 'credentials') {
    return (
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <label className="flex cursor-pointer items-start gap-2 text-xs font-body text-[var(--ink-soft)]">
          <input
            type="checkbox"
            className="mt-0.5 accent-[var(--accent)]"
            checked={Boolean(item.eraseSecretOnApprove)}
            onChange={(event) => onChange({ eraseSecretOnApprove: event.target.checked })}
          />
          <span>
            Effacer le secret après validation
            <span className={`block ${hintCls}`}>
              Une fois validé, le secret n’est plus consultable (recommandé pour les accès
              temporaires).
            </span>
          </span>
        </label>
      </div>
    )
  }

  if (PLACEHOLDER_TYPES.has(item.type)) {
    const typeDefault = FIELD_PLACEHOLDERS[item.type] ?? ''
    return (
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <label className="text-xs font-body font-medium text-[var(--ink-soft)]">
          Texte indicatif / aide (optionnel)
        </label>
        <Input
          className="mt-1.5"
          value={item.placeholder ?? ''}
          maxLength={PLACEHOLDER_MAX_LENGTH}
          placeholder={typeDefault}
          onChange={(event) => {
            const raw = event.target.value.slice(0, PLACEHOLDER_MAX_LENGTH)
            onChange({ placeholder: raw.length ? raw : undefined })
          }}
          onBlur={() => {
            const normalized = normalizePlaceholderInput(item.placeholder ?? '')
            if (normalized !== item.placeholder) onChange({ placeholder: normalized })
          }}
        />
        <p className={hintCls}>
          Affiché dans le portail client. Max {PLACEHOLDER_MAX_LENGTH} caractères.
          {typeDefault ? ` Défaut du type : « ${typeDefault} ».` : ''}
        </p>
      </div>
    )
  }

  return null
}
