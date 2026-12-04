import { describe, expect, it } from 'vitest'
import { portalStepUiStatus } from './portalStepStatus'

const base = { derived: 'todo' as const, isPayment: false, paymentUnlocked: true, isFirstIncomplete: false }

describe('portalStepUiStatus', () => {
  it('garde le statut validé, soumis ou à corriger', () => {
    expect(portalStepUiStatus({ ...base, derived: 'validated' })).toBe('validated')
    expect(portalStepUiStatus({ ...base, derived: 'submitted' })).toBe('submitted')
    expect(portalStepUiStatus({ ...base, derived: 'changes_requested' })).toBe('changes_requested')
  })

  it("marque l'étape en cours comme active", () => {
    expect(portalStepUiStatus({ ...base, isFirstIncomplete: true })).toBe('active')
  })

  it('verrouille le paiement tant qu’il n’est pas débloqué', () => {
    expect(portalStepUiStatus({ ...base, isPayment: true, paymentUnlocked: false })).toBe('locked')
    expect(
      portalStepUiStatus({ ...base, isPayment: true, paymentUnlocked: false, isFirstIncomplete: true }),
    ).toBe('locked')
  })

  it('affiche une étape à venir ouvrable comme « à faire », pas verrouillée', () => {
    expect(portalStepUiStatus(base)).toBe('todo')
    expect(portalStepUiStatus({ ...base, isPayment: true, paymentUnlocked: true })).toBe('todo')
  })
})
