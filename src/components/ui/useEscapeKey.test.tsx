import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useEscapeKey } from './useEscapeKey'

function Harness({ onEscape, enabled }: { onEscape?: () => void; enabled?: boolean }) {
  useEscapeKey(onEscape, enabled)
  return null
}

describe('useEscapeKey', () => {
  afterEach(cleanup)

  it('appelle la fermeture avec Échap', () => {
    const onEscape = vi.fn()
    render(<Harness onEscape={onEscape} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onEscape).toHaveBeenCalledTimes(1)
  })

  it('ignore les autres touches', () => {
    const onEscape = vi.fn()
    render(<Harness onEscape={onEscape} />)
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(onEscape).not.toHaveBeenCalled()
  })

  it('ne fait rien quand il est désactivé', () => {
    const onEscape = vi.fn()
    render(<Harness onEscape={onEscape} enabled={false} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onEscape).not.toHaveBeenCalled()
  })

  it('cesse d’écouter quand la fenêtre se ferme', () => {
    const onEscape = vi.fn()
    const { unmount } = render(<Harness onEscape={onEscape} />)
    unmount()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onEscape).not.toHaveBeenCalled()
  })
})
