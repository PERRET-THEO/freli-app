import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const agencyRow = {
  id: 'a1',
  name: 'Studio Kretz',
  logo_url: null,
  plan: 'freli',
  brand_color: '#5b6ef5',
  tagline: 'Studio créatif',
  portal_welcome_message: null,
  contact_email: null,
  contact_phone: null,
  portal_help_title: 'Besoin d’aide ?',
  portal_help_text: null,
  portal_availability: null,
  portfolio_url: null,
  portfolio_label: null,
  auto_reminders_enabled: true,
  auto_reminders_delay_hours: 48,
  ai_extraction_enabled: false,
  ai_reminders_enabled: false,
  ai_contracts_enabled: false,
  legal_form: '',
  address_street: '',
  address_postal_code: '',
  address_city: '',
  siret: '',
  share_capital: '',
  vat_number: '',
  rcs_city: '',
  siren: '',
  code_naf: '',
  source_donnees_legales: null,
}

const updates: Array<Record<string, unknown>> = []
const updateUser = vi.fn(async () => ({ error: null }))
const bookingState = { supported: true, url: 'https://calendly.com/kretz/lancement' as string | null }

function builder(table: string) {
  let pendingUpdate: Record<string, unknown> | null = null
  const result = () =>
    table === 'agencies'
      ? { data: { ...agencyRow, ...(pendingUpdate ?? {}) }, error: null }
      : { data: null, error: null }
  const chain: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'neq', 'gte', 'in', 'order', 'limit', 'is']) {
    chain[m] = () => chain
  }
  chain.update = (payload: Record<string, unknown>) => {
    pendingUpdate = payload
    updates.push(payload)
    return chain
  }
  chain.maybeSingle = async () => result()
  chain.single = async () => result()
  chain.then = (resolve: (v: unknown) => void) => resolve({ data: [], count: 0, error: null })
  return chain
}

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: async () => ({
        data: { user: { id: 'u1', email: 'theo@kretz.fr', user_metadata: { first_name: 'Théo' } } },
      }),
      updateUser: (...args: unknown[]) => updateUser(...(args as [])),
      signOut: async () => ({ error: null }),
    },
    from: (table: string) => builder(table),
    storage: { from: () => ({ upload: async () => ({ error: null }), getPublicUrl: () => ({ data: { publicUrl: '' } }) }) },
  },
}))
vi.mock('../lib/agency', () => ({ getOrCreateAgency: async () => ({ id: 'a1' }) }))
vi.mock('../lib/agencyQueries', async (importActual) => ({
  ...(await importActual<typeof import('../lib/agencyQueries')>()),
  mergeAgencyWithAiFlags: async (row: unknown) => row,
}))
vi.mock('../lib/agencyBookingUrl', async (importActual) => ({
  ...(await importActual<typeof import('../lib/agencyBookingUrl')>()),
  fetchAgencyBookingUrl: async () => ({ ...bookingState }),
}))
vi.mock('../lib/billing/saasCheckout', () => ({ fetchBillingAccount: async () => null }))
vi.mock('../contexts/AgencyContext', () => ({
  useAgencySession: () => ({ isOwner: true, userId: 'u1', setDisplayName: vi.fn(), loading: false }),
}))
vi.mock('../components/DashboardLayout', () => ({
  DashboardLayout: ({ children, title }: { children: React.ReactNode; title?: string }) => (
    <main>
      {title ? <h1>{title}</h1> : null}
      {children}
    </main>
  ),
}))
vi.mock('../components/settings/TeamMembersPanel', () => ({ TeamMembersPanel: () => null }))
vi.mock('../components/settings/BillingStatusPanel', () => ({ BillingStatusPanel: () => null }))
vi.mock('../components/settings/AiUsagePanel', () => ({ AiUsagePanel: () => null }))
vi.mock('../components/settings/PortalPreviewLink', () => ({ PortalPreviewLink: () => null }))
vi.mock('../components/company/CompanySearchAutocomplete', () => ({
  CompanySearchAutocomplete: () => null,
}))

import { Settings } from './Settings'

let desktop = true

function renderSettings(initial = '/dashboard/settings/agence') {
  const router = createMemoryRouter(
    [
      { path: '/dashboard/settings/*', element: <Settings /> },
      { path: '/dashboard/integrations', element: <p>Page Intégrations</p> },
    ],
    { initialEntries: [initial] },
  )
  render(<RouterProvider router={router} />)
  return router
}

const saveBar = () => screen.queryByRole('region', { name: 'Modifications non enregistrées' })

// jsdom fournit son propre AbortSignal, que le Request de Node refuse lors des navigations
// du routeur « data » : on retire le signal dans les tests (sans effet sur le comportement testé).
const NativeRequest = globalThis.Request
class TestRequest extends NativeRequest {
  constructor(input: RequestInfo | URL, init: RequestInit = {}) {
    super(input, { ...init, signal: undefined })
  }
}

beforeEach(() => {
  desktop = true
  bookingState.supported = true
  bookingState.url = 'https://calendly.com/kretz/lancement'
  vi.stubGlobal('Request', TestRequest)
  Element.prototype.scrollTo = () => {}
  Element.prototype.scrollIntoView = () => {}
  window.scrollTo = () => {}
  updates.length = 0
  updateUser.mockClear()
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width: 1024px') ? desktop : false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Paramètres : pages et navigation', () => {
  it('ouvre le profil de l’agence par défaut sur ordinateur', async () => {
    renderSettings('/dashboard/settings')
    expect(await screen.findByLabelText('Nom de l’agence')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Profil de l’agence/ }).getAttribute('aria-current')).toBe('page')
  })

  it('affiche la liste des pages sur mobile', async () => {
    desktop = false
    renderSettings('/dashboard/settings')
    expect(await screen.findByRole('link', { name: /Relances/ })).toBeTruthy()
    expect(screen.queryByLabelText('Nom de l’agence')).toBeNull()
    expect(screen.getByRole('button', { name: 'Se déconnecter' })).toBeTruthy()
  })

  it('redirige les anciens liens à ancre vers la bonne page', async () => {
    const router = renderSettings('/dashboard/settings#settings-legal')
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/settings/legal'))
  })
})

describe('Paramètres : une seule barre d’enregistrement', () => {
  it('n’affiche aucune barre tant que rien ne change', async () => {
    renderSettings()
    await screen.findByLabelText('Nom de l’agence')
    expect(saveBar()).toBeNull()
  })

  it('garde les modifications d’une page à l’autre et les enregistre en une fois', async () => {
    const router = renderSettings()
    fireEvent.change(await screen.findByLabelText('Nom de l’agence'), {
      target: { value: 'Studio K' },
    })
    await router.navigate('/dashboard/settings/portail')
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.change(await screen.findByLabelText(/^Sous-titre/), { target: { value: 'Studio à Lyon' } })

    const bar = saveBar()!
    expect(within(bar).getByText('2 pages modifiées : Profil de l’agence, Portail client')).toBeTruthy()

    fireEvent.click(within(bar).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(saveBar()).toBeNull())
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({ name: 'Studio K', tagline: 'Studio à Lyon' })
    expect(updateUser).not.toHaveBeenCalled()
  })

  it('« Annuler » rétablit les valeurs enregistrées', async () => {
    renderSettings()
    const name = (await screen.findByLabelText('Nom de l’agence')) as HTMLInputElement
    fireEvent.change(name, { target: { value: 'Studio K' } })
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Annuler' }))
    expect(name.value).toBe('Studio Kretz')
    expect(saveBar()).toBeNull()
  })

  it('ramène sur la page du champ en erreur et n’enregistre rien', async () => {
    const router = renderSettings()
    fireEvent.change(await screen.findByLabelText(/Email de contact/), {
      target: { value: 'pas-un-email' },
    })
    await router.navigate('/dashboard/settings/relances')
    await screen.findByLabelText('Heure de début')
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/settings/agence'))
    expect(await screen.findByText(/Adresse email invalide/)).toBeTruthy()
    expect(screen.getByLabelText(/Email de contact/).getAttribute('aria-invalid')).toBe('true')
    expect(updates).toHaveLength(0)
  })

  it('enregistre le prénom sur le compte', async () => {
    renderSettings('/dashboard/settings/compte')
    fireEvent.change(await screen.findByLabelText(/Votre prénom/), { target: { value: 'léa' } })
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ data: { first_name: 'Léa' } }))
    expect(updates).toHaveLength(0)
  })

  it('accepte une plage d’envoi de nuit et explique qu’elle passe minuit', async () => {
    renderSettings('/dashboard/settings/relances')
    fireEvent.change(await screen.findByLabelText('Heure de début'), { target: { value: '20' } })
    expect(screen.getByText(/La plage passe minuit : envoi de 20 h à 19 h le lendemain/)).toBeTruthy()
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0]).toMatchObject({ ai_reminder_send_hour_start: 20 })
  })
})

describe('Paramètres : lien de prise de rendez-vous', () => {
  it('affiche le lien par défaut et l’enregistre avec le profil de l’agence', async () => {
    renderSettings()
    const field = (await screen.findByLabelText(/Lien de prise de rendez-vous/)) as HTMLInputElement
    expect(field.value).toBe('https://calendly.com/kretz/lancement')
    expect(screen.getByText(/Calendly détecté/)).toBeTruthy()

    fireEvent.change(field, { target: { value: 'cal.com/kretz' } })
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0]).toMatchObject({ booking_url: 'https://cal.com/kretz' })
  })

  it('refuse le lien du portail Freli', async () => {
    renderSettings()
    fireEvent.change(await screen.findByLabelText(/Lien de prise de rendez-vous/), {
      target: { value: 'https://app.freli.fr/p/abc' },
    })
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText(/pas le lien du portail Freli/)).toBeTruthy()
    expect(updates).toHaveLength(0)
  })

  it('reste désactivé tant que la base ne gère pas encore le lien', async () => {
    bookingState.supported = false
    bookingState.url = null
    renderSettings()
    const field = (await screen.findByLabelText(/Lien de prise de rendez-vous/)) as HTMLInputElement
    expect(field.disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Nom de l’agence'), { target: { value: 'Studio K' } })
    fireEvent.click(within(saveBar()!).getByRole('button', { name: 'Enregistrer' }))
    await waitFor(() => expect(updates).toHaveLength(1))
    expect(updates[0]).not.toHaveProperty('booking_url')
  })
})

describe('Paramètres : alerte avant de quitter', () => {
  it('prévient avant de quitter les paramètres avec des modifications', async () => {
    const router = renderSettings()
    fireEvent.change(await screen.findByLabelText('Nom de l’agence'), {
      target: { value: 'Studio K' },
    })

    await router.navigate('/dashboard/integrations')
    const dialog = await screen.findByRole('dialog', { name: 'Quitter sans enregistrer ?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Rester sur la page' }))
    expect(router.state.location.pathname).toBe('/dashboard/settings/agence')
    expect((screen.getByLabelText('Nom de l’agence') as HTMLInputElement).value).toBe('Studio K')

    await router.navigate('/dashboard/integrations')
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Quitter sans enregistrer',
      }),
    )
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard/integrations'))
  })

  it('laisse partir sans alerte quand tout est enregistré', async () => {
    const router = renderSettings()
    await screen.findByLabelText('Nom de l’agence')
    await router.navigate('/dashboard/integrations')
    expect(router.state.location.pathname).toBe('/dashboard/integrations')
  })
})

describe('Paramètres : formulaire lisible', () => {
  it.each(['agence', 'legal', 'portail', 'relances', 'ia', 'compte'])(
    'donne un libellé à chaque champ de la page %s',
    async (page) => {
      renderSettings(`/dashboard/settings/${page}`)
      await screen.findAllByRole('heading', { level: 2 })
      const fields = Array.from(
        document.querySelectorAll<HTMLInputElement>('main input, main textarea, main select'),
      ).filter((el) => el.type !== 'file' && el.type !== 'hidden')
      const unlabeled = fields.filter(
        (el) =>
          !(el.labels && el.labels.length > 0) &&
          !el.getAttribute('aria-label') &&
          !el.getAttribute('aria-labelledby'),
      )
      expect(unlabeled.map((el) => el.outerHTML.slice(0, 80))).toEqual([])
    },
  )

  it('rapatrie la rédaction des relances par l’IA dans Relances', async () => {
    renderSettings('/dashboard/settings/relances')
    expect(await screen.findByRole('switch', { name: 'Rédiger les relances avec l’IA' })).toBeTruthy()
  })
})
