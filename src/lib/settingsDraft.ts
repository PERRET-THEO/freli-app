import { DEFAULT_BRAND_COLOR, normalizeBrandColor, type AgencyBranding } from './agencyBranding'
import { bookingUrlError, normalizeBookingUrl } from './agencyBookingUrl'
import type { LegalDataSource } from './companyLookup'
import { isValidContactEmail, normalizeContactPhone, parseAgencyPhone } from './contactLinks'
import { isValidPortfolioUrl, normalizePortfolioUrl } from './portfolioUrl'
import { DEFAULT_PORTAL_HELP_TITLE } from './portalWelcomeTemplate'
import { normalizeReminderDelayHours } from './reminderSettings'
import {
  normalizeSmartReminderMax,
  normalizeSmartReminderTone,
  type SmartReminderTone,
} from './smartReminders'

/**
 * Brouillon unique des Paramètres : chaque réglage modifiable, groupé par page.
 * Les pages partagent ce brouillon : on peut passer de l'une à l'autre sans rien perdre,
 * puis tout part en un seul enregistrement (aucune page ne peut en écraser une autre).
 */
export type SettingsDraft = {
  agence: {
    name: string
    contactEmail: string
    contactPhone: string
    availability: string
    bookingUrl: string
  }
  legal: {
    legalForm: string
    addressStreet: string
    addressPostalCode: string
    addressCity: string
    siret: string
    siren: string
    codeNaf: string
    shareCapital: string
    vatNumber: string
    rcsCity: string
    legalSource: LegalDataSource | null
  }
  portail: {
    tagline: string
    welcomeMessage: string
    brandColor: string
    portfolioUrl: string
    portfolioLabel: string
    helpTitle: string
    helpText: string
  }
  relances: {
    autoEnabled: boolean
    delayHours: number
    /** Module « Relances intelligentes » : l'IA rédige le contenu des relances. */
    aiEnabled: boolean
    aiTone: SmartReminderTone
    aiAutoSend: boolean
    aiMax: number
    aiHourStart: number
    aiHourEnd: number
  }
  ia: { extraction: boolean; contracts: boolean }
  compte: { firstName: string }
}

export type SettingsSectionKey = keyof SettingsDraft

/** Identifiant (et adresse) de chaque page des Paramètres. */
export type SettingsPageId =
  | 'agence'
  | 'legal'
  | 'equipe'
  | 'portail'
  | 'relances'
  | 'ia'
  | 'compte'
  | 'abonnement'

export type SettingsPageGroup = 'Agence' | 'Clients & automatisations' | 'Compte'

export type SettingsPage = {
  id: SettingsPageId
  path: string
  label: string
  group: SettingsPageGroup
  description: string
}

/** Ordre du menu ; les pages à brouillon portent le même identifiant que leur section. */
export const SETTINGS_PAGES: SettingsPage[] = [
  {
    id: 'agence',
    path: 'agence',
    label: 'Profil de l’agence',
    group: 'Agence',
    description: 'Nom, logo et coordonnées affichés à vos clients.',
  },
  {
    id: 'legal',
    path: 'legal',
    label: 'Informations légales',
    group: 'Agence',
    description: 'Adresse, SIRET et mentions reprises dans vos contrats, devis et factures.',
  },
  {
    id: 'equipe',
    path: 'equipe',
    label: 'Équipe',
    group: 'Agence',
    description: 'Les personnes qui ont accès à votre espace Freli.',
  },
  {
    id: 'portail',
    path: 'portail',
    label: 'Portail client',
    group: 'Clients & automatisations',
    description: 'L’espace où vos clients complètent les étapes de leur projet.',
  },
  {
    id: 'relances',
    path: 'relances',
    label: 'Relances',
    group: 'Clients & automatisations',
    description: 'Les emails envoyés aux clients dont la checklist n’avance pas.',
  },
  {
    id: 'ia',
    path: 'ia',
    label: 'Modules IA',
    group: 'Clients & automatisations',
    description: 'Lecture des documents et rédaction de contrats.',
  },
  {
    id: 'compte',
    path: 'compte',
    label: 'Mon compte',
    group: 'Compte',
    description: 'Votre prénom, votre mot de passe et la déconnexion.',
  },
  {
    id: 'abonnement',
    path: 'abonnement',
    label: 'Abonnement',
    group: 'Compte',
    description: 'Votre formule Freli, l’option IA et sa consommation.',
  },
]

export const SETTINGS_PAGE_GROUPS: SettingsPageGroup[] = ['Agence', 'Clients & automatisations', 'Compte']

export function findSettingsPage(path: string | null | undefined): SettingsPage | null {
  if (!path) return null
  return SETTINGS_PAGES.find((page) => page.path === path) ?? null
}

/** Ordre d'affichage des pages à brouillon (même ordre que le menu). */
export const SETTINGS_SECTION_ORDER: SettingsSectionKey[] = [
  'agence',
  'legal',
  'portail',
  'relances',
  'ia',
  'compte',
]

export const SETTINGS_SECTION_LABELS: Record<SettingsSectionKey, string> = {
  agence: 'Profil de l’agence',
  legal: 'Informations légales',
  portail: 'Portail client',
  relances: 'Relances',
  ia: 'Modules IA',
  compte: 'Mon compte',
}

/**
 * Phrase d'aide sous la plage d'envoi, alignée sur is_within_paris_send_window :
 * début = fin → toujours ouvert ; début > fin → la plage passe minuit.
 */
export function describeSendWindow(start: number, end: number): string {
  if (start === end) return 'Même heure de début et de fin : les relances partent à toute heure.'
  if (start > end) return `La plage passe minuit : envoi de ${start} h à ${end} h le lendemain.`
  return 'Hors de ces heures, l’envoi est reporté au prochain passage dans la plage.'
}

/** Anciennes ancres (page unique) encore présentes dans des liens et des favoris. */
const LEGACY_ANCHORS: Record<string, SettingsPageId> = {
  'settings-organisation': 'agence',
  'settings-equipe': 'equipe',
  'settings-legal': 'legal',
  'settings-portail': 'portail',
  'settings-relances': 'relances',
  'settings-ia': 'ia',
  'settings-abonnement': 'abonnement',
  'settings-compte': 'compte',
}

export function settingsPageFromLegacyHash(hash: string): SettingsPageId | null {
  return LEGACY_ANCHORS[hash.replace(/^#/, '')] ?? null
}

export function draftFromAgency(row: AgencyBranding | null, firstName: string): SettingsDraft {
  return {
    agence: {
      name: row?.name ?? '',
      contactEmail: row?.contact_email ?? '',
      contactPhone: row?.contact_phone ?? '',
      availability: row?.portal_availability ?? '',
      bookingUrl: row?.booking_url ?? '',
    },
    legal: {
      legalForm: row?.legal_form ?? '',
      addressStreet: row?.address_street ?? '',
      addressPostalCode: row?.address_postal_code ?? '',
      addressCity: row?.address_city ?? '',
      siret: row?.siret ?? '',
      siren: row?.siren ?? '',
      codeNaf: row?.code_naf ?? '',
      shareCapital: row?.share_capital ?? '',
      vatNumber: row?.vat_number ?? '',
      rcsCity: row?.rcs_city ?? '',
      legalSource: (row?.source_donnees_legales as LegalDataSource | null | undefined) ?? null,
    },
    portail: {
      tagline: row?.tagline ?? '',
      welcomeMessage: row?.portal_welcome_message ?? '',
      brandColor: row ? normalizeBrandColor(row.brand_color) : DEFAULT_BRAND_COLOR,
      portfolioUrl: row?.portfolio_url ?? '',
      portfolioLabel: row?.portfolio_label ?? '',
      helpTitle: row?.portal_help_title?.trim() || DEFAULT_PORTAL_HELP_TITLE,
      helpText: row?.portal_help_text ?? '',
    },
    relances: {
      autoEnabled: row?.auto_reminders_enabled !== false,
      delayHours: normalizeReminderDelayHours(row?.auto_reminders_delay_hours),
      aiEnabled: row?.ai_reminders_enabled === true,
      aiTone: normalizeSmartReminderTone(row?.ai_reminder_tone),
      aiAutoSend: row?.ai_reminder_auto_send === true,
      aiMax: normalizeSmartReminderMax(row?.ai_reminder_max_per_project),
      aiHourStart:
        typeof row?.ai_reminder_send_hour_start === 'number' ? row.ai_reminder_send_hour_start : 9,
      aiHourEnd:
        typeof row?.ai_reminder_send_hour_end === 'number' ? row.ai_reminder_send_hour_end : 19,
    },
    ia: {
      extraction: row?.ai_extraction_enabled === true,
      contracts: row?.ai_contracts_enabled === true,
    },
    compte: { firstName },
  }
}

function sameSection<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as Array<keyof T>).every((key) => Object.is(a[key], b[key]))
}

export function dirtySections(
  saved: SettingsDraft,
  draft: SettingsDraft,
  { logoPending = false }: { logoPending?: boolean } = {},
): SettingsSectionKey[] {
  return SETTINGS_SECTION_ORDER.filter(
    (key) =>
      (key === 'agence' && logoPending) ||
      !sameSection(saved[key] as object, draft[key] as object),
  )
}

export function describeDirtySections(sections: SettingsSectionKey[]): string {
  const names = sections.map((key) => SETTINGS_SECTION_LABELS[key]).join(', ')
  const count = sections.length
  return `${count} page${count > 1 ? 's' : ''} modifiée${count > 1 ? 's' : ''} : ${names}`
}

export type SettingsFieldError = {
  section: SettingsSectionKey
  field: string
  message: string
}

export function validateSettingsDraft(
  draft: SettingsDraft,
  { logoError = null }: { logoError?: string | null } = {},
): SettingsFieldError[] {
  const errors: SettingsFieldError[] = []
  const push = (section: SettingsSectionKey, field: string, message: string) =>
    errors.push({ section, field, message })

  if (logoError) push('agence', 'logo', logoError)
  if (!draft.agence.name.trim()) push('agence', 'name', 'Indiquez le nom de votre agence.')

  const email = draft.agence.contactEmail.trim()
  if (email && !isValidContactEmail(email)) {
    push('agence', 'contactEmail', 'Adresse email invalide. Exemple : contact@agence.fr')
  }
  const phone = draft.agence.contactPhone.trim()
  if (phone && !parseAgencyPhone(phone)) {
    push(
      'agence',
      'contactPhone',
      'Numéro invalide. Exemple : 06 12 34 56 78 ou +33 6 12 34 56 78',
    )
  }
  const booking = bookingUrlError(draft.agence.bookingUrl)
  if (booking) push('agence', 'bookingUrl', booking)

  const siret = draft.legal.siret.replace(/\s+/g, '')
  if (siret && !/^\d{14}$/.test(siret)) {
    push('legal', 'siret', 'Le SIRET compte 14 chiffres. Exemple : 123 456 789 00012')
  }

  if (!isValidPortfolioUrl(draft.portail.portfolioUrl)) {
    push('portail', 'portfolioUrl', 'Adresse invalide. Elle doit commencer par https://')
  }

  if (draft.compte.firstName.trim().length > 80) {
    push('compte', 'firstName', 'Le prénom est trop long (80 caractères maximum).')
  }
  return errors
}

/** Colonnes `agencies` à mettre à jour pour les pages modifiées (le prénom vit sur le compte). */
export function buildAgencyUpdate(
  draft: SettingsDraft,
  sections: SettingsSectionKey[],
  {
    aiAddonActive,
    bookingUrlSupported,
    savedBookingUrl,
  }: {
    aiAddonActive: boolean
    bookingUrlSupported: boolean
    /** Lien enregistré au chargement : s'il n'a pas changé, on ne le renvoie pas (il peut avoir
     *  été enregistré entre-temps depuis l'éditeur de checklist, dans un autre onglet). */
    savedBookingUrl?: string
  },
): Record<string, unknown> {
  const update: Record<string, unknown> = {}
  const has = (key: SettingsSectionKey) => sections.includes(key)

  if (has('agence')) {
    const a = draft.agence
    Object.assign(update, {
      name: a.name.trim(),
      contact_email: a.contactEmail.trim() || null,
      contact_phone: normalizeContactPhone(a.contactPhone.trim()),
      portal_availability: a.availability.trim() || null,
    })
    // Colonne ajoutée par une migration : on ne l'envoie que si la base la connaît.
    if (bookingUrlSupported && a.bookingUrl !== savedBookingUrl) {
      update.booking_url = normalizeBookingUrl(a.bookingUrl)
    }
  }
  if (has('legal')) {
    const l = draft.legal
    // Capital et RCS sont masqués pour un auto-entrepreneur : ne pas garder d'anciennes valeurs invisibles.
    const soleTrader = l.legalForm.trim() === 'Auto-entrepreneur'
    Object.assign(update, {
      legal_form: l.legalForm.trim() || null,
      address_street: l.addressStreet.trim() || null,
      address_postal_code: l.addressPostalCode.trim() || null,
      address_city: l.addressCity.trim() || null,
      siret: l.siret.replace(/\s+/g, '') || null,
      siren: l.siren.trim() || null,
      code_naf: l.codeNaf.trim() || null,
      share_capital: soleTrader ? null : l.shareCapital.trim() || null,
      vat_number: l.vatNumber.trim() || null,
      rcs_city: soleTrader ? null : l.rcsCity.trim() || null,
      source_donnees_legales: l.legalSource,
    })
  }
  if (has('portail')) {
    const p = draft.portail
    Object.assign(update, {
      tagline: p.tagline.trim() || null,
      brand_color: normalizeBrandColor(p.brandColor),
      portal_welcome_message: p.welcomeMessage.trim() || null,
      portal_help_title: p.helpTitle.trim() || DEFAULT_PORTAL_HELP_TITLE,
      portal_help_text: p.helpText.trim() || null,
      portfolio_url: normalizePortfolioUrl(p.portfolioUrl),
      portfolio_label: p.portfolioLabel.trim() || null,
    })
  }
  if (has('relances')) {
    const r = draft.relances
    Object.assign(update, {
      auto_reminders_enabled: r.autoEnabled,
      auto_reminders_delay_hours: normalizeReminderDelayHours(r.delayHours),
      ai_reminder_tone: r.aiTone,
      ai_reminder_auto_send: r.aiAutoSend,
      ai_reminder_max_per_project: normalizeSmartReminderMax(r.aiMax),
      ai_reminder_send_hour_start: r.aiHourStart,
      ai_reminder_send_hour_end: r.aiHourEnd,
    })
    if (aiAddonActive) update.ai_reminders_enabled = r.aiEnabled
  }
  if (has('ia') && aiAddonActive) {
    Object.assign(update, {
      ai_extraction_enabled: draft.ia.extraction,
      ai_contracts_enabled: draft.ia.contracts,
    })
  }
  return update
}
