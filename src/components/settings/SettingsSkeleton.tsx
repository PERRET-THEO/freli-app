import type { SettingsPage } from '../../lib/settingsDraft'
import { Card } from '../ui'
import { SettingsPageHeader, SettingsRootTitle } from './SettingsSection'
import { SETTINGS_ROOT_PATH } from './settingsPages'

function Block({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-[var(--radius-sm)] bg-[var(--surface-warm)] ${className}`} />
}

/** Même gabarit que la page chargée : les titres restent à leur place quand le contenu arrive. */
export function SettingsSkeleton({ page }: { page?: SettingsPage | null }) {
  return (
    <div className="grid gap-8 lg:grid-cols-[220px_minmax(0,1fr)]" aria-busy="true" aria-label="Chargement des paramètres">
      <div className="hidden lg:block">
        <SettingsRootTitle />
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, index) => (
            <Block key={index} className="h-10 w-full" />
          ))}
        </div>
      </div>
      <div className="max-w-3xl">
        {page ? (
          <SettingsPageHeader title={page.label} description={page.description} backTo={SETTINGS_ROOT_PATH} />
        ) : null}
        <div className="space-y-4">
          <Card>
            <Block className="h-6 w-40" />
            <Block className="mt-5 h-12 w-full" />
            <Block className="mt-4 h-12 w-full" />
          </Card>
          <Card>
            <Block className="h-6 w-40" />
            <Block className="mt-5 h-12 w-full" />
            <Block className="mt-4 h-24 w-full" />
          </Card>
        </div>
      </div>
    </div>
  )
}
