import { CircleAlert } from 'lucide-react'

type SettingsSaveBarProps = {
  summary: string
  /** Champs à corriger avant d'enregistrer (validation locale). */
  invalidCount: number
  /** Échec renvoyé par le serveur. */
  error: string | null
  saving: boolean
  onSave: () => void
  onDiscard: () => void
  onShowFirstError: () => void
}

/**
 * Barre unique des réglages non enregistrés : fixe juste au-dessus de la barre de navigation
 * sur mobile, collée en bas de la colonne des sections sur ordinateur.
 */
export function SettingsSaveBar({
  summary,
  invalidCount,
  error,
  saving,
  onSave,
  onDiscard,
  onShowFirstError,
}: SettingsSaveBarProps) {
  const problem =
    error ??
    (invalidCount > 0
      ? `${invalidCount} champ${invalidCount > 1 ? 's' : ''} à corriger avant d’enregistrer`
      : null)

  return (
    <>
      {/* Mobile : la barre est fixe au-dessus de la navigation ; cet espace garde la fin de page lisible. */}
      <div aria-hidden className="h-32 md:hidden" />
      <div
        role="region"
        aria-label="Modifications non enregistrées"
        data-mobile-dock
        data-settings-savebar
        className="fixed inset-x-3 bottom-[calc(var(--mobile-nav-height,4.125rem)+0.5rem)] z-30 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-200 md:sticky md:inset-x-auto md:bottom-3"
      >
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] bg-[var(--ink)] px-4 py-3 text-[var(--white)] shadow-[0_12px_32px_-8px_rgba(13,15,20,0.45),0_2px_6px_rgba(13,15,20,0.18)] sm:flex-row sm:items-center sm:gap-4">
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="text-sm font-body font-medium">{summary}</p>
            {problem ? (
              <p className="mt-0.5 flex items-start gap-1.5 text-sm font-body text-[#ffb4a8]">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  {problem}
                  {invalidCount > 0 && !error ? (
                    <>
                      {' · '}
                      <button
                        type="button"
                        onClick={onShowFirstError}
                        className="font-medium underline underline-offset-2 hover:text-[var(--white)]"
                      >
                        Afficher
                      </button>
                    </>
                  ) : null}
                </span>
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={onDiscard}
              disabled={saving}
              className="inline-flex flex-1 items-center justify-center rounded-[var(--radius-sm)] px-4 py-2.5 text-sm font-body font-medium text-[color:rgba(255,255,255,0.82)] transition hover:bg-[color:rgba(255,255,255,0.08)] hover:text-[var(--white)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--white)] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="inline-flex flex-1 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-5 py-2.5 text-sm font-body font-medium text-[var(--white)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--white)] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
            >
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
