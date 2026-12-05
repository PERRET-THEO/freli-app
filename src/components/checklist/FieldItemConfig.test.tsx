import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDraftItem, type DraftChecklistItem } from '../../lib/checklist'
import { FieldItemConfig } from './FieldItemConfig'

const saveAgencyBookingUrl = vi.fn()

vi.mock('../../lib/agencyBookingUrl', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/agencyBookingUrl')>()
  return {
    ...actual,
    saveAgencyBookingUrl: (...args: unknown[]) => saveAgencyBookingUrl(...args),
  }
})

const DEFAULT_URL = 'https://calendly.com/mon-agence/kickoff'

type HarnessProps = {
  initial?: Partial<DraftChecklistItem>
  defaultScheduleUrl?: string | null
  defaultScheduleUrlSupported?: boolean
  context?: 'project' | 'template'
  onDefaultScheduleUrlSaved?: (url: string) => void
}

/** Rend l'éditeur avec un état local, comme ChecklistItemsEditor. */
function Harness({
  initial,
  defaultScheduleUrl = null,
  defaultScheduleUrlSupported = true,
  context = 'project',
  onDefaultScheduleUrlSaved,
}: HarnessProps) {
  const [item, setItem] = useState<DraftChecklistItem>(() =>
    createDraftItem('Rendez-vous de lancement', 'schedule', initial),
  )
  const [defaultUrl, setDefaultUrl] = useState(defaultScheduleUrl)
  return (
    <>
      <FieldItemConfig
        item={item}
        priceEur={null}
        onChange={(patch) => setItem((current) => ({ ...current, ...patch }))}
        agencyId="agence-1"
        context={context}
        defaultScheduleUrl={defaultUrl}
        defaultScheduleUrlSupported={defaultScheduleUrlSupported}
        onDefaultScheduleUrlSaved={(url) => {
          setDefaultUrl(url)
          onDefaultScheduleUrlSaved?.(url)
        }}
      />
      <output data-testid="schedule-url">{item.scheduleUrl ?? ''}</output>
    </>
  )
}

describe('FieldItemConfig — étape « Prise de rendez-vous »', () => {
  beforeEach(() => {
    saveAgencyBookingUrl.mockReset()
  })
  afterEach(cleanup)

  it('affiche le lien par défaut de l’agence quand l’étape n’a pas de lien propre', () => {
    render(<Harness defaultScheduleUrl={DEFAULT_URL} />)

    expect(screen.getByText(/votre lien par défaut/i)).toBeTruthy()
    expect(screen.getByText('calendly.com/mon-agence/kickoff')).toBeTruthy()
    expect(screen.queryByLabelText(/lien de réservation/i)).toBeNull()

    const manage = screen.getByRole('link', { name: /gérer dans paramètres/i })
    expect(manage.getAttribute('href')).toBe('/dashboard/settings/agence')
    expect(manage.getAttribute('target')).toBe('_blank')
    expect(manage.getAttribute('rel')).toBe('noreferrer')
  })

  it('permet de surcharger le lien pour ce projet puis de revenir au défaut', () => {
    render(<Harness defaultScheduleUrl={DEFAULT_URL} />)

    fireEvent.click(screen.getByRole('button', { name: 'Utiliser un autre lien pour ce projet' }))
    const input = screen.getByLabelText(/lien de réservation/i)
    fireEvent.change(input, { target: { value: 'https://cal.com/agence/projet-x' } })
    expect(screen.getByTestId('schedule-url').textContent).toBe('https://cal.com/agence/projet-x')

    fireEvent.click(screen.getByRole('button', { name: 'Revenir au lien par défaut' }))
    expect(screen.getByTestId('schedule-url').textContent).toBe('')
    expect(screen.queryByLabelText(/lien de réservation/i)).toBeNull()
    expect(screen.getByText('calendly.com/mon-agence/kickoff')).toBeTruthy()
  })

  it('ouvre directement le champ quand l’étape a déjà son propre lien', () => {
    render(
      <Harness
        defaultScheduleUrl={DEFAULT_URL}
        initial={{ scheduleUrl: 'https://cal.com/agence/projet-x' }}
      />,
    )
    expect(
      (screen.getByLabelText(/lien de réservation/i) as HTMLInputElement).value,
    ).toBe('https://cal.com/agence/projet-x')
    expect(screen.getByRole('button', { name: 'Revenir au lien par défaut' })).toBeTruthy()
  })

  it('parle de modèle dans l’éditeur de modèles', () => {
    render(<Harness defaultScheduleUrl={DEFAULT_URL} context="template" />)
    expect(
      screen.getByRole('button', { name: 'Utiliser un autre lien pour ce modèle' }),
    ).toBeTruthy()
  })

  it('sans défaut : montre le champ, sans lien vers Paramètres ni bouton tant que le lien est invalide', () => {
    render(<Harness />)
    const input = screen.getByLabelText(/lien de réservation/i)
    expect(screen.getByText(/Calendly ou Cal\.com recommandés/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /gérer dans paramètres/i })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Enregistrer comme lien par défaut' })).toBeNull()

    fireEvent.change(input, { target: { value: 'http://calendly.com/x' } })
    expect(screen.queryByRole('button', { name: 'Enregistrer comme lien par défaut' })).toBeNull()
  })

  it('enregistre le lien saisi comme lien par défaut de l’agence', async () => {
    let resolveSave: (url: string) => void = () => {}
    saveAgencyBookingUrl.mockImplementation(
      () => new Promise<string>((resolve) => (resolveSave = resolve)),
    )
    const onSaved = vi.fn()
    render(<Harness onDefaultScheduleUrlSaved={onSaved} />)

    fireEvent.change(screen.getByLabelText(/lien de réservation/i), {
      target: { value: 'https://calendly.com/mon-agence/kickoff' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer comme lien par défaut' }))

    expect(saveAgencyBookingUrl).toHaveBeenCalledWith(
      'agence-1',
      'https://calendly.com/mon-agence/kickoff',
    )
    const pending = screen.getByRole('button', { name: 'Enregistrement…' }) as HTMLButtonElement
    expect(pending.disabled).toBe(true)

    resolveSave(DEFAULT_URL)
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(DEFAULT_URL))
    expect(screen.getByTestId('schedule-url').textContent).toBe('')
    expect(screen.getByText(/votre lien par défaut/i)).toBeTruthy()
  })

  it('affiche l’erreur si l’enregistrement échoue', async () => {
    saveAgencyBookingUrl.mockRejectedValue(
      new Error('Impossible d’enregistrer le lien par défaut. Réessayez.'),
    )
    render(<Harness />)
    fireEvent.change(screen.getByLabelText(/lien de réservation/i), {
      target: { value: 'https://calendly.com/mon-agence/kickoff' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer comme lien par défaut' }))

    expect(await screen.findByText('Impossible d’enregistrer le lien par défaut. Réessayez.')).toBeTruthy()
    expect(screen.getByTestId('schedule-url').textContent).toBe(
      'https://calendly.com/mon-agence/kickoff',
    )
  })

  it('ne propose pas l’enregistrement tant que la base ne gère pas le lien par défaut', () => {
    render(<Harness defaultScheduleUrlSupported={false} />)
    fireEvent.change(screen.getByLabelText(/lien de réservation/i), {
      target: { value: 'https://calendly.com/mon-agence/kickoff' },
    })
    expect(screen.queryByRole('button', { name: 'Enregistrer comme lien par défaut' })).toBeNull()
  })
})
