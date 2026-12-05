import { describe, expect, it } from 'vitest'
import {
  abbreviateBookingUrl,
  getScheduleProvider,
  isFreliPortalUrl,
  isScheduleBookingMessage,
  isTrustedScheduleOrigin,
  resolveScheduleUrl,
  toScheduleEmbedUrl,
  withSchedulePrefill,
} from './scheduleEmbed'

describe('getScheduleProvider', () => {
  it('détecte Calendly et Cal.com', () => {
    expect(getScheduleProvider('https://calendly.com/agence/kickoff')).toBe('calendly')
    expect(getScheduleProvider('calendly.com/agence/kickoff')).toBe('calendly')
    expect(getScheduleProvider('https://cal.com/agence/30min')).toBe('calcom')
    expect(getScheduleProvider('https://app.cal.com/agence/30min')).toBe('calcom')
  })

  it('classe le reste en other', () => {
    expect(getScheduleProvider('https://calendar.google.com/appointments/x')).toBe('other')
    expect(getScheduleProvider('')).toBe('other')
    expect(getScheduleProvider('pas-une-url')).toBe('other')
  })
})

describe('toScheduleEmbedUrl', () => {
  it('prépare une URL Calendly embarquable', () => {
    const embed = toScheduleEmbedUrl('https://calendly.com/agence/kickoff')
    expect(embed).toContain('https://calendly.com/agence/kickoff')
    expect(embed).toContain('hide_gdpr_banner=1')
    expect(embed).toContain('embed_type=Inline')
  })

  it('prépare une URL Cal.com embarquable', () => {
    const embed = toScheduleEmbedUrl('https://cal.com/agence/30min')
    expect(embed).toContain('embed=true')
  })

  it('refuse les fournisseurs non embarquables', () => {
    expect(toScheduleEmbedUrl('https://calendar.google.com/appointments/x')).toBeNull()
    expect(toScheduleEmbedUrl('')).toBeNull()
  })
})

describe('isFreliPortalUrl', () => {
  it('détecte un lien /p/…', () => {
    expect(isFreliPortalUrl('http://localhost:5173/p/cfe4e261-7f24-41c9-8cdf-bc6bbd879436')).toBe(
      true,
    )
    expect(isFreliPortalUrl('https://app.freli.fr/p/abc')).toBe(true)
  })

  it('laisse passer Calendly', () => {
    expect(isFreliPortalUrl('https://calendly.com/agence/kickoff')).toBe(false)
  })
})

describe('isScheduleBookingMessage', () => {
  it('reconnaît Calendly', () => {
    expect(isScheduleBookingMessage({ event: 'calendly.event_scheduled' })).toBe(true)
  })

  it('reconnaît Cal.com', () => {
    expect(
      isScheduleBookingMessage({ originator: 'CAL', type: 'bookingSuccessfulV2' }),
    ).toBe(true)
    expect(isScheduleBookingMessage({ type: 'bookingSuccessful' })).toBe(true)
  })

  it('ignore le bruit', () => {
    expect(isScheduleBookingMessage(null)).toBe(false)
    expect(isScheduleBookingMessage({ event: 'resize' })).toBe(false)
    expect(isScheduleBookingMessage('calendly.event_scheduled')).toBe(false)
  })
})

describe('resolveScheduleUrl', () => {
  it("privilégie le lien propre à l'étape", () => {
    expect(
      resolveScheduleUrl('  https://calendly.com/agence/projet-x  ', 'https://calendly.com/agence'),
    ).toBe('https://calendly.com/agence/projet-x')
  })

  it("utilise le lien par défaut de l'agence quand l'étape n'en a pas", () => {
    expect(resolveScheduleUrl('', 'https://cal.com/agence/30min')).toBe(
      'https://cal.com/agence/30min',
    )
    expect(resolveScheduleUrl(null, ' https://cal.com/agence ')).toBe('https://cal.com/agence')
    expect(resolveScheduleUrl(undefined, 'https://cal.com/agence')).toBe('https://cal.com/agence')
    expect(resolveScheduleUrl('   ', 'https://cal.com/agence')).toBe('https://cal.com/agence')
  })

  it('renvoie null sans lien ni défaut', () => {
    expect(resolveScheduleUrl('', null)).toBeNull()
    expect(resolveScheduleUrl(undefined, '   ')).toBeNull()
    expect(resolveScheduleUrl(null, undefined)).toBeNull()
  })
})

describe('withSchedulePrefill', () => {
  const client = { name: 'Marie Curie', email: 'marie@exemple.fr' }

  it('pré-remplit nom et email pour Calendly', () => {
    const url = new URL(withSchedulePrefill('https://calendly.com/agence/kickoff', client))
    expect(url.origin + url.pathname).toBe('https://calendly.com/agence/kickoff')
    expect(url.searchParams.get('name')).toBe('Marie Curie')
    expect(url.searchParams.get('email')).toBe('marie@exemple.fr')
  })

  it('pré-remplit nom et email pour Cal.com', () => {
    const url = new URL(withSchedulePrefill('https://cal.com/agence/30min', client))
    expect(url.searchParams.get('name')).toBe('Marie Curie')
    expect(url.searchParams.get('email')).toBe('marie@exemple.fr')
  })

  it("n'écrase pas un paramètre déjà présent", () => {
    const url = new URL(
      withSchedulePrefill('https://calendly.com/agence/kickoff?email=autre@exemple.fr', client),
    )
    expect(url.searchParams.get('email')).toBe('autre@exemple.fr')
    expect(url.searchParams.get('name')).toBe('Marie Curie')
  })

  it('ignore les valeurs vides', () => {
    expect(
      withSchedulePrefill('https://calendly.com/agence/kickoff', { name: '  ', email: null }),
    ).toBe('https://calendly.com/agence/kickoff')
    const url = new URL(
      withSchedulePrefill('https://cal.com/agence/30min', { name: '', email: 'a@b.fr' }),
    )
    expect(url.searchParams.has('name')).toBe(false)
    expect(url.searchParams.get('email')).toBe('a@b.fr')
  })

  it('laisse les autres fournisseurs inchangés', () => {
    const raw = 'https://calendar.google.com/appointments/x'
    expect(withSchedulePrefill(raw, client)).toBe(raw)
  })
})

describe('isTrustedScheduleOrigin', () => {
  it('accepte Calendly et Cal.com en https', () => {
    expect(isTrustedScheduleOrigin('https://calendly.com')).toBe(true)
    expect(isTrustedScheduleOrigin('https://assets.calendly.com')).toBe(true)
    expect(isTrustedScheduleOrigin('https://cal.com')).toBe(true)
    expect(isTrustedScheduleOrigin('https://app.cal.com')).toBe(true)
  })

  it('refuse toute autre origine', () => {
    expect(isTrustedScheduleOrigin('http://calendly.com')).toBe(false)
    expect(isTrustedScheduleOrigin('https://calendly.com.evil.fr')).toBe(false)
    expect(isTrustedScheduleOrigin('https://evilcalendly.com')).toBe(false)
    expect(isTrustedScheduleOrigin('https://notcal.com')).toBe(false)
    expect(isTrustedScheduleOrigin('https://app.freli.fr')).toBe(false)
    expect(isTrustedScheduleOrigin('null')).toBe(false)
    expect(isTrustedScheduleOrigin('')).toBe(false)
  })
})

describe('abbreviateBookingUrl', () => {
  it('garde l’hôte et le chemin, sans schéma, www ni barre finale', () => {
    expect(abbreviateBookingUrl('https://calendly.com/mon-agence/kickoff')).toBe(
      'calendly.com/mon-agence/kickoff',
    )
    expect(abbreviateBookingUrl('https://www.cal.com/agence/?month=2026-12')).toBe('cal.com/agence')
  })

  it('tronque proprement un lien trop long', () => {
    const short = abbreviateBookingUrl(
      'https://calendly.com/une-agence-au-nom-tres-long/rendez-vous-de-lancement-du-projet',
      32,
    )
    expect(short.length).toBeLessThanOrEqual(32)
    expect(short.endsWith('…')).toBe(true)
    expect(short.startsWith('calendly.com/')).toBe(true)
  })

  it('renvoie le texte brut si ce n’est pas une URL', () => {
    expect(abbreviateBookingUrl('  pas une url  ')).toBe('pas une url')
  })
})
