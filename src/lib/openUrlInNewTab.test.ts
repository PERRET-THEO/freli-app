import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { openUrlInNewTab } from './openUrlInNewTab'

type FakeTab = {
  closed: boolean
  opener: unknown
  close: ReturnType<typeof vi.fn>
  location: { replace: ReturnType<typeof vi.fn> }
  document: Document
}

function fakeTab(): FakeTab {
  const tab: FakeTab = {
    closed: false,
    opener: window,
    close: vi.fn(() => {
      tab.closed = true
    }),
    location: { replace: vi.fn() },
    document: document.implementation.createHTMLDocument(''),
  }
  return tab
}

let openSpy: MockInstance<typeof window.open>
let tab: FakeTab

beforeEach(() => {
  tab = fakeTab()
  openSpy = vi.spyOn(window, 'open').mockImplementation(() => tab as unknown as Window)
})

afterEach(() => {
  openSpy.mockRestore()
})

describe('openUrlInNewTab', () => {
  it('ouvre l’onglet tout de suite, avant d’avoir l’URL (sinon Safari le bloque)', () => {
    let resolveUrl: (url: string) => void = () => {}
    void openUrlInNewTab(() => new Promise<string>((resolve) => (resolveUrl = resolve)))
    expect(openSpy).toHaveBeenCalledTimes(1)
    expect(openSpy).toHaveBeenCalledWith('', '_blank')
    expect(tab.location.replace).not.toHaveBeenCalled()
    resolveUrl('https://exemple.fr')
  })

  it('affiche un message d’attente dans l’onglet ouvert', () => {
    void openUrlInNewTab(() => new Promise<string>(() => {}), { loadingMessage: 'Ouverture de Stripe…' })
    expect(tab.document.body.textContent).toContain('Ouverture de Stripe…')
    expect(tab.document.querySelector('meta[name="viewport"]')).not.toBeNull()
  })

  it('envoie l’onglet vers l’URL obtenue, sans lien vers la page d’origine', async () => {
    await expect(openUrlInNewTab(async () => 'https://connect.stripe.com/express/abc')).resolves.toBe(true)
    expect(tab.location.replace).toHaveBeenCalledWith('https://connect.stripe.com/express/abc')
    expect(tab.opener).toBeNull()
    expect(tab.close).not.toHaveBeenCalled()
  })

  it('referme l’onglet quand aucune URL n’est disponible', async () => {
    await expect(openUrlInNewTab(async () => null)).resolves.toBe(false)
    expect(tab.close).toHaveBeenCalled()
    expect(tab.location.replace).not.toHaveBeenCalled()
  })

  it('referme l’onglet et transmet l’erreur quand la récupération échoue', async () => {
    await expect(
      openUrlInNewTab(async () => {
        throw new Error('Compte Stripe inaccessible')
      }),
    ).rejects.toThrow('Compte Stripe inaccessible')
    expect(tab.close).toHaveBeenCalled()
  })

  it('ouvre l’URL dans l’onglet actuel si le navigateur refuse le nouvel onglet', async () => {
    openSpy.mockImplementation(() => null)
    await expect(openUrlInNewTab(async () => 'https://exemple.fr/doc.pdf')).resolves.toBe(true)
    expect(openSpy).toHaveBeenLastCalledWith('https://exemple.fr/doc.pdf', '_self')
  })

  it('ne relance rien si l’utilisateur a fermé l’onglet entre-temps', async () => {
    await expect(
      openUrlInNewTab(async () => {
        tab.close()
        return 'https://exemple.fr'
      }),
    ).resolves.toBe(true)
    expect(tab.location.replace).not.toHaveBeenCalled()
    expect(openSpy).toHaveBeenCalledTimes(1)
  })
})
