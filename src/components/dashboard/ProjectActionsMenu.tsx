import { useEffect, useRef, type RefObject } from 'react'

type ProjectActionsMenuProps = {
  token: string
  /** Bouton « ⋯ » : un clic dessus ne compte pas comme un clic extérieur. */
  triggerRef: RefObject<HTMLElement | null>
  className?: string
  /** false quand « Copier le lien client » est déjà un bouton visible à côté du menu. */
  showCopyLink?: boolean
  onClose: () => void
  onCopyLink: (token: string) => void
  onDelete: () => void
}

/** Menu « ⋯ » d'un projet (carte et ligne de liste). Se ferme au clic extérieur et avec Échap. */
export function ProjectActionsMenu({
  token,
  triggerRef,
  className = '',
  showCopyLink = true,
  onClose,
  onCopyLink,
  onDelete,
}: ProjectActionsMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (event: MouseEvent) => {
      const target = event.target as Node
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      onClose()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [onClose, triggerRef])

  return (
    <div
      ref={menuRef}
      role="menu"
      className={`absolute z-20 w-52 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)] py-1 shadow-lg ${className}`}
    >
      <a
        href={`${typeof window !== 'undefined' ? window.location.origin : ''}/p/${token}`}
        target="_blank"
        rel="noopener noreferrer"
        role="menuitem"
        className="block w-full px-4 py-2 text-left text-sm font-body text-[var(--ink)] hover:bg-[var(--surface)]"
      >
        Voir le portail client
      </a>
      {showCopyLink ? (
        <button
          type="button"
          role="menuitem"
          className="w-full px-4 py-2 text-left text-sm font-body text-[var(--ink)] hover:bg-[var(--surface)]"
          onClick={() => onCopyLink(token)}
        >
          Copier le lien client
        </button>
      ) : null}
      <hr className="my-1 border-[var(--border)]" />
      <button
        type="button"
        role="menuitem"
        className="w-full px-4 py-2 text-left text-sm font-body text-[var(--danger)] hover:bg-[var(--danger-soft)]"
        onClick={onDelete}
      >
        Supprimer le projet
      </button>
    </div>
  )
}
