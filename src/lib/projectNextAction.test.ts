import { describe, expect, it } from 'vitest'
import { projectNextAction, type NextActionInput } from './projectNextAction'

const now = new Date('2026-12-04T10:00:00.000Z').getTime()

function input(overrides: Partial<NextActionInput> = {}): NextActionInput {
  return {
    status: 'in_progress',
    derivedStatus: 'waiting_client',
    clientName: 'Marie Durand',
    clientEmail: 'marie@exemple.fr',
    clientPhone: null,
    inviteStatus: 'sent',
    paymentFailed: false,
    awaiting: { count: 0, firstLabel: null, firstItemId: null, since: null },
    pendingExtractions: 0,
    draftReminders: 0,
    unreachable: false,
    consecutiveAutoReminders: 0,
    totalCount: 4,
    allSettled: false,
    clientNext: { label: 'Logo', since: '2026-12-02T10:00:00.000Z', late: false },
    ...overrides,
  }
}

describe('projectNextAction', () => {
  it('ne demande rien quand le client a la main, et dit ce qu’il doit envoyer', () => {
    const next = projectNextAction(input(), now)

    expect(next).toEqual({
      tone: 'neutral',
      message: 'Rien à faire pour l’instant : Marie Durand doit envoyer «\u00a0Logo\u00a0».',
      action: null,
      secondary: null,
    })
  })

  it('propose de relancer quand le client est en retard', () => {
    const next = projectNextAction(
      input({
        derivedStatus: 'stalled',
        clientNext: { label: 'Logo', since: '2026-11-25T10:00:00.000Z', late: true },
      }),
      now,
    )

    expect(next.tone).toBe('late')
    expect(next.message).toBe('Marie Durand n’a pas envoyé «\u00a0Logo\u00a0» depuis 9 j.')
    expect(next.action).toEqual({ kind: 'send_reminder', label: 'Relancer' })
  })

  it('demande de valider ce que le client a transmis, en ciblant l’étape', () => {
    const next = projectNextAction(
      input({
        awaiting: { count: 1, firstLabel: 'Brief', firstItemId: 'item-1', since: '2026-12-02T10:00:00.000Z' },
      }),
      now,
    )

    expect(next.tone).toBe('accent')
    expect(next.message).toBe('«\u00a0Brief\u00a0» attend votre validation depuis 2 j.')
    expect(next.action).toEqual({ kind: 'review', label: 'Valider', targetId: 'checklist-item-item-1' })
  })

  it('compte les éléments à valider quand il y en a plusieurs', () => {
    const next = projectNextAction(
      input({ awaiting: { count: 3, firstLabel: 'Brief', firstItemId: 'i', since: null } }),
      now,
    )

    expect(next.message).toBe('3 éléments transmis attendent votre validation, dont «\u00a0Brief\u00a0».')
  })

  it('propose d’appeler un client injoignable, et de reprendre les relances ensuite', () => {
    const next = projectNextAction(
      input({ unreachable: true, consecutiveAutoReminders: 4, clientPhone: '06 12 34 56 78' }),
      now,
    )

    expect(next.tone).toBe('late')
    expect(next.message).toBe(
      'Marie Durand ne répond plus après 4 relances : les relances automatiques sont suspendues.',
    )
    expect(next.action).toEqual({ kind: 'call', label: 'Appeler', href: 'tel:+33612345678' })
    expect(next.secondary).toEqual({ kind: 'reset_cap', label: 'J’ai contacté le client' })
  })

  it('propose d’écrire au client injoignable quand son numéro est inconnu', () => {
    const next = projectNextAction(input({ unreachable: true, consecutiveAutoReminders: 3 }), now)

    expect(next.action).toEqual({ kind: 'email', label: 'Écrire au client', href: 'mailto:marie@exemple.fr' })
  })

  it('fait passer le paiement en échec avant tout le reste', () => {
    const next = projectNextAction(
      input({ paymentFailed: true, unreachable: true, awaiting: { count: 1, firstLabel: 'Brief', firstItemId: 'i', since: null } }),
      now,
    )

    expect(next.tone).toBe('danger')
    expect(next.message).toBe('Le paiement du client a échoué.')
    expect(next.action).toEqual({ kind: 'payment', label: 'Voir le paiement', targetId: 'project-payment' })
  })

  it('propose de renvoyer une invitation en échec, ou d’envoyer celle qui n’est pas partie', () => {
    expect(projectNextAction(input({ inviteStatus: 'failed' }), now)).toMatchObject({
      tone: 'danger',
      message: 'L’invitation n’a pas pu être envoyée à marie@exemple.fr.',
      action: { kind: 'resend_invite', label: 'Renvoyer l’invitation' },
    })
    expect(projectNextAction(input({ inviteStatus: 'pending', derivedStatus: 'action_required' }), now)).toMatchObject({
      message: 'L’invitation n’est pas encore partie.',
      action: { kind: 'resend_invite', label: 'Envoyer l’invitation' },
    })
  })

  it('ne signale pas l’invitation d’un projet tout juste créé (brouillon)', () => {
    const next = projectNextAction(input({ inviteStatus: 'pending', derivedStatus: 'draft' }), now)

    expect(next.action?.kind).not.toBe('resend_invite')
  })

  it('signale les données extraites et les relances IA à relire', () => {
    expect(projectNextAction(input({ pendingExtractions: 2 }), now)).toMatchObject({
      message: '2 documents ont des données extraites à vérifier.',
      action: { kind: 'extraction', label: 'Vérifier', targetId: 'project-extractions' },
    })
    expect(projectNextAction(input({ draftReminders: 1 }), now)).toMatchObject({
      message: 'Une relance IA est prête : relisez-la avant envoi.',
      action: { kind: 'reminder_draft', label: 'Relire', targetId: 'project-reminders' },
    })
  })

  it('signale une checklist vide sans bouton', () => {
    expect(projectNextAction(input({ totalCount: 0, clientNext: null }), now)).toEqual({
      tone: 'neutral',
      message: 'La checklist est vide : rien n’est demandé au client.',
      action: null,
      secondary: null,
    })
  })

  it('annonce la fin de l’onboarding', () => {
    expect(projectNextAction(input({ status: 'completed', clientNext: null }), now)).toEqual({
      tone: 'done',
      message: 'Onboarding terminé : toutes les étapes sont validées.',
      action: null,
      secondary: null,
    })
  })

  it('attend la fin quand tout est transmis et validé mais le projet pas encore clos', () => {
    expect(projectNextAction(input({ allSettled: true, clientNext: null }), now)).toMatchObject({
      tone: 'done',
      message: 'Toutes les étapes sont validées.',
    })
  })
})
