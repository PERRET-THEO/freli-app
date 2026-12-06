import type { ClientWizardForm, ClientWizardMode } from './clientWizard'

/**
 * Que perd-on en quittant l'assistant « Nouveau projet » ?
 * - clean : rien, on laisse partir ;
 * - unsaved : la saisie n'est pas enregistrée ;
 * - not-sent : le projet est créé mais son lien n'est pas encore parti (contrat à finaliser).
 */
export type NewProjectLeaveState = 'clean' | 'unsaved' | 'not-sent'

export type NewProjectLeaveInput = {
  linkGenerated: boolean
  projectCreated: boolean
  clientMode: ClientWizardMode
  /** Fiche d'un client existant affichée en lecture seule (simplement choisi). */
  clientFieldsLocked: boolean
  form: ClientWizardForm
  projectNameEdited: boolean
  checklistItemCount: number
  price: string
}

const TYPED_CLIENT_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'companyName',
  'companyType',
  'siret',
  'vatNumber',
  'addressStreet',
  'postalCode',
  'city',
  'website',
  'industry',
  'companySize',
  'notes',
] as const satisfies readonly (keyof ClientWizardForm)[]

function hasTypedClientInfo(form: ClientWizardForm): boolean {
  return TYPED_CLIENT_FIELDS.some((field) => form[field].trim() !== '')
}

export function newProjectLeaveState(input: NewProjectLeaveInput): NewProjectLeaveState {
  if (input.linkGenerated) return 'clean'
  if (input.projectCreated) return 'not-sent'
  if (input.checklistItemCount > 0 || input.price.trim() !== '' || input.projectNameEdited) {
    return 'unsaved'
  }
  if (input.clientMode === 'existing') return input.clientFieldsLocked ? 'clean' : 'unsaved'
  return hasTypedClientInfo(input.form) ? 'unsaved' : 'clean'
}
