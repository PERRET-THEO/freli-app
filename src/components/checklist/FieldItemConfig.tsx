import { useId, useState } from 'react'
import { Button, Input } from '../ui'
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
import { bookingUrlError, saveAgencyBookingUrl } from '../../lib/agencyBookingUrl'
import { abbreviateBookingUrl, isFreliPortalUrl } from '../../lib/scheduleEmbed'

const PLACEHOLDER_TYPES = new Set(['text', 'email', 'phone', 'url', 'file'])

type ScheduleDefaultProps = {
  /** Lien de rendez-vous par défaut de l'agence (agencies.booking_url). */
  defaultScheduleUrl?: string | null
  /** false tant que la base ne connaît pas encore `agencies.booking_url`. */
  defaultScheduleUrlSupported?: boolean
  onDefaultScheduleUrlSaved?: (url: string) => void
  agencyId?: string
  /** Formulation : « pour ce projet » ou « pour ce modèle ». */
  context?: 'project' | 'template'
}

type FieldItemConfigProps = ScheduleDefaultProps & {
  item: DraftChecklistItem
  priceEur: number | null
  onChange: (patch: Partial<DraftChecklistItem>) => void
}

const hintCls = 'mt-1 text-xs font-body text-[var(--ink-muted)]'
const warnCls = 'mt-1 text-xs font-body text-[var(--amber-ink)]'
const textButtonCls =
  'rounded-sm text-xs font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]'
const SETTINGS_AGENCY_PATH = '/dashboard/settings/agence'

type ScheduleUrlConfigProps = ScheduleDefaultProps & {
  item: DraftChecklistItem
  onChange: (patch: Partial<DraftChecklistItem>) => void
}

/**
 * Lien de réservation d'une étape « Prise de rendez-vous ». Lien vide = lien
 * par défaut de l'agence, résolu à l'ouverture du portail ; un lien saisi ici
 * surcharge ce défaut pour ce projet (ou ce modèle) uniquement.
 */
function ScheduleUrlConfig({
  item,
  onChange,
  defaultScheduleUrl,
  defaultScheduleUrlSupported = false,
  onDefaultScheduleUrlSaved,
  agencyId,
  context = 'project',
}: ScheduleUrlConfigProps) {
  const inputId = useId()
  const hintId = useId()
  const [overrideOpen, setOverrideOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  const scheduleUrl = item.scheduleUrl ?? ''
  const defaultUrl = defaultScheduleUrl?.trim() || null
  const scope = context === 'template' ? 'ce modèle' : 'ce projet'
  const showField = !defaultUrl || overrideOpen || Boolean(scheduleUrl.trim())

  const manageLink = (
    <a href={SETTINGS_AGENCY_PATH} target="_blank" rel="noreferrer" className={textButtonCls}>
      Gérer dans Paramètres
    </a>
  )

  if (!showField && defaultUrl) {
    return (
      <div className="mt-3 border-t border-[var(--border)] pt-3">
        <p className="text-xs font-body font-medium text-[var(--ink-soft)]">
          Lien de rendez-vous : votre lien par défaut
        </p>
        <p
          className="mt-1 truncate text-xs font-body text-[var(--ink)]"
          title={defaultUrl}
        >
          {abbreviateBookingUrl(defaultUrl)}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button type="button" className={textButtonCls} onClick={() => setOverrideOpen(true)}>
            Utiliser un autre lien pour {scope}
          </button>
          {manageLink}
        </div>
      </div>
    )
  }

  const canSaveAsDefault =
    !defaultUrl &&
    defaultScheduleUrlSupported &&
    Boolean(agencyId) &&
    Boolean(scheduleUrl.trim()) &&
    bookingUrlError(scheduleUrl) === null

  const saveAsDefault = async () => {
    if (!agencyId || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await saveAgencyBookingUrl(agencyId, scheduleUrl)
      onDefaultScheduleUrlSaved?.(saved)
      // L'étape suit désormais le lien par défaut de l'agence.
      onChange({ scheduleUrl: '' })
      setOverrideOpen(false)
    } catch (reason) {
      setSaveError(
        reason instanceof Error ? reason.message : 'Impossible d’enregistrer le lien par défaut.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3 border-t border-[var(--border)] pt-3">
      <label htmlFor={inputId} className="text-xs font-body font-medium text-[var(--ink-soft)]">
        Lien de réservation{defaultUrl ? ` pour ${scope}` : ''}
      </label>
      <Input
        id={inputId}
        className="mt-1.5"
        value={scheduleUrl}
        placeholder="https://calendly.com/mon-agence/kickoff"
        aria-describedby={hintId}
        onChange={(event) => {
          setSaveError(null)
          onChange({ scheduleUrl: event.target.value })
        }}
      />
      <div id={hintId}>
        {scheduleUrl.trim() && !isValidHttpUrl(scheduleUrl) ? (
          <p className={warnCls}>Lien invalide.</p>
        ) : scheduleUrl.trim() && isFreliPortalUrl(scheduleUrl) ? (
          <p className={warnCls}>
            Ceci est le lien du portail Freli. Collez plutôt votre lien Calendly
            (ex. https://calendly.com/votre-nom/kickoff).
          </p>
        ) : (
          <p className={hintCls}>
            Calendly ou Cal.com recommandés : le calendrier s’affiche directement dans le
            portail client. Les autres liens s’ouvrent dans un nouvel onglet.
          </p>
        )}
      </div>

      {canSaveAsDefault ? (
        <div className="mt-2">
          <Button
            variant="secondary"
            onClick={() => void saveAsDefault()}
            disabled={saving}
          >
            {saving ? 'Enregistrement…' : 'Enregistrer comme lien par défaut'}
          </Button>
          <p className={hintCls}>
            Vos prochaines étapes de rendez-vous l’utiliseront automatiquement.
          </p>
        </div>
      ) : null}
      {saveError ? (
        <p role="alert" className="mt-1 text-xs font-body text-[var(--danger)]">
          {saveError}
        </p>
      ) : null}

      {defaultUrl ? (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
          <button
            type="button"
            className={textButtonCls}
            onClick={() => {
              onChange({ scheduleUrl: '' })
              setOverrideOpen(false)
            }}
          >
            Revenir au lien par défaut
          </button>
          {manageLink}
        </div>
      ) : null}
    </div>
  )
}

/** Configuration des étapes non contractuelles qui en demandent une. */
export function FieldItemConfig({ item, priceEur, onChange, ...scheduleProps }: FieldItemConfigProps) {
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
    return <ScheduleUrlConfig item={item} onChange={onChange} {...scheduleProps} />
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
