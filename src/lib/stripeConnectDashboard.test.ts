import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }))
vi.mock('./supabase', () => ({ supabase: { functions: { invoke } } }))

import { openStripeExpressDashboard } from './stripeConnectDashboard'

describe('openStripeExpressDashboard', () => {
  let tab: { closed: boolean; opener: unknown; close: ReturnType<typeof vi.fn>; location: { replace: ReturnType<typeof vi.fn> }; document: Document }
  let openSpy: MockInstance<typeof window.open>

  beforeEach(() => {
    invoke.mockReset()
    tab = {
      closed: false,
      opener: window,
      close: vi.fn(),
      location: { replace: vi.fn() },
      document: document.implementation.createHTMLDocument(''),
    }
    openSpy = vi.spyOn(window, 'open').mockImplementation(() => tab as unknown as Window)
  })

  afterEach(() => openSpy.mockRestore())

  it('ouvre l’onglet dès le clic puis l’envoie vers l’espace Stripe', async () => {
    invoke.mockResolvedValue({ data: { url: 'https://connect.stripe.com/express/acct_1/xyz' }, error: null })
    const pending = openStripeExpressDashboard()
    expect(openSpy).toHaveBeenCalledWith('', '_blank')
    await pending
    expect(tab.location.replace).toHaveBeenCalledWith('https://connect.stripe.com/express/acct_1/xyz')
  })

  it('referme l’onglet et explique quoi faire quand le compte est inaccessible', async () => {
    invoke.mockResolvedValue({ data: { error: 'Compte Stripe non connecté. Reliez Stripe dans Intégrations.' }, error: null })
    await expect(openStripeExpressDashboard()).rejects.toThrow(/Reconnectez Stripe/)
    expect(tab.close).toHaveBeenCalled()
  })

  it('referme l’onglet quand Stripe ne renvoie pas de lien', async () => {
    invoke.mockResolvedValue({ data: {}, error: null })
    await expect(openStripeExpressDashboard()).rejects.toThrow('Lien Stripe indisponible')
    expect(tab.close).toHaveBeenCalled()
  })
})
