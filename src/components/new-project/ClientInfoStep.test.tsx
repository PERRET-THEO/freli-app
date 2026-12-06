import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ClientInfoStep } from './ClientInfoStep'

type Props = ComponentProps<typeof ClientInfoStep>

function renderStep(overrides: Partial<Props> = {}) {
  const props: Props = {
    clientMode: 'new',
    onClientModeChange: vi.fn(),
    selectedClientId: null,
    selectedClientLabel: null,
    firstName: '',
    lastName: '',
    clientEmail: '',
    phone: '',
    isCompany: false,
    companyName: '',
    companyType: '',
    siret: '',
    vatNumber: '',
    showExtra: false,
    addressStreet: '',
    postalCode: '',
    city: '',
    country: 'France',
    website: '',
    industry: '',
    companySize: '',
    notes: '',
    projectName: '',
    fieldErrors: {},
    error: null,
    readOnly: false,
    emailConflict: null,
    conflictDecision: null,
    mergeChanges: [],
    emailLookupLoading: false,
    clientSearchQuery: '',
    clientSearchResults: [],
    clientSearchLoading: false,
    onClientSearchQueryChange: vi.fn(),
    onSelectExistingClient: vi.fn(),
    onClearSelectedClient: vi.fn(),
    onEditExistingClient: vi.fn(),
    onConflictAttach: vi.fn(),
    onConflictUpdate: vi.fn(),
    onConflictCancel: vi.fn(),
    onConflictChangeDecision: vi.fn(),
    onFirstNameChange: vi.fn(),
    onLastNameChange: vi.fn(),
    onClientEmailChange: vi.fn(),
    onClientEmailBlur: vi.fn(),
    onPhoneChange: vi.fn(),
    onIsCompanyChange: vi.fn(),
    onCompanyNameChange: vi.fn(),
    onCompanyTypeChange: vi.fn(),
    onSiretChange: vi.fn(),
    onVatNumberChange: vi.fn(),
    onShowExtraToggle: vi.fn(),
    onAddressStreetChange: vi.fn(),
    onPostalCodeChange: vi.fn(),
    onCityChange: vi.fn(),
    onCountryChange: vi.fn(),
    onWebsiteChange: vi.fn(),
    onIndustryChange: vi.fn(),
    onCompanySizeChange: vi.fn(),
    onNotesChange: vi.fn(),
    onProjectNameChange: vi.fn(),
    onCompanySelect: vi.fn(),
    onLegalManualEdit: vi.fn(),
    onSubmit: vi.fn(),
    ...overrides,
  }
  render(<ClientInfoStep {...props} />)
  return props
}

describe('ClientInfoStep', () => {
  afterEach(cleanup)

  it('donne un vrai libellé à chaque champ du nouveau client', () => {
    renderStep()
    for (const label of [/^Prénom/, /^Nom$/, /^Email professionnel/, /^Téléphone/, /^Nom du projet/]) {
      expect(screen.getByLabelText(label)).toBeTruthy()
    }
  })

  it('signale le téléphone comme facultatif', () => {
    renderStep()
    expect(screen.getByText('(facultatif)')).toBeTruthy()
  })

  it('relie l’erreur au champ concerné', () => {
    renderStep({ fieldErrors: { email: 'L’email est obligatoire.' } })
    const email = screen.getByLabelText(/^Email professionnel/)
    expect(email.getAttribute('aria-invalid')).toBe('true')
    const describedBy = email.getAttribute('aria-describedby') ?? ''
    expect(document.getElementById(describedBy.split(' ').pop() ?? '')?.textContent).toBe(
      'L’email est obligatoire.',
    )
  })

  it('nomme les champs de l’entreprise, de l’adresse et des infos complémentaires', () => {
    renderStep({ isCompany: true, showExtra: true, readOnly: true })
    for (const label of [
      'Nom de l’entreprise',
      'Forme juridique',
      'SIRET',
      'N° de TVA intracommunautaire',
      'Adresse',
      'Code postal',
      'Ville',
      'Pays',
      'Site web',
      'Secteur d’activité',
      'Notes',
    ]) {
      expect(screen.getByLabelText(label)).toBeTruthy()
    }
  })

  it('nomme la recherche de client existant', () => {
    renderStep({ clientMode: 'existing' })
    expect(screen.getByLabelText('Rechercher un client')).toBeTruthy()
  })

  it('indique la taille d’entreprise choisie', () => {
    const props = renderStep({ showExtra: true, companySize: '2-5' })
    const group = screen.getByRole('group', { name: 'Taille de l’entreprise' })
    expect(group).toBeTruthy()
    expect(screen.getByRole('button', { name: '2-5' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: '6-20' }))
    expect(props.onCompanySizeChange).toHaveBeenCalledWith('6-20')
  })

  it('indique le type de client sélectionné', () => {
    renderStep({ clientMode: 'new' })
    expect(screen.getByRole('button', { name: 'Nouveau client' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'Client existant' }).getAttribute('aria-pressed')).toBe('false')
  })
})
