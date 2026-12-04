import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { CollapsibleCard } from './CollapsibleCard'

describe('CollapsibleCard', () => {
  afterEach(cleanup)

  it('est repliée par défaut : résumé visible, contenu masqué mais conservé', () => {
    render(
      <CollapsibleCard title="Générer un contrat" summary="2 brouillons">
        <input aria-label="Prestation" defaultValue="Site vitrine" />
      </CollapsibleCard>,
    )

    const toggle = screen.getByRole('button', { name: /Générer un contrat/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByText('2 brouillons')).toBeTruthy()
    expect(screen.getByLabelText('Prestation').closest('[hidden]')).not.toBeNull()
  })

  it('s’ouvre et se replie au clic, sans perdre la saisie', () => {
    render(
      <CollapsibleCard title="Générer un contrat" summary="2 brouillons">
        <input aria-label="Prestation" />
      </CollapsibleCard>,
    )
    const toggle = screen.getByRole('button', { name: /Générer un contrat/ })

    fireEvent.click(toggle)
    const field = screen.getByLabelText('Prestation') as HTMLInputElement
    fireEvent.change(field, { target: { value: 'Refonte' } })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.queryByText('2 brouillons')).toBeNull()

    fireEvent.click(toggle)
    fireEvent.click(toggle)
    expect((screen.getByLabelText('Prestation') as HTMLInputElement).value).toBe('Refonte')
  })

  it('peut être ouverte d’emblée', () => {
    render(
      <CollapsibleCard title="Données extraites" defaultOpen>
        <p>Contenu</p>
      </CollapsibleCard>,
    )

    expect(screen.getByRole('button', { name: /Données extraites/ }).getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Contenu').closest('[hidden]')).toBeNull()
  })
})
