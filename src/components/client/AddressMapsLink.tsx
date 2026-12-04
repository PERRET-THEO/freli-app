import { MapPin } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { currentMapsPlatform, mapsAppChoices } from '../../lib/contactLinks'

type AddressMapsLinkProps = {
  address: string
}

const ITEM =
  'flex min-h-11 w-full items-center px-4 text-left text-sm font-body text-[var(--ink)] hover:bg-[var(--surface)] focus-visible:bg-[var(--surface)] focus-visible:outline-none sm:min-h-10'

/**
 * Adresse cliquable : un clic demande dans quelle application de cartes l'ouvrir
 * (Plans, Google Maps, Waze… selon l'appareil), ou permet de la copier. La liste
 * s'ouvre dans le flux, sous l'adresse, pour ne jamais être coupée par une fenêtre
 * qui défile.
 */
export function AddressMapsLink({ address }: AddressMapsLinkProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const choices = mapsAppChoices(address, currentMapsPlatform())

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const closeOutside = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => document.removeEventListener('mousedown', closeOutside)
  }, [open])

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape') {
      // Ne ferme que le menu, pas la fenêtre qui le contient.
      event.stopPropagation()
      close()
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      items[(index + step + items.length) % items.length]?.focus()
    } else if (event.key === 'Tab') {
      setOpen(false)
    }
  }

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Presse-papiers refusé : l'adresse reste lisible et sélectionnable.
    }
    close()
  }

  return (
    <div ref={wrapperRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="-mx-1 flex min-h-11 w-[calc(100%+0.5rem)] items-start gap-1.5 rounded-[var(--radius-sm)] px-1 py-0.5 text-left text-[var(--accent)] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span className="min-w-0 break-words">{address}</span>
        <span className="sr-only">: ouvrir dans une application de cartes</span>
      </button>
      {copied ? (
        <p className="mt-1 text-xs font-body text-[var(--mint-ink)]" role="status">
          Adresse copiée.
        </p>
      ) : null}
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label="Ouvrir l’adresse dans"
          onKeyDown={onMenuKeyDown}
          className="mt-1 w-full max-w-64 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)] py-1 shadow-sm"
        >
          <p className="px-4 pb-1 pt-1.5 text-xs font-body text-[var(--ink-muted)]" aria-hidden>
            Ouvrir dans…
          </p>
          {choices.map((choice) => (
            <a
              key={choice.id}
              role="menuitem"
              href={choice.href}
              target={choice.id === 'geo' ? undefined : '_blank'}
              rel="noopener noreferrer"
              className={ITEM}
              onClick={() => setOpen(false)}
            >
              {choice.label}
            </a>
          ))}
          <hr className="my-1 border-[var(--border)]" />
          <button type="button" role="menuitem" className={ITEM} onClick={() => void copyAddress()}>
            Copier l’adresse
          </button>
        </div>
      ) : null}
    </div>
  )
}
