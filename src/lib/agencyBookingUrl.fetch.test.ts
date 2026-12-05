import { beforeEach, describe, expect, it, vi } from 'vitest'

const maybeSingle = vi.fn()

vi.mock('./supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  },
}))

describe('fetchAgencyBookingUrl', () => {
  beforeEach(() => {
    vi.resetModules()
    maybeSingle.mockReset()
  })

  it('ne réinterroge pas la base une fois la colonne reconnue absente (évite les erreurs 400 en boucle)', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { code: '42703', message: 'column agencies.booking_url does not exist' } })
    const { fetchAgencyBookingUrl } = await import('./agencyBookingUrl')
    expect(await fetchAgencyBookingUrl('a1')).toEqual({ supported: false, url: null })
    expect(await fetchAgencyBookingUrl('a1')).toEqual({ supported: false, url: null })
    expect(maybeSingle).toHaveBeenCalledTimes(1)
  })

  it('réessaie après une erreur passagère (réseau)', async () => {
    maybeSingle
      .mockResolvedValueOnce({ data: null, error: { code: '', message: 'Failed to fetch' } })
      .mockResolvedValueOnce({ data: { booking_url: 'https://cal.com/k' }, error: null })
    const { fetchAgencyBookingUrl } = await import('./agencyBookingUrl')
    expect(await fetchAgencyBookingUrl('a1')).toEqual({ supported: false, url: null })
    expect(await fetchAgencyBookingUrl('a1')).toEqual({ supported: true, url: 'https://cal.com/k' })
  })
})
