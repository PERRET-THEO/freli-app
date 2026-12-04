import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientInfoModal } from './ClientInfoModal'

function renderModal(overrides: Partial<Parameters<typeof ClientInfoModal>[0]> = {}) {
  const props = {
    clientName: 'Arnaud Cadière',
    clientId: 'client-1',
    email: 'arnaud@exemple.fr',
    phone: '06 12 34 56 78',
    companyName: 'Cadière Formation',
    address: { street: '29 rue de Générac', postal: '30900', city: 'Nîmes', country: 'France' },
    invite: { text: 'Invitation envoyée le 12 oct.', highlighted: false, resend: { disabled: false, onResend: vi.fn() } },
    onClose: vi.fn(),
    ...overrides,
  }
  render(
    <MemoryRouter>
      <ClientInfoModal {...props} />
    </MemoryRouter>,
  )
  return props
}

describe('ClientInfoModal', () => {
  afterEach(cleanup)

  it('affiche les coordonnées, l’invitation et le lien vers la fiche client', () => {
    renderModal()

    const dialog = screen.getByRole('dialog', { name: 'Arnaud Cadière' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(screen.getByRole('link', { name: 'arnaud@exemple.fr' }).getAttribute('href')).toBe('mailto:arnaud@exemple.fr')
    expect(screen.getByRole('link', { name: '06 12 34 56 78' }).getAttribute('href')).toBe('tel:+33612345678')
    expect(screen.getByRole('button', { name: /29 rue de Générac/ })).toBeTruthy()
    expect(screen.queryByText('Itinéraire')).toBeNull()
    expect(screen.getByText('Invitation envoyée le 12 oct.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ouvrir la fiche client complète' }).getAttribute('href')).toBe(
      '/dashboard/client/client-1',
    )
  })

  it('place le focus sur « Fermer » et se ferme avec Échap ou un clic à côté', () => {
    const { onClose } = renderModal()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fermer' }))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)

    fireEvent.mouseDown(screen.getByRole('dialog').parentElement as HTMLElement)
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('garde le focus dans la fenêtre avec Tab et Maj+Tab', () => {
    renderModal()
    const close = screen.getByRole('button', { name: 'Fermer' })
    const last = screen.getByRole('link', { name: 'Ouvrir la fiche client complète' })

    last.focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(close)

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('renvoie l’invitation, sauf quand le bandeau le propose déjà', () => {
    const { invite } = renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'Renvoyer l’invitation' }))
    expect(invite?.resend?.onResend).toHaveBeenCalled()

    cleanup()
    renderModal({ invite: { text: 'L’invitation a échoué.', highlighted: true, resend: null }, clientId: null })
    expect(screen.queryByRole('button', { name: 'Renvoyer l’invitation' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Ouvrir la fiche client complète' })).toBeNull()
  })
})
