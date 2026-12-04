import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectNextActionBanner } from './ProjectNextActionBanner'

describe('ProjectNextActionBanner', () => {
  afterEach(cleanup)

  it('affiche la phrase et transmet le bouton cliqué', () => {
    const onAction = vi.fn()
    render(
      <ProjectNextActionBanner
        next={{
          tone: 'accent',
          message: '« Brief » attend votre validation.',
          action: { kind: 'review', label: 'Valider', targetId: 'checklist-item-1' },
          secondary: null,
        }}
        onAction={onAction}
      />,
    )

    expect(screen.getByRole('region', { name: 'Prochaine action' })).toBeTruthy()
    expect(screen.getByText('« Brief » attend votre validation.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }))
    expect(onAction).toHaveBeenCalledWith({ kind: 'review', label: 'Valider', targetId: 'checklist-item-1' })
  })

  it('rend un vrai lien pour appeler ou écrire, et un bouton secondaire', () => {
    const onAction = vi.fn()
    render(
      <ProjectNextActionBanner
        next={{
          tone: 'late',
          message: 'Marie ne répond plus.',
          action: { kind: 'call', label: 'Appeler', href: 'tel:+33612345678' },
          secondary: { kind: 'reset_cap', label: 'J’ai contacté le client' },
        }}
        onAction={onAction}
      />,
    )

    expect(screen.getByRole('link', { name: 'Appeler' }).getAttribute('href')).toBe('tel:+33612345678')
    fireEvent.click(screen.getByRole('button', { name: 'J’ai contacté le client' }))
    expect(onAction).toHaveBeenCalledWith({ kind: 'reset_cap', label: 'J’ai contacté le client' })
  })

  it('désactive le bouton pendant l’action en cours', () => {
    render(
      <ProjectNextActionBanner
        next={{ tone: 'late', message: 'Relancez.', action: { kind: 'send_reminder', label: 'Relancer' }, secondary: null }}
        busyKind="send_reminder"
        onAction={vi.fn()}
      />,
    )

    const button = screen.getByRole('button', { name: 'Un instant…' }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })

  it('n’affiche aucun bouton quand il n’y a rien à faire', () => {
    render(
      <ProjectNextActionBanner
        next={{ tone: 'neutral', message: 'Rien à faire pour l’instant.', action: null, secondary: null }}
        onAction={vi.fn()}
      />,
    )

    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
