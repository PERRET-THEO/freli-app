import {
  Building2,
  CreditCard,
  MailCheck,
  Palette,
  Scale,
  Sparkles,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { SettingsPageId } from '../../lib/settingsDraft'

export const SETTINGS_PAGE_ICONS: Record<SettingsPageId, LucideIcon> = {
  agence: Building2,
  legal: Scale,
  equipe: UsersRound,
  portail: Palette,
  relances: MailCheck,
  ia: Sparkles,
  compte: UserRound,
  abonnement: CreditCard,
}

/** Racine des réglages (liste sur mobile, profil de l’agence sur ordinateur). */
export const SETTINGS_ROOT_PATH = '/dashboard/settings'

export function settingsPagePath(id: SettingsPageId): string {
  return `/dashboard/settings/${id}`
}
