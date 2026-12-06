import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AccountMenu } from './AccountMenu'
import { AppChromeContext, type AppChromeContextValue } from './appChromeContext'

vi.mock('../../contexts/AgencyContext', () => ({
  useAgencySession: () => ({ email: 'contact@studio.fr', agency: { name: 'Studio Nord', logo_url: null } }),
}))
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } } }))

afterEach(cleanup)

function openMenu(navTheme: 'light' | 'dark') {
  const setNavTheme = vi.fn()
  const chrome = { collapsed: false, navTheme, setNavTheme } as unknown as AppChromeContextValue
  render(
    <AppChromeContext.Provider value={chrome}>
      <MemoryRouter>
        <AccountMenu />
      </MemoryRouter>
    </AppChromeContext.Provider>,
  )
  fireEvent.click(screen.getByRole('button', { expanded: false }))
  return setNavTheme
}

describe('AccountMenu', () => {
  it('parle de barre latérale, pas de « chrome »', () => {
    openMenu('light')
    expect(screen.getByRole('menuitem', { name: 'Barre latérale sombre' })).toBeTruthy()
    expect(screen.queryByText(/Chrome/)).toBeNull()
  })

  it('propose la barre latérale claire quand elle est sombre', () => {
    const setNavTheme = openMenu('dark')
    fireEvent.click(screen.getByRole('menuitem', { name: 'Barre latérale claire' }))
    expect(setNavTheme).toHaveBeenCalledWith('light')
  })

  it('ne répète pas Paramètres, déjà épinglé juste au-dessus dans la barre latérale', () => {
    openMenu('light')
    expect(screen.queryByRole('menuitem', { name: 'Paramètres' })).toBeNull()
  })
})
