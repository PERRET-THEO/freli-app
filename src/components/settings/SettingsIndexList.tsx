import { Link } from 'react-router-dom'
import { ChevronRight, LifeBuoy, LogOut } from 'lucide-react'
import {
  SETTINGS_PAGE_GROUPS,
  SETTINGS_PAGES,
  type SettingsPageId,
} from '../../lib/settingsDraft'
import { DirtyDot } from './SettingsNav'
import { SETTINGS_PAGE_ICONS, settingsPagePath } from './settingsPages'

type SettingsIndexListProps = {
  agencyName: string
  logoUrl: string | null
  brandColor: string
  /** Résumé court affiché à droite de chaque ligne (ex. « 48 h · 3 max »). */
  summaries: Partial<Record<SettingsPageId, string>>
  dirtyIds: SettingsPageId[]
  supportHref: string
  onLogout: () => void
}

const rowClass =
  'flex min-h-[3.25rem] w-full items-center gap-3 px-4 py-2.5 text-left font-body transition active:bg-[color:color-mix(in_srgb,var(--ink)_6%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent)]'

/** Accueil des paramètres sur mobile : liste groupée façon réglages iOS. */
export function SettingsIndexList({
  agencyName,
  logoUrl,
  brandColor,
  summaries,
  dirtyIds,
  supportHref,
  onLogout,
}: SettingsIndexListProps) {
  const name = agencyName.trim() || 'Mon agence'
  return (
    <div className="space-y-6 lg:hidden">
      <Link
        to={settingsPagePath('agence')}
        className={`${rowClass} min-h-[4.5rem] rounded-[var(--radius-md)] bg-[var(--white)] shadow-[0_1px_3px_rgba(13,15,20,0.06),0_0_0_1px_rgba(13,15,20,0.04)]`}
      >
        {logoUrl ? (
          <img
            src={logoUrl}
            alt=""
            className="h-12 w-12 shrink-0 rounded-full border border-[var(--border)] bg-[var(--white)] object-contain"
          />
        ) : (
          <span
            aria-hidden
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-display text-base font-bold text-[var(--white)]"
            style={{ backgroundColor: brandColor }}
          >
            {name.slice(0, 2).toUpperCase()}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-semibold text-[var(--ink)]">{name}</span>
          <span className="block text-sm text-[var(--ink-muted)]">Nom, logo et coordonnées</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-muted)]" aria-hidden />
      </Link>

      {SETTINGS_PAGE_GROUPS.map((group) => (
        <section key={group} aria-label={group}>
          <h2 className="mb-1.5 px-4 text-sm font-body font-medium text-[var(--ink-muted)]">{group}</h2>
          <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[var(--radius-md)] bg-[var(--white)] shadow-[0_1px_3px_rgba(13,15,20,0.06),0_0_0_1px_rgba(13,15,20,0.04)]">
            {SETTINGS_PAGES.filter((page) => page.group === group).map((page) => {
              const Icon = SETTINGS_PAGE_ICONS[page.id]
              const summary = summaries[page.id]
              return (
                <li key={page.id}>
                  <Link to={settingsPagePath(page.id)} className={rowClass}>
                    <Icon className="h-5 w-5 shrink-0 text-[var(--ink-soft)]" strokeWidth={1.75} aria-hidden />
                    <span className="min-w-0 flex-1 text-base text-[var(--ink)]">{page.label}</span>
                    {dirtyIds.includes(page.id) ? <DirtyDot /> : null}
                    {summary ? (
                      <span className="max-w-[45%] truncate text-sm text-[var(--ink-muted)]">{summary}</span>
                    ) : null}
                    <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-muted)]" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      <section aria-label="Aide et session">
        <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-[var(--radius-md)] bg-[var(--white)] shadow-[0_1px_3px_rgba(13,15,20,0.06),0_0_0_1px_rgba(13,15,20,0.04)]">
          <li>
            <a href={supportHref} className={rowClass}>
              <LifeBuoy className="h-5 w-5 shrink-0 text-[var(--ink-soft)]" strokeWidth={1.75} aria-hidden />
              <span className="flex-1 text-base text-[var(--ink)]">Aide et support</span>
              <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ink-muted)]" aria-hidden />
            </a>
          </li>
          <li>
            <button type="button" onClick={onLogout} className={rowClass}>
              <LogOut className="h-5 w-5 shrink-0 text-[var(--danger)]" strokeWidth={1.75} aria-hidden />
              <span className="flex-1 text-base text-[var(--danger)]">Se déconnecter</span>
            </button>
          </li>
        </ul>
        <p className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 px-4 text-sm font-body text-[var(--ink-muted)]">
          <Link to="/confidentialite" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
            Confidentialité
          </Link>
          <Link
            to="/conditions-utilisation"
            className="inline-flex min-h-11 items-center underline-offset-2 hover:underline"
          >
            Conditions d’utilisation
          </Link>
        </p>
      </section>
    </div>
  )
}
