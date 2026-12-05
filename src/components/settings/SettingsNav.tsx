import { Link } from 'react-router-dom'
import {
  SETTINGS_PAGE_GROUPS,
  SETTINGS_PAGES,
  type SettingsPageId,
} from '../../lib/settingsDraft'
import { SETTINGS_PAGE_ICONS, settingsPagePath } from './settingsPages'

export function DirtyDot() {
  return (
    <>
      <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden />
      <span className="sr-only"> (modifications non enregistrées)</span>
    </>
  )
}

type SettingsNavProps = {
  activeId: SettingsPageId
  /** Pages qui ont des modifications non enregistrées. */
  dirtyIds?: SettingsPageId[]
}

/** Menu des pages de réglages (ordinateur), groupé comme la liste mobile. */
export function SettingsNav({ activeId, dirtyIds = [] }: SettingsNavProps) {
  return (
    <nav aria-label="Pages des paramètres" className="hidden lg:block">
      {SETTINGS_PAGE_GROUPS.map((group) => (
        <div key={group} className="mb-5 last:mb-0">
          <p className="mb-1 px-3 text-sm font-body font-medium text-[var(--ink-muted)]">{group}</p>
          <ul className="space-y-0.5">
            {SETTINGS_PAGES.filter((page) => page.group === group).map((page) => {
              const Icon = SETTINGS_PAGE_ICONS[page.id]
              const active = page.id === activeId
              return (
                <li key={page.id}>
                  <Link
                    to={settingsPagePath(page.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-10 items-center gap-2.5 rounded-[var(--radius-sm)] px-3 text-sm font-body transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${
                      active
                        ? 'bg-[var(--white)] font-medium text-[var(--ink)] shadow-[0_1px_3px_rgba(13,15,20,0.08),0_0_0_1px_rgba(13,15,20,0.04)]'
                        : 'text-[var(--ink-soft)] hover:bg-[color:color-mix(in_srgb,var(--ink)_5%,transparent)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${active ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'}`}
                      strokeWidth={1.75}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1 truncate">{page.label}</span>
                    {dirtyIds.includes(page.id) ? <DirtyDot /> : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}
