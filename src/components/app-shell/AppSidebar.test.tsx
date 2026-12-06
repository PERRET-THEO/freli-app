import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { pushRecentProject } from '../../lib/recentProjects'
import { AppChromeContext, type AppChromeContextValue } from './appChromeContext'
import { AppSidebar } from './AppSidebar'

vi.mock('../../contexts/AgencyContext', () => ({
  useAgencySession: () => ({ email: 'contact@studio.fr', agency: { name: 'Studio Nord', logo_url: null } }),
}))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } } }))
vi.mock('../../hooks/useNavAttention', () => ({ useNavAttention: () => ({}) }))

function renderSidebar() {
  const chrome = {
    collapsed: false,
    sidebarMode: 'auto',
    setSidebarMode: vi.fn(),
    toggleSidebarMode: vi.fn(),
    peekOpen: false,
    setPeekOpen: vi.fn(),
    navTheme: 'light',
    setNavTheme: vi.fn(),
    commandOpen: false,
    setCommandOpen: vi.fn(),
    toggleCommand: vi.fn(),
  } satisfies AppChromeContextValue
  render(
    <AppChromeContext.Provider value={chrome}>
      <MemoryRouter>
        <AppSidebar />
      </MemoryRouter>
    </AppChromeContext.Provider>,
  )
}

describe('AppSidebar', () => {
  beforeEach(() => localStorage.clear())
  afterEach(cleanup)

  it('garde « Épingler » dans le bas fixe, juste au-dessus de Paramètres', () => {
    renderSidebar()
    const pin = screen.getByRole('button', { name: 'Épingler la navigation' })
    const settings = screen.getByRole('link', { name: /Paramètres/ })
    // Même bloc fixe (hors zone qui défile), et Épingler vient juste avant Paramètres.
    expect(pin.closest('[data-sidebar-footer]')).not.toBeNull()
    expect(settings.closest('[data-sidebar-footer]')).toBe(pin.closest('[data-sidebar-footer]'))
    expect(pin.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('n’affiche que les 4 projets récents les plus récents', () => {
    for (const name of ['Un', 'Deux', 'Trois', 'Quatre', 'Cinq']) pushRecentProject(name.toLowerCase(), name)
    renderSidebar()
    const recents = screen.getAllByRole('link').filter((link) => link.getAttribute('href')?.startsWith('/dashboard/project/'))
    expect(recents.map((link) => link.textContent)).toEqual(['Cinq', 'Quatre', 'Trois', 'Deux'])
  })
})
