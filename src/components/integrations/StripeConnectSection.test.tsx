import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StripeConnectSection } from './StripeConnectSection'

afterEach(cleanup)

function renderSection(connected: boolean) {
  render(
    <StripeConnectSection
      connected={connected}
      isSaving={false}
      stripeAccountId={connected ? 'acct_123456789' : undefined}
      stripeCheckoutReady={connected}
      stripeError={null}
      onStartOnboarding={vi.fn()}
      onOpenDashboard={vi.fn()}
      onDisconnect={vi.fn()}
    />,
  )
  return document.body.textContent ?? ''
}

describe('StripeConnectSection', () => {
  it('n’expose plus le vocabulaire technique de Stripe au freelance', () => {
    for (const connected of [false, true]) {
      const text = renderSection(connected)
      for (const jargon of ['Connect Express', 'Stripe Connect', 'Webhook', 'endpoint', 'checkout.session', 'payment_intent']) {
        expect(text).not.toContain(jargon)
      }
      cleanup()
    }
  })

  it('explique toujours où va l’argent', () => {
    expect(renderSection(false)).toContain('votre compte Stripe')
  })
})
