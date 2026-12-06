import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PortalCompletedState } from './PortalCompletedState'

function renderDone() {
  render(
    <PortalCompletedState
      clientName="Léa"
      agencyName="Studio Nord"
      items={[{ id: '1', label: 'Brief du projet' }]}
      paymentLifecycle={null}
      awaitingPaymentConfirmation={false}
      paymentNotice={null}
      checkoutUrl={null}
      checkoutTriggerError={false}
    />,
  )
}

describe('PortalCompletedState', () => {
  afterEach(cleanup)

  it('annonce la fin en mots simples', () => {
    renderDone()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('C’est tout bon !')
    expect(screen.queryByText(/Onboarding/)).toBeNull()
  })

  it('n’affiche plus d’émoji décoratif', () => {
    renderDone()
    expect(document.body.textContent).not.toContain('🎉')
  })
})
