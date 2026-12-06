import { describe, expect, it } from 'vitest'
import { documentNumberPattern, matchesQuery, paletteActionsMatching } from './commandPaletteSearch'

const actions = [
  { id: 'new-project', label: 'Nouveau projet' },
  { id: 'new-quote', label: 'Nouveau devis' },
  { id: 'new-invoice', label: 'Nouvelle facture' },
]

describe('paletteActionsMatching', () => {
  it('propose toutes les créations tant que rien n’est tapé', () => {
    expect(paletteActionsMatching(actions, '').map((a) => a.id)).toEqual([
      'new-project',
      'new-quote',
      'new-invoice',
    ])
  })

  it('filtre sur le libellé, sans accents ni majuscules', () => {
    expect(paletteActionsMatching(actions, 'FACT').map((a) => a.id)).toEqual(['new-invoice'])
    expect(paletteActionsMatching(actions, 'devis').map((a) => a.id)).toEqual(['new-quote'])
  })

  it('répond au verbe « créer »', () => {
    expect(paletteActionsMatching(actions, 'creer')).toHaveLength(3)
  })
})

describe('matchesQuery', () => {
  it('ignore accents et casse', () => {
    expect(matchesQuery('Paramètres', 'parametres')).toBe(true)
    expect(matchesQuery('Clients', 'proj')).toBe(false)
  })
})

describe('documentNumberPattern', () => {
  it('cherche un numéro de devis ou de facture dès qu’il contient un chiffre', () => {
    expect(documentNumberPattern('DEV-2026-0001')).toBe('%DEV-2026-0001%')
    expect(documentNumberPattern('fac 2026')).toBe('%FAC-2026%')
    expect(documentNumberPattern('0007')).toBe('%0007%')
  })

  it('ne lance pas de recherche de document pour un nom', () => {
    expect(documentNumberPattern('Kretz')).toBeNull()
    expect(documentNumberPattern('7')).toBeNull()
    expect(documentNumberPattern('   ')).toBeNull()
  })

  it('neutralise les jokers de la recherche', () => {
    expect(documentNumberPattern('20%_1')).toBe('%20\\%\\_1%')
  })
})
