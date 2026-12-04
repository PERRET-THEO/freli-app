import type { ChecklistItemStatus } from './status'

export type PortalStepUiStatus = ChecklistItemStatus | 'active' | 'locked'

type PortalStepUiStatusInput = {
  derived: ChecklistItemStatus
  isPayment: boolean
  paymentUnlocked: boolean
  isFirstIncomplete: boolean
}

/**
 * Pastille d'une étape du portail client. Le cadenas est réservé au paiement
 * réellement verrouillé : une étape à venir que le client peut ouvrir garde son numéro.
 */
export function portalStepUiStatus({
  derived,
  isPayment,
  paymentUnlocked,
  isFirstIncomplete,
}: PortalStepUiStatusInput): PortalStepUiStatus {
  if (derived === 'submitted' || derived === 'validated' || derived === 'changes_requested') {
    return derived
  }
  if (isPayment && !paymentUnlocked) return 'locked'
  if (isFirstIncomplete) return 'active'
  return 'todo'
}
