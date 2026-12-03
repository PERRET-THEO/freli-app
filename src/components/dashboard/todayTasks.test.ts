import { describe, expect, it } from 'vitest'
import { buildTodayTasks } from './todayTasks'
import type { ProjectCardData } from './types'

const now = new Date('2026-12-03T10:00:00.000Z').getTime()

function project(overrides: Partial<ProjectCardData>): ProjectCardData {
  return {
    id: 'p',
    clientId: 'c',
    projectName: 'Site vitrine',
    clientName: 'Marie Durand',
    clientEmail: 'marie@exemple.fr',
    clientPhone: null,
    companyName: null,
    status: 'in_progress',
    derivedStatus: 'waiting_client',
    token: 't',
    createdAt: '2026-11-01T10:00:00.000Z',
    lastReminderSentAt: null,
    lastReminderSource: null,
    price: null,
    paymentStatus: null,
    completedCount: 1,
    totalCount: 4,
    progress: 25,
    nextStepLabel: null,
    blockingStepLabel: null,
    blockingOwner: null,
    blockingSince: null,
    inviteStatus: 'sent',
    unreachableClient: false,
    consecutiveAutoReminders: 0,
    ...overrides,
  }
}

const noExtras = { pendingExtractionIds: new Set<string>(), draftReminderProjectIds: new Set<string>() }

describe('buildTodayTasks', () => {
  it('ne propose rien quand tous les projets attendent simplement le client', () => {
    const result = buildTodayTasks([project({ id: 'a' }), project({ id: 'b' })], noExtras, now)

    expect(result).toEqual({ tasks: [], total: 0 })
  })

  it('ignore les projets terminés', () => {
    const result = buildTodayTasks(
      [project({ status: 'completed', derivedStatus: 'completed', paymentStatus: 'failed' })],
      noExtras,
      now,
    )

    expect(result.total).toBe(0)
  })

  it('donne une raison et une action précises pour chaque cas', () => {
    const projects = [
      project({ id: 'pay', paymentStatus: 'failed', derivedStatus: 'action_required' }),
      project({ id: 'inv', inviteStatus: 'failed', derivedStatus: 'action_required' }),
      project({
        id: 'rev',
        derivedStatus: 'action_required',
        blockingOwner: 'agency',
        blockingStepLabel: 'Brief',
        blockingSince: '2026-12-01T10:00:00.000Z',
      }),
      project({
        id: 'call',
        derivedStatus: 'action_required',
        unreachableClient: true,
        consecutiveAutoReminders: 3,
        clientPhone: '06 12 34 56 78',
      }),
      project({ id: 'empty', derivedStatus: 'action_required', totalCount: 0, completedCount: 0 }),
      project({
        id: 'late',
        derivedStatus: 'stalled',
        blockingOwner: 'client',
        blockingStepLabel: 'Logo',
        blockingSince: '2026-11-24T10:00:00.000Z',
      }),
    ]

    const { tasks } = buildTodayTasks(projects, noExtras, now)

    expect(tasks.map((t) => [t.projectId, t.reason, t.actionLabel])).toEqual([
      ['pay', 'Paiement en échec', 'Voir le paiement'],
      ['inv', 'Invitation non envoyée', 'Renvoyer'],
      ['rev', 'À valider : Brief · 2 j', 'Valider'],
      ['call', 'Injoignable après 3 relances', 'Appeler'],
      ['empty', 'Checklist vide : rien n’est demandé au client', 'Compléter'],
    ])
  })

  it('limite la liste à 5 lignes mais compte toutes les tâches', () => {
    const projects = Array.from({ length: 7 }, (_, i) =>
      project({ id: `e${i}`, derivedStatus: 'action_required', totalCount: 0 }),
    )

    const result = buildTodayTasks(projects, noExtras, now)

    expect(result.tasks).toHaveLength(5)
    expect(result.total).toBe(7)
  })

  it('appelle le client par téléphone quand le numéro est connu, sinon ouvre la fiche', () => {
    const { tasks } = buildTodayTasks(
      [
        project({ id: 'tel', unreachableClient: true, clientPhone: '06 12 34 56 78' }),
        project({ id: 'nophone', unreachableClient: true, clientPhone: null }),
      ],
      noExtras,
      now,
    )

    expect(tasks.find((t) => t.projectId === 'tel')?.href).toBe('tel:+33612345678')
    expect(tasks.find((t) => t.projectId === 'nophone')?.href).toBe('/dashboard/project/nophone')
  })

  it('ne montre qu’une tâche par projet, la plus urgente', () => {
    const { tasks } = buildTodayTasks(
      [project({ id: 'x', paymentStatus: 'failed', unreachableClient: true, totalCount: 0 })],
      noExtras,
      now,
    )

    expect(tasks).toHaveLength(1)
    expect(tasks[0].reason).toBe('Paiement en échec')
  })

  it('signale les données extraites et les brouillons de relance IA à relire', () => {
    const { tasks } = buildTodayTasks(
      [project({ id: 'ext' }), project({ id: 'ai' })],
      { pendingExtractionIds: new Set(['ext']), draftReminderProjectIds: new Set(['ai']) },
      now,
    )

    expect(tasks.map((t) => [t.projectId, t.reason])).toEqual([
      ['ext', 'Données extraites à vérifier'],
      ['ai', 'Relance IA à relire avant envoi'],
    ])
  })

  it('classe les projets en retard du plus ancien au plus récent', () => {
    const late = (id: string, since: string) =>
      project({
        id,
        derivedStatus: 'stalled',
        blockingOwner: 'client',
        blockingStepLabel: 'Logo',
        blockingSince: since,
      })

    const { tasks } = buildTodayTasks(
      [late('recent', '2026-11-30T10:00:00.000Z'), late('ancien', '2026-10-01T10:00:00.000Z')],
      noExtras,
      now,
    )

    expect(tasks.map((t) => t.projectId)).toEqual(['ancien', 'recent'])
    expect(tasks[0].reason).toBe('En retard : Logo · 63 j')
    expect(tasks[0].actionLabel).toBe('Relancer')
  })

  it('titre la ligne avec le nom du projet et le client', () => {
    const { tasks } = buildTodayTasks(
      [project({ id: 'a', totalCount: 0, projectName: 'Refonte', clientName: 'Paul Bernard' })],
      noExtras,
      now,
    )

    expect(tasks[0]).toMatchObject({ title: 'Refonte', subtitle: 'Paul Bernard' })
  })

  it('signale une invitation pas encore partie, mais pas un projet tout juste créé (brouillon)', () => {
    const { tasks } = buildTodayTasks(
      [
        project({ id: 'stuck', inviteStatus: 'pending', derivedStatus: 'action_required' }),
        project({ id: 'draft', inviteStatus: 'pending', derivedStatus: 'draft', totalCount: 0 }),
      ],
      noExtras,
      now,
    )

    expect(tasks.map((t) => [t.projectId, t.reason, t.actionLabel])).toEqual([
      ['stuck', 'Invitation pas encore envoyée', 'Envoyer'],
    ])
  })
})
