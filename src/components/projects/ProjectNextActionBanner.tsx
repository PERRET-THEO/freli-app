import {
  CircleCheck,
  ClipboardCheck,
  Clock,
  CreditCard,
  FileSearch,
  Hourglass,
  Mail,
  MailWarning,
  PhoneCall,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import type { NextAction, NextActionButton, NextActionKind } from '../../lib/projectNextAction'

const TONE: Record<NextAction['tone'], { box: string; icon: string }> = {
  danger: {
    box: 'border-[var(--danger-border)] bg-[var(--danger-soft)]',
    icon: 'text-[var(--danger)]',
  },
  accent: {
    box: 'border-[color:color-mix(in_srgb,var(--accent)_25%,transparent)] bg-[var(--accent-soft)]',
    icon: 'text-[var(--accent-strong)]',
  },
  late: {
    box: 'border-[var(--status-blocked-border)] bg-[var(--status-blocked-soft)]',
    icon: 'text-[var(--status-blocked)]',
  },
  neutral: {
    box: 'border-[var(--border)] bg-[var(--white)]',
    icon: 'text-[var(--ink-muted)]',
  },
  done: {
    box: 'border-[color:color-mix(in_srgb,var(--mint)_40%,transparent)] bg-[var(--mint-soft)]',
    icon: 'text-[var(--mint-ink)]',
  },
}

const KIND_ICON: Partial<Record<NextActionKind, LucideIcon>> = {
  payment: CreditCard,
  resend_invite: MailWarning,
  review: ClipboardCheck,
  extraction: FileSearch,
  reminder_draft: Sparkles,
  call: PhoneCall,
  email: Mail,
  send_reminder: Clock,
}

type ProjectNextActionBannerProps = {
  next: NextAction
  /** Action en cours (bouton désactivé, libellé d'attente). */
  busyKind?: NextActionKind | null
  onAction: (button: NextActionButton) => void
}

const BUTTON =
  'inline-flex min-h-11 w-full items-center justify-center rounded-[var(--radius-sm)] px-4 text-sm font-body font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-10 sm:w-auto'
const PRIMARY = `${BUTTON} max-sm:order-first bg-[var(--accent-strong)] text-[var(--white)] hover:brightness-95`
const SECONDARY = `${BUTTON} border border-[var(--border)] bg-[var(--white)] text-[var(--ink)] hover:border-[var(--accent)]`

function ActionControl({
  button,
  primary,
  busy,
  onAction,
}: {
  button: NextActionButton
  primary: boolean
  busy: boolean
  onAction: (button: NextActionButton) => void
}) {
  const className = primary ? PRIMARY : SECONDARY
  if (button.href) {
    return (
      <a href={button.href} className={className}>
        {button.label}
      </a>
    )
  }
  return (
    <button type="button" className={className} disabled={busy} onClick={() => onAction(button)}>
      {busy ? 'Un instant…' : button.label}
    </button>
  )
}

/** « Prochaine action » : une phrase et au plus deux boutons, en tête de fiche projet. */
export function ProjectNextActionBanner({ next, busyKind = null, onAction }: ProjectNextActionBannerProps) {
  const tone = TONE[next.tone]
  const Icon =
    (next.action && KIND_ICON[next.action.kind]) ??
    (next.tone === 'done' ? CircleCheck : next.tone === 'late' ? Clock : Hourglass)

  return (
    <section
      aria-label="Prochaine action"
      className={`flex flex-col gap-3 rounded-[var(--radius-md)] border px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5 ${tone.box}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--white)] ${tone.icon}`}
          aria-hidden
        >
          <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
        </span>
        <p className="min-w-0 text-sm font-body font-medium text-[var(--ink)] [text-wrap:pretty]" role="status">
          {next.message}
        </p>
      </div>
      {next.action || next.secondary ? (
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          {next.secondary ? (
            <ActionControl
              button={next.secondary}
              primary={false}
              busy={busyKind === next.secondary.kind}
              onAction={onAction}
            />
          ) : null}
          {next.action ? (
            <ActionControl button={next.action} primary busy={busyKind === next.action.kind} onAction={onAction} />
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
