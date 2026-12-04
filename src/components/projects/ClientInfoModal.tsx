import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { ClientAddressParts } from '../../lib/contactLinks'
import { ClientContactBlock } from '../client/ClientContactBlock'
import { Card } from '../ui'

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'

type ClientInfoModalProps = {
  clientName: string
  clientId: string | null
  email: string
  phone?: string | null
  companyName?: string | null
  address?: ClientAddressParts | null
  /** État de l'invitation au portail ; null quand le projet est terminé. */
  invite: {
    text: string
    highlighted: boolean
    /** null quand le renvoi est déjà proposé ailleurs (bandeau « Prochaine action »). */
    resend: { disabled: boolean; title?: string; onResend: () => void } | null
  } | null
  onClose: () => void
}

/** Coordonnées du client du projet, ouvertes depuis l'icône de l'en-tête de la fiche projet. */
export function ClientInfoModal({
  clientName,
  clientId,
  email,
  phone,
  companyName,
  address,
  invite,
  onClose,
}: ClientInfoModalProps) {
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      // Le focus reste dans la fenêtre tant qu'elle est ouverte.
      if (event.key !== 'Tab' || !panelRef.current) return
      const focusables = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (element) => !element.hasAttribute('disabled') && !element.closest('[hidden]'),
      )
      if (focusables.length === 0) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (event.shiftKey && (active === first || !panelRef.current.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !panelRef.current.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <Card
        ref={panelRef}
        className="modal-panel max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="min-w-0 font-display text-xl font-bold text-[var(--ink)] [overflow-wrap:anywhere]">
            {clientName}
          </h2>
          <button
            ref={closeRef}
            type="button"
            aria-label="Fermer"
            onClick={onClose}
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--ink-muted)] transition hover:bg-[var(--surface)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <ClientContactBlock label={null} email={email} phone={phone} companyName={companyName} address={address} />

        {invite ? (
          <div className="mt-4 border-t border-[var(--border)] pt-3" role="status">
            <p
              className={`text-xs font-body ${
                invite.highlighted ? 'font-medium text-[var(--amber-ink)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              {invite.text}
            </p>
            {invite.resend ? (
              <button
                type="button"
                className="min-h-11 text-xs font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline disabled:opacity-50 sm:min-h-8"
                title={invite.resend.title}
                disabled={invite.resend.disabled}
                onClick={invite.resend.onResend}
              >
                Renvoyer l’invitation
              </button>
            ) : null}
          </div>
        ) : null}

        {clientId ? (
          <div className="mt-4 border-t border-[var(--border)] pt-4">
            <Link
              to={`/dashboard/client/${clientId}`}
              className="inline-flex min-h-11 items-center text-sm font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline sm:min-h-9"
            >
              Ouvrir la fiche client complète
            </Link>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
