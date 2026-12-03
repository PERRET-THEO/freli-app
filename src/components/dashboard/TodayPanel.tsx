import {
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileSearch,
  ListPlus,
  MailWarning,
  PhoneCall,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatCount } from '../../lib/formatCount'
import { formatRelative } from '../../lib/formatRelative'
import type { TodayTask, TodayTaskKind } from './todayTasks'
import type { ProjectCardData } from './types'

type Tone = 'danger' | 'accent' | 'late' | 'neutral'

const KIND_STYLE: Record<TodayTaskKind, { icon: LucideIcon; tone: Tone }> = {
  payment_failed: { icon: CreditCard, tone: 'danger' },
  invite_failed: { icon: MailWarning, tone: 'danger' },
  agency_review: { icon: ClipboardCheck, tone: 'accent' },
  extraction: { icon: FileSearch, tone: 'accent' },
  draft_reminder: { icon: Sparkles, tone: 'accent' },
  unreachable: { icon: PhoneCall, tone: 'late' },
  empty_checklist: { icon: ListPlus, tone: 'neutral' },
  late: { icon: Clock, tone: 'late' },
}

const TONE_CLASSES: Record<Tone, { icon: string; reason: string }> = {
  danger: { icon: 'bg-[var(--danger-soft)] text-[var(--danger)]', reason: 'text-[var(--danger)]' },
  accent: { icon: 'bg-[var(--accent-soft)] text-[var(--accent-strong)]', reason: 'text-[var(--ink-soft)]' },
  late: { icon: 'bg-[var(--status-blocked-soft)] text-[var(--status-blocked)]', reason: 'text-[var(--status-blocked)]' },
  neutral: { icon: 'bg-[var(--surface-warm)] text-[var(--ink-muted)]', reason: 'text-[var(--ink-soft)]' },
}

/** Sur mobile, 3 lignes suffisent : la liste des projets doit rester proche. */
const MOBILE_LIMIT = 3

function othersLabel(count: number): string {
  return `${formatCount(count, 'autre projet', { plural: 'autres projets' })} à traiter · Voir la liste`
}

type TodayPanelProps = {
  tasks: TodayTask[]
  total: number
  /** Dernière relance automatique envoyée, affichée quand il n'y a rien à faire. */
  recentAutoReminder: ProjectCardData | null
  remindersThisMonth: number
  now: number
  onShowAll: () => void
}

function TaskRow({ task }: { task: TodayTask }) {
  const { icon: Icon, tone } = KIND_STYLE[task.kind]
  const toneClasses = TONE_CLASSES[tone]
  const className =
    'group flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] sm:px-5'
  const content = (
    <>
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${toneClasses.icon}`}
        aria-hidden
      >
        <Icon className="h-4 w-4" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] sm:items-center sm:gap-4">
        <span className="block min-w-0">
          <span className="block truncate text-sm font-semibold text-[var(--ink)]">{task.title}</span>
          {task.subtitle ? (
            <span className="hidden truncate text-xs text-[var(--ink-muted)] sm:block">{task.subtitle}</span>
          ) : null}
        </span>
        <span className={`mt-0.5 block truncate text-xs sm:mt-0 sm:text-sm ${toneClasses.reason}`}>
          {task.reason}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink)] transition-colors group-hover:border-[var(--accent)] group-hover:text-[var(--accent-strong)]">
        {task.actionLabel}
        <ChevronRight className="-mr-1 h-3.5 w-3.5" aria-hidden />
      </span>
    </>
  )

  const label = `${task.actionLabel} — ${task.title} : ${task.reason}`
  return task.href.startsWith('tel:') ? (
    <a href={task.href} className={className} aria-label={label}>
      {content}
    </a>
  ) : (
    <Link to={task.href} className={className} aria-label={label}>
      {content}
    </Link>
  )
}

/** « À faire aujourd'hui » : les actions qui attendent le freelance, une ligne par projet. */
export function TodayPanel({
  tasks,
  total,
  recentAutoReminder,
  remindersThisMonth,
  now,
  onShowAll,
}: TodayPanelProps) {
  const hidden = total - tasks.length
  const hiddenOnMobile = total - Math.min(tasks.length, MOBILE_LIMIT)

  return (
    <section aria-labelledby="today-heading" className="mt-6">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="today-heading" className="font-display text-lg font-semibold text-[var(--ink)]">
          À faire aujourd&apos;hui
          {total > 0 ? (
            <span className="ml-2 align-middle font-body text-sm font-medium tabular-nums text-[var(--ink-muted)]">
              <span className="sr-only"> : </span>
              {total}
              <span className="sr-only">{total > 1 ? ' projets' : ' projet'}</span>
            </span>
          ) : null}
        </h2>
      </div>

      <div className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)]">
        {tasks.length === 0 ? (
          <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--mint-soft)] text-[var(--mint-ink)]"
              aria-hidden
            >
              <CircleCheck className="h-4 w-4" strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--ink)]">Rien à faire pour l&apos;instant.</p>
              <p className="truncate text-xs text-[var(--ink-muted)]">
                {recentAutoReminder?.lastReminderSentAt ? (
                  <>
                    Freli relance vos clients pour vous : dernière relance à{' '}
                    <Link
                      to={`/dashboard/project/${recentAutoReminder.id}`}
                      className="font-semibold text-[var(--ink-soft)] underline-offset-2 hover:text-[var(--accent-strong)] hover:underline"
                    >
                      {recentAutoReminder.clientName}
                    </Link>{' '}
                    {formatRelative(recentAutoReminder.lastReminderSentAt, now)}
                    {remindersThisMonth > 0 ? ` · ${formatCount(remindersThisMonth, 'relance')} ce mois` : ''}.
                  </>
                ) : (
                  'Vos clients avancent. Les nouvelles actions apparaîtront ici.'
                )}
              </p>
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--border)]">
            {tasks.map((task, index) => (
              <li key={task.id} className={index >= MOBILE_LIMIT ? 'max-sm:hidden' : undefined}>
                <TaskRow task={task} />
              </li>
            ))}
          </ul>
        )}

        {hiddenOnMobile > 0 ? (
          <div
            className={`border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2 sm:px-5 ${hidden > 0 ? '' : 'sm:hidden'}`}
          >
            <button
              type="button"
              onClick={onShowAll}
              className="min-h-11 text-xs font-semibold text-[var(--accent-strong)] sm:min-h-9 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <span className="sm:hidden">{othersLabel(hiddenOnMobile)}</span>
              <span className="max-sm:hidden">{othersLabel(hidden)}</span>
            </button>
          </div>
        ) : null}
      </div>
    </section>
  )
}
