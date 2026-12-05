import { getScheduleProvider, isFreliPortalUrl } from './scheduleEmbed'
import { supabase } from './supabase'

/**
 * Lien de prise de rendez-vous par défaut de l'agence (Calendly, Cal.com…).
 * Une étape « Prise de rendez-vous » sans lien propre utilise ce lien au moment
 * où le client ouvre son portail : changer de lien met à jour tous les projets.
 */

function parseHttps(raw: string): URL | null {
  const value = raw.trim()
  if (!value) return null
  try {
    const url = new URL(value.includes('://') ? value : `https://${value}`)
    if (url.protocol !== 'https:') return null
    const host = url.hostname
    if (!host || host === 'localhost' || !host.includes('.') || host.endsWith('.')) return null
    return url
  } catch {
    return null
  }
}

/** Longueur maximale acceptée en base (contrainte `agencies_booking_url_https_check`). */
export const BOOKING_URL_MAX_LENGTH = 500

/** Lien normalisé (https), ou null s'il est vide ou inutilisable. */
export function normalizeBookingUrl(raw: string | null | undefined): string | null {
  const url = parseHttps(raw ?? '')
  if (!url || isFreliPortalUrl(url.toString())) return null
  const value = url.toString()
  return value.length > BOOKING_URL_MAX_LENGTH ? null : value
}

/** Message d'erreur à afficher sous le champ, ou null si le lien est valide ou vide. */
export function bookingUrlError(raw: string | null | undefined): string | null {
  const value = (raw ?? '').trim()
  if (!value) return null
  if (isFreliPortalUrl(value)) {
    return 'Collez votre lien Calendly ou Cal.com, pas le lien du portail Freli.'
  }
  const url = parseHttps(value)
  if (!url) {
    return 'Adresse invalide. Elle doit commencer par https:// (ex. https://calendly.com/votre-nom).'
  }
  if (url.toString().length > BOOKING_URL_MAX_LENGTH) {
    return `Lien trop long (${BOOKING_URL_MAX_LENGTH} caractères maximum).`
  }
  return null
}

/** Phrase d'aide selon l'outil détecté (null tant que le lien n'est pas valide). */
export function describeBookingProvider(raw: string | null | undefined): string | null {
  const url = normalizeBookingUrl(raw)
  if (!url) return null
  const provider = getScheduleProvider(url)
  if (provider === 'calendly') return 'Calendly détecté : le calendrier s’affichera dans le portail.'
  if (provider === 'calcom') return 'Cal.com détecté : le calendrier s’affichera dans le portail.'
  return 'Autre outil : votre client l’ouvrira dans un nouvel onglet.'
}

export type AgencyBookingUrlState = {
  /** false tant que la colonne `booking_url` n'existe pas en base (migration non appliquée). */
  supported: boolean
  url: string | null
}

/** Colonne absente (42703) : mémorisé pour ne pas renvoyer une requête en erreur 400 à chaque écran. */
let bookingColumnMissing = false

/** Charge le lien par défaut ; tolère l'absence de la colonne avant migration. */
export async function fetchAgencyBookingUrl(agencyId: string): Promise<AgencyBookingUrlState> {
  if (bookingColumnMissing) return { supported: false, url: null }
  const { data, error } = await supabase
    .from('agencies')
    .select('booking_url')
    .eq('id', agencyId)
    .maybeSingle()
  if (error) {
    if (error.code === '42703' || error.code === 'PGRST204') bookingColumnMissing = true
    return { supported: false, url: null }
  }
  const url = (data as { booking_url?: string | null } | null)?.booking_url ?? null
  return { supported: true, url: url?.trim() || null }
}

/** Enregistre le lien par défaut (depuis l'éditeur de checklist, sans passer par Paramètres). */
export async function saveAgencyBookingUrl(agencyId: string, raw: string): Promise<string> {
  const url = normalizeBookingUrl(raw)
  if (!url) throw new Error(bookingUrlError(raw) ?? 'Lien de rendez-vous invalide.')
  const { error } = await supabase.from('agencies').update({ booking_url: url }).eq('id', agencyId)
  if (error) throw new Error('Impossible d’enregistrer le lien par défaut. Réessayez.')
  return url
}
