import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../contexts/AgencyContext', () => ({
  useAgencySession: () => ({ loading: false }),
}))
vi.mock('./app-shell/AppSidebar', () => ({ AppSidebar: () => null }))
vi.mock('./app-shell/CommandPalette', () => ({ CommandPalette: () => null }))
vi.mock('./app-shell/MobileBottomNav', () => ({ MobileBottomNav: () => null }))

import { DashboardLayout } from './DashboardLayout'

afterEach(cleanup)

function renderLayout() {
  return render(
    <MemoryRouter>
      <DashboardLayout>
        <h2 className="sr-only">Titre masqué</h2>
      </DashboardLayout>
    </MemoryRouter>,
  )
}

describe('DashboardLayout sur mobile', () => {
  it('contient les éléments absolus (sr-only) dans la zone qui défile', () => {
    // Sans ancêtre positionné, un `sr-only` se place par rapport à la page entière :
    // le document devient défilable et la barre du bas remonte sur iPhone.
    renderLayout()
    expect(screen.getByRole('main').className.split(/\s+/)).toContain('relative')
  })

  it('marque la coque pour bloquer le rebond de la page entière', () => {
    const { container } = renderLayout()
    expect(container.querySelector('[data-app-shell]')).not.toBeNull()
    const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8')
    expect(css).toMatch(/html:has\(\[data-app-shell\]\)\s*\{[^}]*overscroll-behavior-y:\s*none/)
  })

  it('évite le zoom automatique d’iOS sur les champs de moins de 16 px', () => {
    const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8')
    expect(css).toMatch(/@supports \(-webkit-touch-callout: none\)[\s\S]*?font-size:\s*max\(16px,\s*1em\)/)
  })
})
