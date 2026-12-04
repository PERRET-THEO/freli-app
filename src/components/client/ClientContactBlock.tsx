import type { ReactNode } from 'react'
import { AddressMapsLink } from './AddressMapsLink'
import {
  formatClientAddress,
  formatPhoneDisplay,
  isNavigableAddress,
  mailtoHref,
  telHref,
  type ClientAddressParts,
} from '../../lib/contactLinks'

type ClientContactBlockProps = {
  email: string
  phone?: string | null
  address?: ClientAddressParts | null
  companyName?: string | null
  /** Intitulé au-dessus des coordonnées ; null quand la carte parente a déjà un titre. */
  label?: string | null
}

function ContactRow({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex min-h-11 items-start gap-3 text-sm font-body">
      <dt className="w-20 shrink-0 pt-0.5 text-[var(--ink-muted)]">{label}</dt>
      <dd className="min-w-0 flex-1 text-[var(--ink)]">{children}</dd>
    </div>
  )
}

export function ClientContactBlock({
  email,
  phone,
  address,
  companyName,
  label = 'Contact',
}: ClientContactBlockProps) {
  const fullAddress = address ? formatClientAddress(address) : null
  const navigable = address ? isNavigableAddress(address) : false
  const phoneDisplay = formatPhoneDisplay(phone)

  return (
    <div>
      {label ? <p className="text-xs font-body font-medium text-[var(--ink-soft)]">{label}</p> : null}
      <dl className={label ? 'mt-3 space-y-2' : 'mt-2 space-y-1'}>
        {companyName ? (
          <ContactRow label="Entreprise">
            <span className="font-semibold text-[var(--ink)]">{companyName}</span>
          </ContactRow>
        ) : null}
        <ContactRow label="Email">
          <a
            href={mailtoHref(email)}
            className="break-all text-[var(--accent)] underline-offset-2 hover:underline"
          >
            {email}
          </a>
        </ContactRow>
        {phoneDisplay ? (
          <ContactRow label="Téléphone">
            <a
              href={telHref(phone ?? phoneDisplay)}
              className="text-[var(--accent)] underline-offset-2 hover:underline"
            >
              {phoneDisplay}
            </a>
          </ContactRow>
        ) : null}
        {fullAddress ? (
          <ContactRow label="Adresse">
            {navigable ? (
              <AddressMapsLink address={fullAddress} />
            ) : (
              <span className="break-words text-[var(--ink-muted)]">{fullAddress}</span>
            )}
          </ContactRow>
        ) : null}
      </dl>
    </div>
  )
}
