import { telHref } from '../../lib/contactLinks'
import { formatBottleneckAge } from '../../lib/projectBottleneck'
import type { ProjectCardData } from './types'

/** Nombre de lignes affichées dans « À faire aujourd'hui ». */
export const TODAY_TASKS_LIMIT = 5

export type TodayTaskKind =
  | 'payment_failed'
  | 'invite_failed'
  | 'agency_review'
  | 'extraction'
  | 'draft_reminder'
  | 'unreachable'
  | 'empty_checklist'
  | 'late'

export type TodayTask = {
  id: string
  projectId: string
  kind: TodayTaskKind
  /** Titre du projet (ou nom du client à défaut). */
  title: string
  /** Client, quand il diffère du titre. */
  subtitle: string | null
  /** Ce qui est attendu, en une phrase courte. */
  reason: string
  actionLabel: string
  /** Lien interne (fiche projet) ou `tel:` pour appeler. */
  href: string
}

export type TodayTaskExtras = {
  pendingExtractionIds: ReadonlySet<string>
  draftReminderProjectIds: ReadonlySet<string>
}

type Candidate = { kind: TodayTaskKind; reason: string; actionLabel: string; href?: string; since: string }

const PRIORITY: TodayTaskKind[] = [
  'payment_failed',
  'invite_failed',
  'agency_review',
  'extraction',
  'draft_reminder',
  'unreachable',
  'empty_checklist',
  'late',
]

function withAge(text: string, since: string | null, now: number): string {
  const age = since ? formatBottleneckAge(since, now) : ''
  return age ? `${text} · ${age}` : text
}

/** La tâche la plus urgente d'un projet, ou null s'il attend simplement le client. */
function taskFor(project: ProjectCardData, extras: TodayTaskExtras, now: number): Candidate | null {
  const since = project.blockingSince ?? project.createdAt
  if (project.paymentStatus === 'failed') {
    return { kind: 'payment_failed', reason: 'Paiement en échec', actionLabel: 'Voir le paiement', since }
  }
  if (project.inviteStatus === 'failed') {
    return { kind: 'invite_failed', reason: 'Invitation non envoyée', actionLabel: 'Renvoyer', since: project.createdAt }
  }
  if (project.inviteStatus === 'pending') {
    return {
      kind: 'invite_failed',
      reason: 'Invitation pas encore envoyée',
      actionLabel: 'Envoyer',
      since: project.createdAt,
    }
  }
  if (project.blockingOwner === 'agency' && project.blockingStepLabel) {
    return {
      kind: 'agency_review',
      reason: withAge(`À valider : ${project.blockingStepLabel}`, project.blockingSince, now),
      actionLabel: 'Valider',
      since,
    }
  }
  if (extras.pendingExtractionIds.has(project.id)) {
    return { kind: 'extraction', reason: 'Données extraites à vérifier', actionLabel: 'Vérifier', since }
  }
  if (extras.draftReminderProjectIds.has(project.id)) {
    return { kind: 'draft_reminder', reason: 'Relance IA à relire avant envoi', actionLabel: 'Relire', since }
  }
  if (project.unreachableClient) {
    const count = project.consecutiveAutoReminders ?? 0
    return {
      kind: 'unreachable',
      reason: count > 1 ? `Injoignable après ${count} relances` : 'Client injoignable',
      actionLabel: 'Appeler',
      href: project.clientPhone ? telHref(project.clientPhone) : undefined,
      since: project.lastReminderSentAt ?? since,
    }
  }
  if (project.totalCount === 0) {
    return {
      kind: 'empty_checklist',
      reason: 'Checklist vide : rien n’est demandé au client',
      actionLabel: 'Compléter',
      since: project.createdAt,
    }
  }
  if (project.derivedStatus === 'stalled') {
    return {
      kind: 'late',
      reason: withAge(
        project.blockingStepLabel ? `En retard : ${project.blockingStepLabel}` : 'En retard',
        project.blockingSince,
        now,
      ),
      actionLabel: 'Relancer',
      since,
    }
  }
  return null
}

/**
 * Construit « À faire aujourd'hui » : une ligne par projet, la plus urgente,
 * triée par type d'action puis du plus ancien au plus récent.
 */
export function buildTodayTasks(
  projects: ProjectCardData[],
  extras: TodayTaskExtras,
  now: number,
): { tasks: TodayTask[]; total: number } {
  const ranked: { task: TodayTask; since: number }[] = []
  for (const project of projects) {
    // Terminé, ou brouillon tout juste créé (invitation en cours d'envoi) : rien à faire.
    if (project.status === 'completed' || project.derivedStatus === 'draft') continue
    const candidate = taskFor(project, extras, now)
    if (!candidate) continue
    const title = project.projectName || project.companyName || project.clientName
    ranked.push({
      task: {
        id: `${project.id}:${candidate.kind}`,
        projectId: project.id,
        kind: candidate.kind,
        title,
        subtitle: title !== project.clientName ? project.clientName : null,
        reason: candidate.reason,
        actionLabel: candidate.actionLabel,
        href: candidate.href ?? `/dashboard/project/${project.id}`,
      },
      since: new Date(candidate.since).getTime() || 0,
    })
  }
  ranked.sort(
    (a, b) => PRIORITY.indexOf(a.task.kind) - PRIORITY.indexOf(b.task.kind) || a.since - b.since,
  )

  return {
    tasks: ranked.slice(0, TODAY_TASKS_LIMIT).map((entry) => entry.task),
    total: ranked.length,
  }
}
