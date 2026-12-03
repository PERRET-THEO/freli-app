import { useCallback, useMemo, useState } from 'react'
import { LayoutGrid, List } from 'lucide-react'
import { useQueryStates } from 'nuqs'
import { DashboardSkeleton } from '../components/dashboard/DashboardSkeleton'
import { FilterEmptyState } from '../components/dashboard/FilterEmptyState'
import { DashboardSummary } from '../components/dashboard/DashboardSummary'
import { computeDashboardKpis } from '../components/dashboard/dashboardKpis'
import { ProjectCard } from '../components/dashboard/ProjectCard'
import { ProjectList } from '../components/dashboard/ProjectList'
import { StatusFilterBar } from '../components/dashboard/StatusFilterBar'
import { TodayPanel } from '../components/dashboard/TodayPanel'
import { buildTodayTasks } from '../components/dashboard/todayTasks'
import { useDashboardData } from '../components/dashboard/useDashboardData'
import type { ProjectCardData } from '../components/dashboard/types'
import { DashboardLayout } from '../components/DashboardLayout'
import { useAgencySession } from '../contexts/AgencyContext'
import { usePWAInstall } from '../hooks/usePWAInstall'
import { dashboardSearchParams } from '../lib/dashboardSearchParams'
import { formatCount } from '../lib/formatCount'
import {
  DASHBOARD_SORT_LABELS,
  matchesAttentionView,
  matchesSearchQuery,
  sortProjects,
  type AttentionView,
} from '../lib/projectAttention'
import { deleteProject } from '../lib/deleteProject'
import { removeRecentProject } from '../lib/recentProjects'
import { DeleteProjectModal } from '../components/projects/DeleteProjectModal'
import { supabase } from '../lib/supabase'
import { Button, Input } from '../components/ui'

const RESULTS_ID = 'dashboard-project-results'
const PROJECTS_HEADING_ID = 'dashboard-projects-heading'

type ProjectsLayout = 'list' | 'cards'
const LAYOUT_STORAGE_KEY = 'freli_dashboard_layout'

function readProjectsLayout(): ProjectsLayout {
  try {
    return localStorage.getItem(LAYOUT_STORAGE_KEY) === 'cards' ? 'cards' : 'list'
  } catch {
    return 'list'
  }
}

export function Dashboard() {
  const { displayName } = useAgencySession()
  const {
    loading,
    projects,
    removeProject,
    autoRemindersThisMonth,
    pendingExtractionProjects,
    draftReminderProjects,
  } = useDashboardData()

  const [{ view, sort, q }, setSearchParams] = useQueryStates(dashboardSearchParams, {
    history: 'push',
  })

  const [menuOpenId, setMenuOpenId] = useState<string | null>(null)
  const [deletingProject, setDeletingProject] = useState<ProjectCardData | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [layout, setLayout] = useState<ProjectsLayout>(readProjectsLayout)
  const changeLayout = (next: ProjectsLayout) => {
    setLayout(next)
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, next)
    } catch {
      // Stockage indisponible (navigation privée) : le choix vaut pour la session.
    }
  }
  const { canInstall, isStandalone, promptInstall, dismissBanner } = usePWAInstall()

  const setView = useCallback(
    (next: AttentionView) => {
      void setSearchParams({ view: next })
    },
    [setSearchParams],
  )

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2000)
  }, [])

  const handleCopyLink = async (token: string) => {
    setMenuOpenId(null)
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${token}`)
      showToast('Lien copié !')
    } catch {
      showToast('Impossible de copier le lien')
    }
  }

  const handleDeleteProject = async () => {
    if (!deletingProject) return
    setDeleteLoading(true)
    setDeleteError(null)
    const result = await deleteProject(supabase, deletingProject.id)
    setDeleteLoading(false)
    if (!result.ok) {
      setDeleteError(result.message)
      return
    }
    removeProject(deletingProject.id)
    removeRecentProject(deletingProject.id)
    setDeletingProject(null)
    showToast('Projet supprimé')
  }

  const closeDeleteModal = () => {
    setDeletingProject(null)
    setDeleteError(null)
  }

  const [now] = useState(() => Date.now())

  const filteredProjects = useMemo(() => {
    const byView = projects.filter((project) => matchesAttentionView(project, view))
    const bySearch = byView.filter((project) => matchesSearchQuery(project, q))
    return sortProjects(bySearch, sort)
  }, [projects, view, q, sort])

  const kpis = computeDashboardKpis(projects, autoRemindersThisMonth, now)
  const remindersThisMonth = autoRemindersThisMonth
  const today = useMemo(
    () =>
      buildTodayTasks(
        projects,
        { pendingExtractionIds: pendingExtractionProjects, draftReminderProjectIds: draftReminderProjects },
        now,
      ),
    [projects, pendingExtractionProjects, draftReminderProjects, now],
  )

  const recentAutoReminder =
    [...projects]
      .filter((p) => p.lastReminderSentAt && p.lastReminderSource === 'auto')
      .sort(
        (a, b) =>
          new Date(b.lastReminderSentAt as string).getTime() -
          new Date(a.lastReminderSentAt as string).getTime(),
      )[0] ?? null

  const showAllActions = () => {
    setView('action_required')
    document.getElementById(PROJECTS_HEADING_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Même compteur que « À faire aujourd'hui », pour que la phrase et le bloc concordent.
  const urgentNeedsAction = today.total

  const narrativeSubtitle = (() => {
    if (projects.length === 0) return 'Créez votre premier onboarding en moins de 2 minutes.'
    if (urgentNeedsAction > 0) {
      const verb = urgentNeedsAction === 1 ? 'attend' : 'attendent'
      return `${formatCount(urgentNeedsAction, 'projet')} ${verb} une action de votre part.`
    }
    if (remindersThisMonth > 0 && kpis.inProgress > 0) {
      return `Freli a relancé ${formatCount(remindersThisMonth, 'client')} pour vous. Tout avance sans effort.`
    }
    if (kpis.inProgress > 0) {
      const verb = kpis.inProgress === 1 ? 'avance' : 'avancent'
      return `${formatCount(kpis.inProgress, 'projet')} ${verb} sans vous aujourd'hui.`
    }
    return 'Tout est à jour. Belle journée ✨'
  })()

  const resultsLabel = formatCount(filteredProjects.length, 'projet')

  return (
    <DashboardLayout loading={loading} skeleton={<DashboardSkeleton />}>
      {canInstall ? (
        <div className="hide-in-pwa mb-4 flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-[rgba(91,110,245,0.2)] bg-[var(--accent-soft)] px-4 py-3">
          <p className="font-body text-sm text-[var(--accent)]">
            Installez Freli sur votre téléphone
          </p>
          <div className="flex items-center gap-2">
            <Button className="min-h-11 px-3 py-2 text-sm" onClick={() => promptInstall().then()}>
              Installer
            </Button>
            <button
              type="button"
              onClick={dismissBanner}
              className="touch-target flex items-center justify-center rounded-full text-[var(--accent)] transition hover:bg-[var(--white)]"
              aria-label="Fermer"
            >
              ×
            </button>
          </div>
        </div>
      ) : null}
      {isStandalone ? (
        <div className="mb-4 inline-flex items-center rounded-full bg-[var(--mint-soft)] px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wide text-[var(--mint-ink)]">
          Installée
        </div>
      ) : null}

      <header>
        <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)]">
          {displayName ? `Bonjour, ${displayName}` : 'Bonjour'} 👋
        </h1>
        <p className="mt-1 text-sm font-body text-[var(--ink-muted)]">{narrativeSubtitle}</p>
      </header>

      {/* Sur mobile, « En bref » passe sous la liste pour que les projets arrivent plus tôt. */}
      <div className="flex flex-col">
        <TodayPanel
          tasks={today.tasks}
          total={today.total}
          recentAutoReminder={recentAutoReminder}
          remindersThisMonth={remindersThisMonth}
          now={now}
          onShowAll={showAllActions}
        />

        <DashboardSummary kpis={kpis} now={now} className="max-sm:order-last" />

        <div className="mt-6 flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2
            id={PROJECTS_HEADING_ID}
            className="shrink-0 scroll-mt-6 font-display text-lg font-semibold text-[var(--ink)]"
          >
            Projets
          </h2>
          <StatusFilterBar
            view={view}
            onViewChange={setView}
            projects={projects}
            now={now}
            resultsId={RESULTS_ID}
          />
        </div>

        <div className="mt-3 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
          <label className="sr-only" htmlFor="dashboard-project-search">
            Rechercher un client ou un projet
          </label>
          <Input
            id="dashboard-project-search"
            value={q}
            onChange={(event) => {
              void setSearchParams({ q: event.target.value })
            }}
            placeholder="Rechercher un client…"
            className="sm:max-w-xs"
          />
          <div className="flex items-center gap-2 sm:contents">
            <label className="flex items-center gap-2 text-sm font-body text-[var(--ink-muted)]">
              <span className="shrink-0">Tri</span>
              <select
                value={sort}
                onChange={(event) => {
                  void setSearchParams({
                    sort: event.target.value as 'newest' | 'stale_first',
                  })
                }}
                className="h-10 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] px-3 text-sm font-body text-[var(--ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                {(Object.keys(DASHBOARD_SORT_LABELS) as Array<keyof typeof DASHBOARD_SORT_LABELS>).map(
                  (key) => (
                    <option key={key} value={key}>
                      {DASHBOARD_SORT_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
            </label>
            <div
              role="group"
              aria-label="Affichage des projets"
              className="ml-auto inline-flex shrink-0 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] p-0.5"
            >
              {(
                [
                  { value: 'list', label: 'Liste', Icon: List },
                  { value: 'cards', label: 'Cartes', Icon: LayoutGrid },
                ] as const
              ).map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={layout === value}
                  onClick={() => changeLayout(value)}
                  className={`inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-[calc(var(--radius-sm)-2px)] px-2.5 text-sm sm:h-9 sm:min-w-9 sm:px-3 font-body font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    layout === value
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  <span className="max-sm:sr-only">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {resultsLabel}
        </p>

        <div id={RESULTS_ID}>
          {filteredProjects.length === 0 ? (
            <FilterEmptyState
              view={view}
              hasAnyProjects={projects.length > 0}
              hasSearch={q.trim().length > 0}
              onViewChange={setView}
              onClearSearch={() => {
                void setSearchParams({ q: '' })
              }}
            />
          ) : layout === 'list' ? (
            <ProjectList
              projects={filteredProjects}
              now={now}
              menuOpenId={menuOpenId}
              onMenuToggle={(projectId) => setMenuOpenId(menuOpenId === projectId ? null : projectId)}
              onCopyLink={handleCopyLink}
              onDelete={(project) => {
                setMenuOpenId(null)
                setDeletingProject(project)
              }}
            />
          ) : (
            <section className="mt-4 grid min-w-0 gap-4 [&>*]:min-w-0 md:grid-cols-1 lg:grid-cols-2">
              {filteredProjects.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  now={now}
                  pendingExtraction={pendingExtractionProjects.has(project.id)}
                  menuOpen={menuOpenId === project.id}
                  onMenuToggle={() =>
                    setMenuOpenId(menuOpenId === project.id ? null : project.id)
                  }
                  onCopyLink={handleCopyLink}
                  onDelete={() => {
                    setMenuOpenId(null)
                    setDeletingProject(project)
                  }}
                />
              ))}
            </section>
          )}
        </div>
      </div>

      {deletingProject && (
        <DeleteProjectModal
          projectName={deletingProject.projectName || deletingProject.clientName}
          loading={deleteLoading}
          error={deleteError}
          onCancel={closeDeleteModal}
          onConfirm={() => void handleDeleteProject()}
        />
      )}

      {toast && (
        <div className="fixed bottom-[calc(5.25rem+var(--safe-bottom))] left-1/2 z-50 -translate-x-1/2 rounded-[var(--radius-sm)] bg-[var(--ink)] px-4 py-2 text-sm font-body text-[var(--white)] shadow-lg md:bottom-8">
          {toast}
        </div>
      )}
    </DashboardLayout>
  )
}
