import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { formatBottleneckLabel, isBottleneckStale } from '../../lib/projectBottleneck'
import { statusColorClasses, statusColorToken } from '../../lib/status'
import { Badge, PersonAvatar } from '../ui'
import { ProjectActionsMenu } from './ProjectActionsMenu'
import { getActivityLabel, getStatusLabel } from './projectStatus'
import type { ProjectCardData } from './types'

/**
 * Colonnes partagées par l'en-tête et les lignes, selon la largeur utile de la liste
 * (barre latérale épinglée ou non) :
 * - moins de 560 px : une ligne compacte, situation sous le titre ;
 * - à partir de 560 px : colonnes, statut en pastille ;
 * - à partir de 860 px : statut en toutes lettres.
 */
const COLUMNS =
  '@[560px]:grid @[560px]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_6.5rem_1.5rem_2.75rem] @[560px]:items-center @[560px]:gap-4 @[860px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1.7fr)_7rem_9.5rem_2.75rem]'

type ProjectListProps = {
  projects: ProjectCardData[]
  now: number
  menuOpenId: string | null
  onMenuToggle: (projectId: string) => void
  onCopyLink: (token: string) => void
  onDelete: (project: ProjectCardData) => void
}

/** Ce qui se passe sur le projet, en une ligne : étape bloquante, checklist vide ou fin. */
function situationFor(project: ProjectCardData, now: number): { text: string; late: boolean } {
  if (project.status === 'completed') return { text: 'Onboarding terminé', late: false }
  if (project.totalCount === 0) return { text: 'Checklist vide', late: false }
  if (project.blockingStepLabel && project.blockingOwner && project.blockingSince) {
    const bottleneck = {
      label: project.blockingStepLabel,
      owner: project.blockingOwner,
      since: project.blockingSince,
    }
    return {
      text: formatBottleneckLabel(bottleneck, now),
      late: project.blockingOwner === 'client' && isBottleneckStale(bottleneck, now),
    }
  }
  return { text: 'Toutes les étapes sont remplies', late: false }
}

function ProjectRow({
  project,
  now,
  menuOpen,
  onMenuToggle,
  onCopyLink,
  onDelete,
}: {
  project: ProjectCardData
  now: number
  menuOpen: boolean
  onMenuToggle: () => void
  onCopyLink: (token: string) => void
  onDelete: () => void
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const title = project.projectName || project.companyName || project.clientName
  const subtitle = title !== project.clientName ? project.clientName : project.companyName
  const situation = situationFor(project, now)
  const statusLabel = getStatusLabel(project)
  const statusTextClass =
    statusColorClasses(statusColorToken(project.derivedStatus))
      .split(' ')
      .find((name) => name.startsWith('text-')) ?? ''
  const isNew =
    project.status !== 'completed' && now - new Date(project.createdAt).getTime() < 2 * 60 * 60 * 1000

  return (
    <li className="relative">
      <div
        className={`group relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface)] sm:px-5 ${COLUMNS}`}
      >
        {/* Lien étiré : toute la ligne ouvre le projet, sans imbriquer le menu dans le lien. */}
        <Link
          to={`/dashboard/project/${project.id}`}
          className="absolute inset-0 z-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
          aria-label={`Ouvrir le projet ${title}`}
        />

        <div className="pointer-events-none relative z-[1] flex min-w-0 flex-1 items-center gap-3">
          <PersonAvatar seed={project.clientId ?? project.id} name={project.clientName} size="md" shape="rounded" />
          <div className="min-w-0">
            <p className="flex min-w-0 items-center gap-2">
              <span className="truncate text-sm font-semibold text-[var(--ink)]">{title}</span>
              {isNew ? (
                <span className="shrink-0 rounded-full bg-[var(--mint-soft)] px-1.5 py-px text-xs font-semibold text-[var(--mint-ink)]">
                  Nouveau
                </span>
              ) : null}
            </p>
            {subtitle ? <p className="truncate text-xs text-[var(--ink-muted)]">{subtitle}</p> : null}
            <p
              className={`truncate text-xs @[560px]:hidden ${
                situation.late ? 'font-semibold text-[var(--status-blocked)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {situation.text}
            </p>
          </div>
        </div>

        <div className="pointer-events-none relative z-[1] hidden min-w-0 @[560px]:block">
          <p
            className={`truncate text-sm ${
              situation.late ? 'font-semibold text-[var(--status-blocked)]' : 'text-[var(--ink-soft)]'
            }`}
            title={situation.text}
          >
            {situation.text}
          </p>
          <p className="truncate text-xs text-[var(--ink-muted)]">{getActivityLabel(project, now)}</p>
        </div>

        <div className="pointer-events-none relative z-[1] hidden @[560px]:block">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-warm)]"
            role="progressbar"
            aria-label="Avancement"
            aria-valuenow={project.progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${project.progress}%` }} />
          </div>
          <p className="mt-1 text-xs tabular-nums text-[var(--ink-muted)]">
            {project.completedCount}/{project.totalCount} étapes
          </p>
        </div>

        <div className="pointer-events-none relative z-[1] shrink-0 @[860px]:min-w-0">
          {/* Ligne étroite : une pastille suffit, la situation est écrite sous le titre. */}
          <span className="flex h-6 w-4 items-center justify-center @[860px]:hidden" title={statusLabel}>
            <span className={`block h-2.5 w-2.5 rounded-full bg-current ${statusTextClass}`} aria-hidden />
            <span className="sr-only">{statusLabel}</span>
          </span>
          <Badge
            variant={project.derivedStatus}
            className="hidden max-w-full truncate normal-case tracking-normal @[860px]:inline-flex"
          >
            {statusLabel}
          </Badge>
        </div>

        <button
          ref={triggerRef}
          type="button"
          onClick={onMenuToggle}
          className="relative z-[1] -mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition hover:bg-[var(--surface-warm)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          aria-label={`Options du projet ${title}`}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
        >
          ⋯
        </button>
      </div>

      {menuOpen ? (
        <ProjectActionsMenu
          token={project.token}
          triggerRef={triggerRef}
          className="right-3 top-[calc(100%-0.5rem)]"
          onClose={onMenuToggle}
          onCopyLink={onCopyLink}
          onDelete={onDelete}
        />
      ) : null}
    </li>
  )
}

/** Vue liste compacte du tableau de bord : une ligne par projet. */
export function ProjectList({ projects, now, menuOpenId, onMenuToggle, onCopyLink, onDelete }: ProjectListProps) {
  return (
    <div className="@container mt-4 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)]">
      <div
        aria-hidden
        className={`hidden rounded-t-[var(--radius-md)] border-b border-[var(--border)] bg-[var(--surface)] px-5 py-2 font-display text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)] ${COLUMNS}`}
      >
        <span>Projet</span>
        <span>Où en est-il</span>
        <span>Avancement</span>
        <span>
          <span className="hidden @[860px]:inline">Statut</span>
        </span>
        <span />
      </div>
      <ul className="divide-y divide-[var(--border)] [&>li:first-child>div]:rounded-t-[var(--radius-md)] @[560px]:[&>li:first-child>div]:rounded-t-none [&>li:last-child>div]:rounded-b-[var(--radius-md)]">
        {projects.map((project) => (
          <ProjectRow
            key={project.id}
            project={project}
            now={now}
            menuOpen={menuOpenId === project.id}
            onMenuToggle={() => onMenuToggle(project.id)}
            onCopyLink={onCopyLink}
            onDelete={() => onDelete(project)}
          />
        ))}
      </ul>
    </div>
  )
}
