import type { ProjectCardData } from './types'

export type DashboardKpis = {
  /** Projets non terminés. */
  inProgress: number
  /** Parmi eux, ceux dont le client n'a encore rien rempli. */
  notStarted: number
  /** Avancement moyen des projets non terminés (0–100). */
  averageProgress: number
  /** Projets créés pendant le mois en cours. */
  startedThisMonth: number
  /** Tous les projets, terminés compris. */
  total: number
  autoRemindersThisMonth: number
}

/** Chiffres « En bref » : chacun porte exactement sur ce que son libellé annonce. */
export function computeDashboardKpis(
  projects: Pick<ProjectCardData, 'status' | 'progress' | 'createdAt'>[],
  autoRemindersThisMonth: number,
  now: number,
): DashboardKpis {
  const open = projects.filter((project) => project.status !== 'completed')
  const today = new Date(now)
  const startedThisMonth = projects.filter((project) => {
    const created = new Date(project.createdAt)
    return created.getFullYear() === today.getFullYear() && created.getMonth() === today.getMonth()
  }).length

  return {
    inProgress: open.length,
    notStarted: open.filter((project) => project.status === 'pending').length,
    averageProgress: open.length
      ? Math.round(open.reduce((sum, project) => sum + project.progress, 0) / open.length)
      : 0,
    startedThisMonth,
    total: projects.length,
    autoRemindersThisMonth,
  }
}

/** Minutes économisées par relance automatique (rédaction + envoi d'un e-mail de relance). */
export const MINUTES_SAVED_PER_REMINDER = 10

export function formatTimeSaved(autoReminders: number): string | null {
  const minutes = autoReminders * MINUTES_SAVED_PER_REMINDER
  if (minutes <= 0) return null
  if (minutes < 60) return `≈ ${minutes} min gagnées`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `≈ ${hours} h ${String(rest).padStart(2, '0')} gagnées` : `≈ ${hours} h gagnées`
}
