import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DeleteProjectModal } from './DeleteProjectModal'

function renderModal(overrides: Partial<Parameters<typeof DeleteProjectModal>[0]> = {}) {
  const props = {
    projectName: 'Refonte du site',
    loading: false,
    error: null,
    onCancel: vi.fn(),
    onConfirm: vi.fn(),
    ...overrides,
  }
  render(<DeleteProjectModal {...props} />)
  return props
}

describe('DeleteProjectModal', () => {
  afterEach(cleanup)

  it('nomme le projet supprimé, pas le client', () => {
    renderModal()

    expect(screen.getByText('Refonte du site')).toBeTruthy()
  })

  it('annonce que les devis et factures sont conservés', () => {
    renderModal()

    const dialog = screen.getByRole('dialog', { name: 'Supprimer ce projet ?' })
    expect(dialog.textContent).toMatch(/devis et factures.*conservés/i)
    expect(dialog.textContent).not.toMatch(/tous ses documents/i)
  })

  it('confirme ou annule', () => {
    const props = renderModal()

    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }))

    expect(props.onConfirm).toHaveBeenCalledTimes(1)
    expect(props.onCancel).toHaveBeenCalledTimes(1)
  })

  it('affiche l’erreur et bloque les boutons pendant la suppression', () => {
    renderModal({ loading: true, error: 'Impossible de supprimer ce projet.' })

    expect(screen.getByRole('alert').textContent).toBe('Impossible de supprimer ce projet.')
    expect((screen.getByRole('button', { name: 'Suppression…' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Annuler' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('se ferme avec la touche Échap', () => {
    const props = renderModal()

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(props.onCancel).toHaveBeenCalledTimes(1)
  })

  it('ignore Échap pendant la suppression', () => {
    const props = renderModal({ loading: true })

    fireEvent.keyDown(window, { key: 'Escape' })

    expect(props.onCancel).not.toHaveBeenCalled()
  })

  it('place le focus sur Annuler à l’ouverture', () => {
    renderModal()

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Annuler' }))
  })
})
