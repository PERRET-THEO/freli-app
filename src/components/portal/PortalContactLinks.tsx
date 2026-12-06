import { Mail, Phone } from 'lucide-react'
import { formatPhoneDisplay, mailtoHref, parseAgencyPhone } from '../../lib/contactLinks'

/** Soulignés et accompagnés d'une icône : on voit tout de suite qu'on peut écrire ou appeler. */
const LINK_CLASS =
  'inline-flex min-h-11 items-center justify-center gap-1.5 px-3 font-body text-sm text-[var(--ink-soft)] underline decoration-[var(--ink-muted)] underline-offset-4 transition hover:text-[var(--ink)] hover:decoration-current focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--portal-accent,var(--accent))]'

type PortalContactLinksProps = {
  email?: string | null
  phone?: string | null
  /** Nom du projet pour le sujet mailto */
  projectName?: string | null
  className?: string
}

export function PortalContactLinks({
  email,
  phone,
  projectName,
  className = '',
}: PortalContactLinksProps) {
  const trimmedEmail = email?.trim() || ''
  const parsedPhone = parseAgencyPhone(phone)
  const phoneDisplay = formatPhoneDisplay(phone)

  if (!trimmedEmail && !parsedPhone) return null

  const subject = projectName?.trim()
    ? `Projet ${projectName.trim()}`
    : undefined

  return (
    <div className={`flex flex-col items-center gap-0 sm:flex-row sm:justify-center sm:gap-2 ${className}`.trim()}>
      {trimmedEmail ? (
        <a
          href={mailtoHref(trimmedEmail, subject)}
          aria-label={`Envoyer un email à ${trimmedEmail}`}
          className={LINK_CLASS}
        >
          <Mail aria-hidden className="h-4 w-4 shrink-0" />
          {trimmedEmail}
        </a>
      ) : null}
      {parsedPhone && phoneDisplay ? (
        <a
          href={`tel:${parsedPhone.e164}`}
          aria-label={`Appeler le ${phoneDisplay}`}
          className={LINK_CLASS}
        >
          <Phone aria-hidden className="h-4 w-4 shrink-0" />
          {phoneDisplay}
        </a>
      ) : null}
    </div>
  )
}
