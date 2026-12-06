import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { Link } from 'react-router-dom'
import { getRecentProjects, type RecentProject } from '../../lib/recentProjects'
import { useNavAttention } from '../../hooks/useNavAttention'
import { AccountMenu } from './AccountMenu'
import { useAppChrome } from './appChromeContext'
import { FOOTER_NAV, NAV_ICONS, NEW_PROJECT_NAV, PRIMARY_NAV } from './navConfig'
import { NavIcon } from './NavIcon'
import { NavItem } from './NavItem'
import { createSidebarPeek, type SidebarPeek } from './sidebarPeek'

const SIDEBAR_RECENTS = 4

/** Le survol ne concerne que la souris / le stylet : rien au toucher. */
function isHoverPointer(event: PointerEvent) {
  return event.pointerType === 'mouse' || event.pointerType === 'pen'
}

function isKeyboardFocus(target: EventTarget) {
  if (!(target instanceof HTMLElement)) return false
  try {
    return target.matches(':focus-visible')
  } catch {
    return false
  }
}

export function AppSidebar() {
  const { collapsed, sidebarMode, peekOpen, setPeekOpen, toggleSidebarMode, toggleCommand } =
    useAppChrome()
  const attention = useNavAttention()
  const peekRef = useRef<SidebarPeek | null>(null)
  const isAuto = sidebarMode === 'auto'

  useEffect(() => {
    if (!isAuto) return
    const peek = createSidebarPeek({ onChange: setPeekOpen })
    peekRef.current = peek
    return () => {
      peek.dispose()
      peekRef.current = null
    }
  }, [isAuto, setPeekOpen])

  const peekHandlers = isAuto
    ? {
        onPointerEnter: (event: PointerEvent) => {
          if (isHoverPointer(event)) peekRef.current?.pointerEnter()
        },
        onPointerLeave: (event: PointerEvent) => {
          if (isHoverPointer(event)) peekRef.current?.pointerLeave()
        },
        onFocus: (event: FocusEvent) => {
          if (isKeyboardFocus(event.target)) peekRef.current?.keyboardFocusIn()
        },
        onBlur: (event: FocusEvent) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            peekRef.current?.focusOut()
          }
        },
        onKeyDown: (event: { key: string }) => {
          if (event.key === 'Escape' && peekOpen) peekRef.current?.dismiss()
        },
      }
    : {}
  const [recents, setRecents] = useState<RecentProject[]>(() => getRecentProjects())
  /** La palette ⌘K garde ses 5 récents ; la barre n'en montre que 4 pour laisser la place au bas fixe. */
  const sidebarRecents = recents.slice(0, SIDEBAR_RECENTS)

  useEffect(() => {
    const refresh = () => setRecents(getRecentProjects())
    window.addEventListener('focus', refresh)
    window.addEventListener('freli:recents-updated', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      window.removeEventListener('freli:recents-updated', refresh)
    }
  }, [])

  const PinIcon = isAuto ? NAV_ICONS.pin : NAV_ICONS.panelCollapse
  const pinLabel = isAuto ? 'Épingler la navigation' : 'Réduire la navigation'
  /** Libellés toujours rendus (aucun décalage des icônes) : ils apparaissent en fondu. */
  const fade = `whitespace-nowrap transition-opacity duration-100 ${collapsed ? 'opacity-0' : 'opacity-100'}`
  const focusRing =
    'outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--nav-ring-offset)]'

  return (
    <aside
      className={`nav-sidebar hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:flex-col md:border-r md:border-[var(--nav-border)] md:bg-[var(--nav-bg)] md:transition-[width,box-shadow] md:duration-100 md:ease-linear ${
        isAuto && peekOpen ? 'md:shadow-[12px_0_32px_-16px_rgba(0,0,0,0.45)]' : ''
      }`}
      style={{ width: collapsed ? 'var(--sidebar-width-icon)' : 'var(--sidebar-width)' }}
      aria-label="Navigation principale"
      data-peek={isAuto ? (peekOpen ? 'open' : 'closed') : undefined}
      {...peekHandlers}
    >
      {/*
        Colonne d'icônes fixe : rail de 52 px, marge de 8 px, centre des icônes à 26 px du bord,
        que la barre soit réduite ou ouverte. Ne pas changer les paddings selon `collapsed`.
      */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-2 py-4">
        <Link
          to="/dashboard"
          className={`flex h-8 shrink-0 items-center gap-2.5 rounded-[var(--radius-sm)] pl-0.5 ${focusRing}`}
          aria-label="Freli — vue d'ensemble"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent)] font-display text-xs font-extrabold tracking-tight text-[var(--white)]">
            Fr
          </div>
          <span
            className={`truncate font-display text-lg font-extrabold tracking-tighter text-[var(--nav-fg-strong)] ${fade}`}
            aria-hidden
          >
            Freli
          </span>
        </Link>

        <Link
          to={NEW_PROJECT_NAV.to}
          className={`mt-3 flex h-9 shrink-0 items-center gap-2.5 overflow-hidden rounded-[var(--radius-sm)] bg-[var(--accent)] pl-2 pr-2.5 font-body text-sm font-semibold text-[var(--white)] transition hover:brightness-105 ${focusRing}`}
        >
          <NavIcon icon={NEW_PROJECT_NAV.icon} active />
          <span className={`min-w-0 flex-1 truncate ${fade}`}>{NEW_PROJECT_NAV.label}</span>
        </Link>

        <button
          type="button"
          onClick={toggleCommand}
          className={`mt-2 flex h-9 w-full shrink-0 items-center gap-2.5 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--nav-border)] bg-[var(--nav-account-bg)] pl-2 pr-2 text-left font-body text-sm text-[var(--nav-fg-muted)] transition hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)] ${focusRing}`}
        >
          <NavIcon icon={NAV_ICONS.search} size="sm" />
          <span className={`min-w-0 flex-1 truncate ${fade}`}>Rechercher…</span>
          <kbd
            className={`shrink-0 rounded border border-[var(--nav-border)] px-1.5 py-0.5 font-body text-xs text-[var(--nav-fg-muted)] ${fade}`}
            aria-hidden
          >
            ⌘K
          </kbd>
        </button>

        <nav className="mt-4 flex flex-col gap-0.5" aria-label="Destination">
          {PRIMARY_NAV.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              badge={item.badgeKey ? attention[item.badgeKey] : 0}
            />
          ))}
        </nav>

        {sidebarRecents.length > 0 ? (
          <div className={`mt-6 ${collapsed ? 'invisible' : ''} ${fade}`}>
            <p className="pl-2 text-xs font-display font-bold uppercase tracking-[0.16em] text-[var(--nav-fg-muted)]">
              Récents
            </p>
            <ul className="mt-1.5 flex flex-col gap-0.5">
              {sidebarRecents.map((project) => (
                <li key={project.id}>
                  <Link
                    to={`/dashboard/project/${project.id}`}
                    className={`flex h-8 items-center gap-2.5 overflow-hidden rounded-[var(--radius-sm)] pl-[9px] pr-2.5 font-body text-[13px] text-[var(--nav-fg)] transition hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg-strong)] ${focusRing}`}
                  >
                    <NavIcon icon={NAV_ICONS.history} size="sm" className="opacity-70" />
                    <span className="truncate">{project.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Bas fixe : reste visible même quand la zone du dessus défile. */}
      <div data-sidebar-footer className="shrink-0 space-y-2 border-t border-[var(--nav-border)] px-2 py-3">
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={toggleSidebarMode}
            title={collapsed ? `${pinLabel} ([)` : undefined}
            aria-label={pinLabel}
            className={`flex h-8 w-full items-center gap-2.5 overflow-hidden rounded-[var(--radius-sm)] pl-[9px] pr-2 text-[var(--nav-fg-muted)] transition hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)] ${focusRing}`}
          >
            <NavIcon icon={PinIcon} size="sm" />
            <span className={`min-w-0 flex-1 truncate text-left font-body text-xs ${fade}`}>
              {isAuto ? 'Épingler' : 'Réduire'}
            </span>
            <kbd
              className={`shrink-0 rounded border border-[var(--nav-border)] px-1.5 py-0.5 font-body text-xs text-[var(--nav-fg-muted)] ${fade}`}
              aria-hidden
            >
              [
            </kbd>
          </button>
          {FOOTER_NAV.map((item) => (
            <NavItem key={item.id} item={item} variant="footer" />
          ))}
        </div>
        <AccountMenu />
      </div>
    </aside>
  )
}
