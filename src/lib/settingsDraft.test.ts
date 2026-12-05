import { describe, expect, it } from 'vitest'
import type { AgencyBranding } from './agencyBranding'
import {
  SETTINGS_PAGES,
  buildAgencyUpdate,
  describeDirtySections,
  describeSendWindow,
  dirtySections,
  draftFromAgency,
  settingsPageFromLegacyHash,
  validateSettingsDraft,
  type SettingsDraft,
} from './settingsDraft'

const row = {
  id: 'a1',
  name: 'Studio Kretz',
  logo_url: null,
  brand_color: '#5b6ef5',
  tagline: 'Studio créatif',
  portal_welcome_message: null,
  contact_email: 'hello@kretz.fr',
  contact_phone: null,
  portal_help_title: null,
  portal_help_text: null,
  portal_availability: 'Lun–Ven 9h–18h',
  portfolio_url: null,
  portfolio_label: null,
  booking_url: 'https://calendly.com/kretz/lancement',
  auto_reminders_enabled: true,
  auto_reminders_delay_hours: 48,
  ai_extraction_enabled: false,
  ai_reminders_enabled: true,
  ai_contracts_enabled: false,
  ai_reminder_tone: 'friendly',
  ai_reminder_auto_send: false,
  ai_reminder_max_per_project: 3,
  ai_reminder_send_hour_start: 9,
  ai_reminder_send_hour_end: 19,
  legal_form: 'SAS',
  address_street: '1 rue de la Paix',
  address_postal_code: '75002',
  address_city: 'Paris',
  siret: '12345678900011',
  share_capital: null,
  vat_number: null,
  rcs_city: null,
  siren: '123456789',
  code_naf: null,
  source_donnees_legales: 'api_gouv',
} as unknown as AgencyBranding

function draft(): SettingsDraft {
  return draftFromAgency(row, 'Théo')
}

const options = { aiAddonActive: true, bookingUrlSupported: true }

describe('draftFromAgency', () => {
  it('reprend les valeurs enregistrées avec les mêmes replis que la page', () => {
    const d = draft()
    expect(d.agence.name).toBe('Studio Kretz')
    expect(d.agence.contactEmail).toBe('hello@kretz.fr')
    expect(d.agence.availability).toBe('Lun–Ven 9h–18h')
    expect(d.agence.bookingUrl).toBe('https://calendly.com/kretz/lancement')
    expect(d.portail.helpTitle).toBe('Besoin d’aide ?')
    expect(d.relances.delayHours).toBe(48)
    expect(d.relances.aiEnabled).toBe(true)
    expect(d.compte.firstName).toBe('Théo')
  })
})

describe('dirtySections', () => {
  it('ne signale rien tant que rien ne change', () => {
    expect(dirtySections(draft(), draft())).toEqual([])
  })

  it('liste les pages modifiées dans l’ordre du menu', () => {
    const saved = draft()
    const next = draft()
    next.relances.delayHours = 72
    next.agence.name = 'Studio K'
    expect(dirtySections(saved, next)).toEqual(['agence', 'relances'])
  })

  it('compte un nouveau logo comme une modification du profil de l’agence', () => {
    expect(dirtySections(draft(), draft(), { logoPending: true })).toEqual(['agence'])
  })
})

describe('describeDirtySections', () => {
  it('résume les pages modifiées en français', () => {
    expect(describeDirtySections(['portail'])).toBe('1 page modifiée : Portail client')
    expect(describeDirtySections(['agence', 'relances'])).toBe(
      '2 pages modifiées : Profil de l’agence, Relances',
    )
  })
})

describe('buildAgencyUpdate', () => {
  it('enregistre ensemble toutes les pages modifiées, sans en écraser aucune', () => {
    const next = draft()
    next.relances.delayHours = 72
    next.ia.contracts = true
    const update = buildAgencyUpdate(next, ['relances', 'ia'], options)
    expect(update).toMatchObject({
      auto_reminders_delay_hours: 72,
      ai_contracts_enabled: true,
      ai_reminders_enabled: true,
    })
    expect(update).not.toHaveProperty('name')
    expect(update).not.toHaveProperty('siret')
  })

  it('ne touche pas aux modules IA sans l’option IA', () => {
    const next = draft()
    next.ia.contracts = true
    next.relances.aiEnabled = false
    expect(buildAgencyUpdate(next, ['ia'], { ...options, aiAddonActive: false })).toEqual({})
    expect(
      buildAgencyUpdate(next, ['relances'], { ...options, aiAddonActive: false }),
    ).not.toHaveProperty('ai_reminders_enabled')
  })

  it('enregistre les coordonnées et le lien de rendez-vous avec le profil de l’agence', () => {
    const next = draft()
    next.agence.contactEmail = '  hello@kretz.fr '
    next.agence.bookingUrl = 'cal.com/kretz'
    next.agence.availability = ' '
    expect(buildAgencyUpdate(next, ['agence'], options)).toEqual({
      name: 'Studio Kretz',
      contact_email: 'hello@kretz.fr',
      contact_phone: null,
      portal_availability: null,
      booking_url: 'https://cal.com/kretz',
    })
  })

  it('n’envoie pas le lien de rendez-vous tant que la base ne le gère pas', () => {
    expect(
      buildAgencyUpdate(draft(), ['agence'], { ...options, bookingUrlSupported: false }),
    ).not.toHaveProperty('booking_url')
  })

  it('ne renvoie pas le lien de rendez-vous s’il n’a pas changé', () => {
    const next = draft()
    next.agence.contactPhone = '06 12 34 56 78'
    expect(
      buildAgencyUpdate(next, ['agence'], {
        ...options,
        savedBookingUrl: 'https://calendly.com/kretz/lancement',
      }),
    ).not.toHaveProperty('booking_url')
  })

  it('normalise les champs du portail comme avant', () => {
    const next = draft()
    next.portail.helpTitle = '  '
    next.portail.tagline = ' '
    const update = buildAgencyUpdate(next, ['portail'], options)
    expect(update).toMatchObject({ portal_help_title: 'Besoin d’aide ?', tagline: null })
    expect(update).not.toHaveProperty('contact_email')
  })

  it('vide capital et RCS pour un auto-entrepreneur (champs masqués à l’écran)', () => {
    const next = draft()
    next.legal.legalForm = 'Auto-entrepreneur'
    next.legal.shareCapital = '1000'
    next.legal.rcsCity = 'Paris'
    expect(buildAgencyUpdate(next, ['legal'], options)).toMatchObject({
      share_capital: null,
      rcs_city: null,
    })
  })

  it('ignore le prénom, enregistré sur le compte et non sur l’agence', () => {
    const next = draft()
    next.compte.firstName = 'Léa'
    expect(buildAgencyUpdate(next, ['compte'], options)).toEqual({})
  })
})

describe('validateSettingsDraft', () => {
  it('accepte un brouillon valide', () => {
    expect(validateSettingsDraft(draft())).toEqual([])
  })

  it('signale chaque champ invalide avec sa page', () => {
    const next = draft()
    next.agence.name = '  '
    next.agence.contactEmail = 'pas-un-email'
    next.agence.contactPhone = '12'
    next.agence.bookingUrl = 'https://app.freli.fr/p/abc'
    next.portail.portfolioUrl = 'ftp://x'
    const errors = validateSettingsDraft(next)
    expect(errors.map((e) => `${e.section}.${e.field}`)).toEqual([
      'agence.name',
      'agence.contactEmail',
      'agence.contactPhone',
      'agence.bookingUrl',
      'portail.portfolioUrl',
    ])
  })

  it('remonte l’erreur du logo sur le profil de l’agence', () => {
    expect(validateSettingsDraft(draft(), { logoError: 'Fichier trop lourd.' })).toEqual([
      { section: 'agence', field: 'logo', message: 'Fichier trop lourd.' },
    ])
  })

  it('refuse un SIRET qui n’a pas 14 chiffres', () => {
    const next = draft()
    next.legal.siret = '123 456 789'
    expect(validateSettingsDraft(next)[0]).toMatchObject({ section: 'legal', field: 'siret' })
    next.legal.siret = '123 456 789 00011'
    expect(validateSettingsDraft(next)).toEqual([])
  })

  it('accepte une plage d’envoi de nuit ou ouverte en permanence, comme la base', () => {
    const next = draft()
    next.relances.aiHourStart = 22
    next.relances.aiHourEnd = 7
    expect(validateSettingsDraft(next)).toEqual([])
    next.relances.aiHourEnd = 22
    expect(validateSettingsDraft(next)).toEqual([])
  })

  it('refuse un prénom de plus de 80 caractères', () => {
    const next = draft()
    next.compte.firstName = 'a'.repeat(81)
    expect(validateSettingsDraft(next)[0]).toMatchObject({ section: 'compte', field: 'firstName' })
  })
})

describe('pages des paramètres', () => {
  it('chaque page a une adresse unique', () => {
    const paths = SETTINGS_PAGES.map((page) => page.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('redirige les anciens liens à ancre vers la bonne page', () => {
    expect(settingsPageFromLegacyHash('#settings-legal')).toBe('legal')
    expect(settingsPageFromLegacyHash('#settings-organisation')).toBe('agence')
    expect(settingsPageFromLegacyHash('#settings-portail')).toBe('portail')
    expect(settingsPageFromLegacyHash('#settings-aide')).toBeNull()
    expect(settingsPageFromLegacyHash('')).toBeNull()
  })
})

describe('describeSendWindow', () => {
  it('explique le report hors plage', () => {
    expect(describeSendWindow(9, 19)).toBe(
      'Hors de ces heures, l’envoi est reporté au prochain passage dans la plage.',
    )
  })

  it('signale une plage qui passe minuit', () => {
    expect(describeSendWindow(22, 7)).toBe('La plage passe minuit : envoi de 22 h à 7 h le lendemain.')
  })

  it('signale un envoi à toute heure quand début et fin sont identiques', () => {
    expect(describeSendWindow(9, 9)).toBe('Même heure de début et de fin : les relances partent à toute heure.')
  })
})
