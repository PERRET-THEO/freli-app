import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '../ui'

type SettingsSectionProps = {
  title: string
  description?: ReactNode
  children: ReactNode
  /** Action discrète à droite du titre (lien, bouton secondaire). */
  action?: ReactNode
  className?: string
}

/** Bloc d'une page de réglages : un titre, une phrase d'aide facultative, les champs. */
export function SettingsSection({ title, description, children, action, className = '' }: SettingsSectionProps) {
  return (
    <Card className={className}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        {/* Base de 16rem : sur mobile, l'action passe sous le titre au lieu d'écraser la description. */}
        <div className="min-w-0 flex-[1_1_16rem]">
          <h2 className="font-display text-lg font-semibold text-[var(--ink)]">{title}</h2>
          {description ? (
            <p className="mt-1 max-w-prose text-sm font-body text-[var(--ink-muted)]">{description}</p>
          ) : null}
        </div>
        {action}
      </div>
      <div className="mt-5">{children}</div>
    </Card>
  )
}

type SettingsPageHeaderProps = {
  title: string
  description: string
  /** Lien de retour vers la liste (mobile uniquement). */
  backTo: string
  action?: ReactNode
  /** h1 quand la mise en page n'affiche pas déjà « Paramètres » (sous-page sur mobile). */
  level?: 1 | 2
}

/**
 * En-tête fixe des réglages : reste collé en haut pendant le défilement.
 * Les marges négatives reprennent le retrait de <main> (haut, côtés) pour que le
 * fond masque le contenu qui passe dessous, sans décaler le titre à l'affichage.
 * Sur mobile, <main> défile et l'accroche se fait sous son retrait : d'où le top négatif.
 */
const STICKY_SETTINGS_HEADER =
  'sticky -top-[max(1.5rem,var(--safe-top))] z-20 -mx-4 -mt-[max(1.5rem,var(--safe-top))] bg-[var(--surface)] px-4 pb-4 pt-[max(1.5rem,var(--safe-top))] sm:-mx-8 sm:px-8 md:top-0 md:-mt-8 md:pt-8 lg:mx-0 lg:px-0'

export function SettingsPageHeader({ title, description, backTo, action, level = 2 }: SettingsPageHeaderProps) {
  const Heading = level === 1 ? 'h1' : 'h2'
  return (
    <div data-settings-header className={STICKY_SETTINGS_HEADER}>
      <BackToSettings to={backTo} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Heading className="font-display text-2xl font-semibold text-[var(--ink)] lg:pt-1">{title}</Heading>
          <p className="mt-1 text-sm font-body text-[var(--ink-muted)]">{description}</p>
        </div>
        {action}
      </div>
    </div>
  )
}

/** Titre « Paramètres » au-dessus du menu (ordinateur). */
export function SettingsRootTitle() {
  return (
    <h1 className="mb-6 font-display text-3xl font-bold tracking-tight text-[var(--ink)]">Paramètres</h1>
  )
}

/** En-tête fixe de la liste des réglages (mobile). */
export function SettingsRootHeader() {
  return (
    <div data-settings-header className={STICKY_SETTINGS_HEADER}>
      <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)]">Paramètres</h1>
    </div>
  )
}

function BackToSettings({ to }: { to: string }) {
  return (
    <Link
      to={to}
      className="-ml-2 mb-2 inline-flex min-h-11 items-center gap-1 rounded-[var(--radius-sm)] px-2 text-sm font-body font-medium text-[var(--accent)] lg:hidden"
    >
      <ChevronLeft className="h-4 w-4" aria-hidden />
      Paramètres
    </Link>
  )
}
