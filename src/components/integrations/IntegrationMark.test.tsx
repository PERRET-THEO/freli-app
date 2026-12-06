import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GoogleDriveSection } from './GoogleDriveSection'
import { IntegrationMark } from './IntegrationMark'
import { StripeConnectSection } from './StripeConnectSection'

afterEach(cleanup)

function logoSources() {
  return Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src'))
}

describe('Logos des intégrations', () => {
  it('affiche le logo officiel Stripe, sans emoji', () => {
    render(
      <StripeConnectSection
        connected={false}
        isSaving={false}
        stripeAccountId={undefined}
        stripeCheckoutReady={false}
        stripeError={null}
        onStartOnboarding={vi.fn()}
        onOpenDashboard={vi.fn()}
        onDisconnect={vi.fn()}
      />,
    )
    expect(logoSources()).toContain('/logos/stripe-blurple.svg')
    expect(document.body.textContent).not.toContain('💳')
  })

  it('affiche le logo officiel Google Drive, sans emoji', () => {
    render(
      <GoogleDriveSection
        connected={false}
        isSaving={false}
        googleEmail={undefined}
        googleError={null}
        onConnect={vi.fn()}
        onDisconnect={vi.fn()}
      />,
    )
    expect(logoSources()).toContain('/logos/google-drive.svg')
    expect(document.body.textContent).not.toContain('📁')
  })

  it('montre une icône de webhook dessinée, pas un emoji', () => {
    const { container } = render(<IntegrationMark kind="webhooks" />)
    expect(container.querySelector('svg')).not.toBeNull()
    expect(container.textContent).toBe('')
  })

  it('reste décoratif : le titre de la section nomme déjà le service', () => {
    const { container } = render(<IntegrationMark kind="stripe" />)
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('')
  })
})
