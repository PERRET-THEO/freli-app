import { describe, expect, it } from 'vitest'
import type { ClientWizardForm } from './clientWizard'
import { newProjectLeaveState, type NewProjectLeaveInput } from './newProjectLeaveGuard'

const emptyForm: ClientWizardForm = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  isCompany: false,
  companyName: '',
  companyType: '',
  siret: '',
  vatNumber: '',
  siren: '',
  codeNaf: '',
  legalSource: null,
  addressStreet: '',
  postalCode: '',
  city: '',
  country: 'France',
  website: '',
  industry: '',
  companySize: '',
  notes: '',
}

function input(overrides: Partial<NewProjectLeaveInput> = {}): NewProjectLeaveInput {
  return {
    linkGenerated: false,
    projectCreated: false,
    clientMode: 'new',
    clientFieldsLocked: false,
    form: emptyForm,
    projectNameEdited: false,
    checklistItemCount: 0,
    price: '',
    ...overrides,
  }
}

describe('newProjectLeaveState', () => {
  it('laisse partir sans alerte quand rien n’a été saisi', () => {
    expect(newProjectLeaveState(input())).toBe('clean')
  })

  it('alerte dès qu’une information du nouveau client est saisie', () => {
    expect(newProjectLeaveState(input({ form: { ...emptyForm, firstName: 'Léa' } }))).toBe('unsaved')
    expect(newProjectLeaveState(input({ form: { ...emptyForm, notes: 'Rappeler lundi' } }))).toBe('unsaved')
  })

  it('ignore le pays prérempli et une saisie faite seulement d’espaces', () => {
    expect(newProjectLeaveState(input({ form: { ...emptyForm, lastName: '   ' } }))).toBe('clean')
  })

  it('ne compte pas un client existant simplement choisi', () => {
    const chosen = { ...emptyForm, firstName: 'Théo', lastName: 'Perret', email: 'theo@exemple.fr' }
    expect(
      newProjectLeaveState(input({ clientMode: 'existing', clientFieldsLocked: true, form: chosen })),
    ).toBe('clean')
  })

  it('alerte quand la fiche d’un client existant est en cours de modification', () => {
    expect(newProjectLeaveState(input({ clientMode: 'existing', clientFieldsLocked: false }))).toBe(
      'unsaved',
    )
  })

  it('alerte quand la checklist, le prix ou le nom du projet ont été préparés', () => {
    expect(newProjectLeaveState(input({ checklistItemCount: 2 }))).toBe('unsaved')
    expect(newProjectLeaveState(input({ price: '650' }))).toBe('unsaved')
    expect(newProjectLeaveState(input({ projectNameEdited: true }))).toBe('unsaved')
  })

  it('signale un projet créé dont le lien n’est pas encore parti', () => {
    expect(newProjectLeaveState(input({ projectCreated: true }))).toBe('not-sent')
  })

  it('laisse partir une fois le lien généré', () => {
    expect(
      newProjectLeaveState(input({ projectCreated: true, linkGenerated: true, price: '650' })),
    ).toBe('clean')
  })
})
