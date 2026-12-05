import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { BrandColorPicker } from './BrandColorPicker'
import { SettingsSection } from './SettingsSection'
import { Field, Input, Textarea } from '../ui'
import {
  DEFAULT_PORTAL_WELCOME,
  insertWelcomeVariable,
  PORTAL_WELCOME_VARIABLES,
} from '../../lib/portalWelcomeTemplate'

export type PortalFieldErrors = Partial<Record<'portfolioUrl', string>>

type PortalBrandingPanelProps = {
  tagline: string
  onTaglineChange: (value: string) => void
  welcomeMessage: string
  onWelcomeMessageChange: (value: string) => void
  brandColor: string
  onBrandColorChange: (value: string) => void
  portfolioUrl: string
  onPortfolioUrlChange: (value: string) => void
  portfolioLabel: string
  onPortfolioLabelChange: (value: string) => void
  helpTitle: string
  onHelpTitleChange: (value: string) => void
  helpText: string
  onHelpTextChange: (value: string) => void
  /** Adresse de la page Profil de l'agence (coordonnées reprises dans le bloc d'aide). */
  agencyPagePath: string
  errors?: PortalFieldErrors
}

/** Réglages du portail client, en blocs courts ; l'aperçu est affiché à côté par la page. */
export function PortalBrandingPanel({
  tagline,
  onTaglineChange,
  welcomeMessage,
  onWelcomeMessageChange,
  brandColor,
  onBrandColorChange,
  portfolioUrl,
  onPortfolioUrlChange,
  portfolioLabel,
  onPortfolioLabelChange,
  helpTitle,
  onHelpTitleChange,
  helpText,
  onHelpTextChange,
  agencyPagePath,
  errors = {},
}: PortalBrandingPanelProps) {
  const welcomeTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  const insertVariable = (token: string) => {
    const el = welcomeTextareaRef.current
    const cursor = el?.selectionStart ?? welcomeMessage.length
    onWelcomeMessageChange(insertWelcomeVariable(welcomeMessage, token, cursor))
    requestAnimationFrame(() => {
      if (!el) return
      const next = cursor + token.length
      el.focus()
      el.setSelectionRange(next, next)
    })
  }

  return (
    <div className="space-y-4">
      <SettingsSection title="Apparence">
        <BrandColorPicker value={brandColor} onChange={onBrandColorChange} />
      </SettingsSection>

      <SettingsSection title="Accueil" description="Le premier écran que voit votre client.">
        <div className="space-y-4">
          <Field label="Sous-titre" optional hint="Affiché sous le nom de l’agence.">
            {({ invalid, ...control }) => (
              <Input
                {...control}
                invalid={invalid}
                placeholder="Ex. Studio créatif à Paris"
                value={tagline}
                onChange={(event) => onTaglineChange(event.target.value)}
              />
            )}
          </Field>
          <Field
            label="Message d’accueil"
            optional
            hint="Laissez vide pour le message par défaut. Les retours à la ligne sont conservés. Valeur de repli si l’info manque : {{client.entreprise|votre entreprise}}."
          >
            {({ invalid, ...control }) => (
              <>
                <Textarea
                  {...control}
                  invalid={invalid}
                  ref={welcomeTextareaRef}
                  value={welcomeMessage}
                  onChange={(event) => onWelcomeMessageChange(event.target.value)}
                  placeholder={DEFAULT_PORTAL_WELCOME}
                  rows={4}
                />
                <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Insérer une information personnalisée">
                  {PORTAL_WELCOME_VARIABLES.map((variable) => (
                    <button
                      key={variable.key}
                      type="button"
                      onClick={() => insertVariable(variable.token)}
                      className="inline-flex min-h-9 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--white)] px-3 text-sm font-body text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      {variable.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </Field>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Bouton portfolio"
        description="Un lien vers vos réalisations, à côté du bouton « Commencer »."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Adresse du portfolio" optional error={errors.portfolioUrl}>
            {({ invalid, ...control }) => (
              <Input
                {...control}
                invalid={invalid}
                type="url"
                inputMode="url"
                placeholder="https://…"
                value={portfolioUrl}
                onChange={(event) => onPortfolioUrlChange(event.target.value)}
              />
            )}
          </Field>
          <Field label="Texte du bouton" optional>
            {({ invalid, ...control }) => (
              <Input
                {...control}
                invalid={invalid}
                placeholder="Voir nos réalisations"
                value={portfolioLabel}
                onChange={(event) => onPortfolioLabelChange(event.target.value)}
              />
            )}
          </Field>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Bloc d’aide"
        description={
          <>
            En bas du portail. L’email, le téléphone et les horaires viennent de votre{' '}
            <Link to={agencyPagePath} className="font-medium text-[var(--accent)] underline-offset-2 hover:underline">
              profil d’agence
            </Link>
            .
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Titre">
            {({ invalid, ...control }) => (
              <Input
                {...control}
                invalid={invalid}
                value={helpTitle}
                onChange={(event) => onHelpTitleChange(event.target.value)}
              />
            )}
          </Field>
          <Field label="Texte d’accompagnement" optional>
            {({ invalid, ...control }) => (
              <Textarea
                {...control}
                invalid={invalid}
                value={helpText}
                onChange={(event) => onHelpTextChange(event.target.value)}
                rows={2}
              />
            )}
          </Field>
        </div>
      </SettingsSection>
    </div>
  )
}
