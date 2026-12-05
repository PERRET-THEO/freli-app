import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createDraftItem } from '../../lib/checklist'
import { ContractItemConfig } from './ContractItemConfig'

describe('ContractItemConfig — liens vers les réglages', () => {
  afterEach(cleanup)

  it('ouvre Modèles et Paramètres IA dans un nouvel onglet, sans quitter l’assistant', () => {
    render(
      <ContractItemConfig
        item={createDraftItem('Contrat', 'signature')}
        contractTemplates={[]}
        aiContractsEnabled={false}
        hasDefaultContract={false}
        hasOtherAiItem={false}
        onChange={() => {}}
      />,
    )

    const ai = screen.getByRole('link', { name: /Modules IA/ })
    expect(ai.getAttribute('href')).toBe('/dashboard/settings/ia')
    expect(ai.getAttribute('target')).toBe('_blank')
    expect(ai.getAttribute('rel')).toBe('noreferrer')

    const templateLinks = [
      screen.getByRole('link', { name: 'ajouter un contrat' }),
      screen.getByRole('link', { name: /Modèles & signature/ }),
    ]
    for (const link of templateLinks) {
      expect(link.getAttribute('href')).toBe('/dashboard/templates')
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noreferrer')
    }
  })
})
