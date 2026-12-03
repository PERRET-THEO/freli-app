import { describe, expect, it } from 'vitest'
import { computeDashboardKpis, formatTimeSaved } from './dashboardKpis'
import type { ProjectCardData } from './types'

const now = new Date('2026-12-15T10:00:00.000Z').getTime()

function project(overrides: Partial<ProjectCardData>): ProjectCardData {
  return {
    status: 'in_progress',
    progress: 0,
    createdAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  } as ProjectCardData
}

describe('computeDashboardKpis', () => {
  const projects = [
    project({ status: 'in_progress', progress: 50, createdAt: '2026-12-02T10:00:00.000Z' }),
    project({ status: 'pending', progress: 0, createdAt: '2026-12-10T10:00:00.000Z' }),
    project({ status: 'in_progress', progress: 100 }),
    project({ status: 'completed', progress: 100, createdAt: '2026-12-05T10:00:00.000Z' }),
  ]

  it('compte les projets en cours (non terminés) et ceux pas encore commencés', () => {
    const kpis = computeDashboardKpis(projects, 0, now)

    expect(kpis.inProgress).toBe(3)
    expect(kpis.notStarted).toBe(1)
  })

  it('calcule l’avancement moyen sur les seuls projets en cours', () => {
    expect(computeDashboardKpis(projects, 0, now).averageProgress).toBe(50)
  })

  it('compte les projets démarrés ce mois-ci, terminés ou non, et le total', () => {
    const kpis = computeDashboardKpis(projects, 0, now)
    expect(kpis.startedThisMonth).toBe(3)
    expect(kpis.total).toBe(4)
  })

  it('reprend le nombre de relances automatiques du mois', () => {
    expect(computeDashboardKpis(projects, 12, now).autoRemindersThisMonth).toBe(12)
  })

  it('renvoie 0 % sans projet en cours', () => {
    expect(computeDashboardKpis([project({ status: 'completed', progress: 100 })], 0, now).averageProgress).toBe(0)
  })
})

describe('formatTimeSaved', () => {
  it('compte 10 minutes par relance automatique', () => {
    expect(formatTimeSaved(0)).toBeNull()
    expect(formatTimeSaved(2)).toBe('≈ 20 min gagnées')
    expect(formatTimeSaved(12)).toBe('≈ 2 h gagnées')
    expect(formatTimeSaved(15)).toBe('≈ 2 h 30 gagnées')
  })
})
