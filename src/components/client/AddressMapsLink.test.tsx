import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AddressMapsLink } from './AddressMapsLink'

const ADDRESS = '29 rue de Générac, 30900, Nîmes, France'

describe('AddressMapsLink', () => {
  afterEach(cleanup)

  it('demande dans quelle application ouvrir l’adresse', () => {
    render(<AddressMapsLink address={ADDRESS} />)
    const trigger = screen.getByRole('button', { name: /29 rue de Générac/ })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const items = screen.getAllByRole('menuitem').map((item) => item.textContent)
    expect(items).toContain('Google Maps')
    expect(items).toContain('Waze')
    expect(items).toContain('Copier l’adresse')
    const google = screen.getByRole('menuitem', { name: 'Google Maps' })
    expect(google.getAttribute('href')).toContain(encodeURIComponent(ADDRESS))
    expect(google.getAttribute('target')).toBe('_blank')
    expect(document.activeElement).toBe(screen.getAllByRole('menuitem')[0])
  })

  it('Échap ferme la liste sans fermer la fenêtre qui la contient, et rend le focus', () => {
    const outerEscape = vi.fn()
    document.addEventListener('keydown', outerEscape)
    render(<AddressMapsLink address={ADDRESS} />)
    const trigger = screen.getByRole('button', { name: /29 rue de Générac/ })
    fireEvent.click(trigger)

    fireEvent.keyDown(screen.getAllByRole('menuitem')[0], { key: 'Escape' })

    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(outerEscape).not.toHaveBeenCalled()
    document.removeEventListener('keydown', outerEscape)
  })

  it('se parcourt aux flèches, en boucle', () => {
    render(<AddressMapsLink address={ADDRESS} />)
    fireEvent.click(screen.getByRole('button', { name: /29 rue de Générac/ }))
    const items = screen.getAllByRole('menuitem')

    fireEvent.keyDown(items[0], { key: 'ArrowUp' })
    expect(document.activeElement).toBe(items[items.length - 1])
    fireEvent.keyDown(items[items.length - 1], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[0])
  })

  it('copie l’adresse', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<AddressMapsLink address={ADDRESS} />)
    fireEvent.click(screen.getByRole('button', { name: /29 rue de Générac/ }))

    fireEvent.click(screen.getByRole('menuitem', { name: 'Copier l’adresse' }))

    expect(writeText).toHaveBeenCalledWith(ADDRESS)
    expect(await screen.findByText('Adresse copiée.')).toBeTruthy()
  })
})
