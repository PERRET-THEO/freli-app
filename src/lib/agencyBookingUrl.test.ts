import { describe, expect, it } from 'vitest'
import { bookingUrlError, describeBookingProvider, normalizeBookingUrl } from './agencyBookingUrl'

describe('normalizeBookingUrl', () => {
  it('ajoute https:// à un lien saisi sans schéma', () => {
    expect(normalizeBookingUrl('calendly.com/studio-k/lancement')).toBe(
      'https://calendly.com/studio-k/lancement',
    )
  })

  it('renvoie null pour un champ vide', () => {
    expect(normalizeBookingUrl('   ')).toBeNull()
  })

  it('refuse http, localhost et les hôtes sans domaine', () => {
    expect(normalizeBookingUrl('http://calendly.com/x')).toBeNull()
    expect(normalizeBookingUrl('https://localhost/x')).toBeNull()
    expect(normalizeBookingUrl('https://calendly')).toBeNull()
  })

  it('refuse le lien du portail Freli', () => {
    expect(normalizeBookingUrl('https://app.freli.fr/p/b8f63076')).toBeNull()
  })
})

describe('bookingUrlError', () => {
  it('accepte un champ vide (le lien est facultatif)', () => {
    expect(bookingUrlError('')).toBeNull()
  })

  it('explique pourquoi le lien du portail Freli est refusé', () => {
    expect(bookingUrlError('https://app.freli.fr/p/abc')).toMatch(/pas le lien du portail Freli/)
  })

  it('demande une adresse sécurisée', () => {
    expect(bookingUrlError('http://calendly.com/x')).toMatch(/https:\/\//)
  })

  it('refuse un lien de plus de 500 caractères', () => {
    expect(bookingUrlError(`https://calendly.com/${'a'.repeat(500)}`)).toMatch(/trop long/)
  })

  it('accepte un lien Cal.com', () => {
    expect(bookingUrlError('cal.com/studio-k')).toBeNull()
  })
})

describe('describeBookingProvider', () => {
  it('annonce le calendrier intégré pour Calendly et Cal.com', () => {
    expect(describeBookingProvider('https://calendly.com/x')).toMatch(/^Calendly/)
    expect(describeBookingProvider('https://cal.com/x')).toMatch(/^Cal\.com/)
  })

  it('prévient qu’un autre outil s’ouvrira dans un nouvel onglet', () => {
    expect(describeBookingProvider('https://zcal.co/x')).toMatch(/nouvel onglet/)
  })

  it('ne dit rien tant que le lien est vide ou invalide', () => {
    expect(describeBookingProvider('')).toBeNull()
    expect(describeBookingProvider('http://calendly.com/x')).toBeNull()
  })
})
