/** Recherche de la palette ⌘K : comparaison sans accents ni casse, numéros de devis et factures. */

function normalizeMatch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
}

export function matchesQuery(haystack: string, query: string): boolean {
  if (!query) return true
  return normalizeMatch(haystack).includes(normalizeMatch(query))
}

/** Créations proposées par la palette, filtrées par la saisie (« créer » les montre toutes). */
export function paletteActionsMatching<T extends { label: string }>(actions: T[], query: string): T[] {
  return actions.filter((action) => matchesQuery(`créer ${action.label}`, query))
}

/**
 * Motif ILIKE pour retrouver un devis, une facture ou un avoir par son numéro
 * (ex. DEV-2026-0001). null si la saisie ne ressemble pas à un numéro.
 */
export function documentNumberPattern(query: string): string | null {
  const value = query.trim().toUpperCase().replace(/\s+/g, '-')
  if (value.length < 2 || !/\d/.test(value)) return null
  const escaped = value.replace(/[\\%_]/g, (char) => `\\${char}`)
  return `%${escaped}%`
}
