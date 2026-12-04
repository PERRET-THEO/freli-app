import { parsePhoneNumberFromString } from 'libphonenumber-js/min'

export type ClientAddressParts = {
  street?: string | null
  postal?: string | null
  city?: string | null
  country?: string | null
}

export type ParsedPhone = {
  e164: string
  display: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidContactEmail(email: string): boolean {
  const value = email.trim()
  return value.length > 0 && value.length <= 254 && EMAIL_RE.test(value)
}

/** Parse un numéro FR (ou E.164 international) ; null si invalide. */
export function parseAgencyPhone(phone: string | null | undefined): ParsedPhone | null {
  const raw = (phone ?? '').trim()
  if (!raw) return null
  const parsed = parsePhoneNumberFromString(raw, 'FR')
  if (!parsed || !parsed.isValid()) return null
  return {
    e164: parsed.format('E.164'),
    display: parsed.formatNational(),
  }
}

/** Normalise pour stockage DB (E.164) ; null si vide ou invalide. */
export function normalizeContactPhone(phone: string | null | undefined): string | null {
  const parsed = parseAgencyPhone(phone)
  return parsed?.e164 ?? null
}

export function formatPhoneDisplay(phone: string | null | undefined): string | null {
  const parsed = parseAgencyPhone(phone)
  if (parsed) return parsed.display
  const raw = (phone ?? '').trim()
  return raw || null
}

export function mailtoHref(email: string, subject?: string): string {
  const base = `mailto:${email.trim()}`
  if (!subject?.trim()) return base
  return `${base}?subject=${encodeURIComponent(subject.trim())}`
}

export function telHref(phone: string): string {
  const parsed = parseAgencyPhone(phone)
  if (parsed) return `tel:${parsed.e164}`
  const normalized = phone.replace(/[\s.-]/g, '')
  return `tel:${normalized}`
}

export function formatClientAddress(parts: ClientAddressParts): string | null {
  const line = [parts.street, parts.postal, parts.city, parts.country]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(', ')
  return line || null
}

/** True when the address is specific enough for turn-by-turn / place search. */
export function isNavigableAddress(parts: ClientAddressParts): boolean {
  const street = parts.street?.trim()
  const postal = parts.postal?.trim()
  const city = parts.city?.trim()
  return Boolean(street) || Boolean(postal && city)
}

export function mapsAppleHref(address: string): string {
  return `https://maps.apple.com/?q=${encodeURIComponent(address)}`
}

export function mapsGoogleHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
}

export function wazeHref(address: string): string {
  return `https://waze.com/ul?q=${encodeURIComponent(address)}&navigate=yes`
}

export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const platform = navigator.platform ?? ''
  return /Mac|iPhone|iPad|iPod/i.test(ua) || /Mac|iPhone|iPad|iPod/i.test(platform)
}

export function defaultMapsHref(address: string): string {
  return isApplePlatform() ? mapsAppleHref(address) : mapsGoogleHref(address)
}

export type MapsPlatform = 'apple' | 'android' | 'other'

export type MapsAppChoice = { id: 'apple' | 'google' | 'waze' | 'geo'; label: string; href: string }

export function mapsPlatformFromUserAgent(userAgent: string): MapsPlatform {
  if (/Android/i.test(userAgent)) return 'android'
  if (/Mac|iPhone|iPad|iPod/i.test(userAgent)) return 'apple'
  return 'other'
}

export function currentMapsPlatform(): MapsPlatform {
  if (typeof navigator === 'undefined') return 'other'
  // Android d'abord : `navigator.platform` peut annoncer autre chose que le système réel.
  if (mapsPlatformFromUserAgent(navigator.userAgent) === 'android') return 'android'
  return isApplePlatform() ? 'apple' : 'other'
}

/**
 * Applications de cartes proposées pour une adresse. Un site ne peut pas ouvrir le
 * sélecteur du système, sauf Android avec un lien `geo:` (« Autre application »).
 */
export function mapsAppChoices(address: string, platform: MapsPlatform): MapsAppChoice[] {
  const google: MapsAppChoice = { id: 'google', label: 'Google Maps', href: mapsGoogleHref(address) }
  const waze: MapsAppChoice = { id: 'waze', label: 'Waze', href: wazeHref(address) }
  if (platform === 'apple') {
    return [{ id: 'apple', label: 'Plans', href: mapsAppleHref(address) }, google, waze]
  }
  if (platform === 'android') {
    return [google, waze, { id: 'geo', label: 'Autre application', href: `geo:0,0?q=${encodeURIComponent(address)}` }]
  }
  return [google, waze]
}
