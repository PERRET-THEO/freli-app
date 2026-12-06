import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AppChromeContext, type AppChromeContextValue } from './appChromeContext'
import { MobileBottomNav } from './MobileBottomNav'

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const setCommandOpen = vi.fn()

function renderNav() {
  const chrome = { setCommandOpen } as unknown as AppChromeContextValue
  return render(
    <AppChromeContext.Provider value={chrome}>
      <MemoryRouter>
        <MobileBottomNav />
      </MemoryRouter>
    </AppChromeContext.Provider>,
  )
}

describe('MobileBottomNav', () => {
  it('donne un onglet direct aux devis et factures, à la place des modèles', () => {
    renderNav()
    const nav = screen.getByRole('navigation', { name: 'Navigation mobile' })
    const sales = within(nav).getByRole('link', { name: 'Devis & factures' })
    expect(sales.getAttribute('href')).toBe('/dashboard/documents')
    expect(within(nav).queryByRole('link', { name: /Modèles/ })).toBeNull()
  })

  it('range les modèles dans le menu « Plus »', () => {
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: "Plus d'options" }))
    const item = screen.getByRole('menuitem', { name: 'Modèles' })
    expect(item.getAttribute('href')).toBe('/dashboard/templates')
  })

  it('signale le menu « Plus » ouvert pour masquer la bulle de chat', () => {
    renderNav()
    const root = document.documentElement
    expect(root.hasAttribute('data-mobile-more-open')).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: "Plus d'options" }))
    expect(root.hasAttribute('data-mobile-more-open')).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(root.hasAttribute('data-mobile-more-open')).toBe(false)
  })

  it('expose le centre de l’onglet « Plus » pour y aligner la bulle de chat', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 320,
      width: 78,
      top: 0,
      right: 398,
      bottom: 0,
      height: 0,
      x: 320,
      y: 0,
      toJSON: () => ({}),
    })
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(402)
    const { unmount } = renderNav()
    const root = document.documentElement
    expect(root.style.getPropertyValue('--mobile-more-center-right')).toBe('43px')
    unmount()
    expect(root.style.getPropertyValue('--mobile-more-center-right')).toBe('')
  })

  it('place la bulle Crisp au-dessus de « Plus » sur mobile et la masque quand elle gênerait', () => {
    const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8')
    expect(css).toMatch(
      /#crisp-chatbox \[data-maximized='false'\][^{]*\{[^}]*bottom:\s*calc\(var\(--mobile-nav-height[^}]*right:\s*calc\(var\(--mobile-more-center-right/,
    )
    expect(css).toMatch(/html\[data-mobile-more-open\][^{]*#crisp-chatbox/)
    expect(css).toMatch(/\[aria-modal='true'\][^{]*#crisp-chatbox/)
    expect(css).toMatch(/\[data-mobile-dock\][^{]*#crisp-chatbox/)
  })

  it('ouvre la recherche depuis le menu « Plus », faute de raccourci clavier sur mobile', () => {
    setCommandOpen.mockClear()
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: "Plus d'options" }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rechercher' }))
    expect(setCommandOpen).toHaveBeenCalledWith(true)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
