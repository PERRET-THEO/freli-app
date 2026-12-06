import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PortalConfetti } from './PortalConfetti'

afterEach(cleanup)

describe('PortalConfetti', () => {
  it('affiche au moins 150 confettis, ignorés par les lecteurs d’écran', () => {
    const { container } = render(<PortalConfetti />)
    const root = container.firstElementChild as HTMLElement
    expect(root.getAttribute('aria-hidden')).toBe('true')
    expect(root.querySelectorAll('[data-confetti]').length).toBeGreaterThanOrEqual(150)
  })

  it('ne rejoue pas un tirage différent à chaque rendu', () => {
    const { container, rerender } = render(<PortalConfetti />)
    const before = container.innerHTML
    rerender(<PortalConfetti />)
    expect(container.innerHTML).toBe(before)
  })

  it('s’efface pour les visiteurs qui limitent les animations', () => {
    const { container } = render(<PortalConfetti />)
    expect(container.firstElementChild?.className).toContain('motion-reduce:hidden')
  })
})
