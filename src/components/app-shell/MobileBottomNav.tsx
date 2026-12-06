import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Ellipsis } from 'lucide-react'
import {
  MOBILE_MORE_NAV,
  MOBILE_PRIMARY_NAV,
  NEW_PROJECT_NAV,
  type NavDestination,
} from './navConfig'
import { NavIcon } from './NavIcon'
import { useAppChrome } from './appChromeContext'

function MobileMoreMenu() {
  const [open, setOpen] = useState(false)
  const { setCommandOpen } = useAppChrome()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    // La bulle Crisp se place au-dessus de « Plus » : on la masque tant que le menu est ouvert.
    const root = document.documentElement
    root.setAttribute('data-mobile-more-open', '')
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
      root.removeAttribute('data-mobile-more-open')
    }
  }, [open])

  return (
    <div
      ref={ref}
      data-mobile-more
      className="relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-[var(--radius-sm)] px-1 py-1.5 transition ${
          open ? 'text-[var(--accent)]' : 'text-[var(--nav-fg-muted)]'
        }`}
        aria-label="Plus d'options"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <NavIcon icon={Ellipsis} size="sm" active={open} />
        <span className="max-w-full truncate text-xs font-body font-semibold">
          Plus
        </span>
      </button>
      {open ? (
        <div
          role="menu"
          className="absolute bottom-full right-3 z-50 mb-2 w-44 rounded-[var(--radius-md)] border border-[var(--nav-border)] bg-[var(--nav-menu-bg)] py-1 shadow-lg"
        >
          {/* Sur mobile, pas de ⌘K : la recherche s'ouvre d'ici. */}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              setCommandOpen(true)
            }}
            className="block min-h-11 w-full px-4 py-3 text-left text-sm font-body text-[var(--nav-fg-strong)] hover:bg-[var(--nav-hover)]"
          >
            Rechercher
          </button>
          {MOBILE_MORE_NAV.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block min-h-11 px-4 py-3 text-sm font-body text-[var(--nav-fg-strong)] hover:bg-[var(--nav-hover)]"
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function BottomNavLink({ item }: { item: NavDestination }) {
  const visibleLabel = item.shortLabel ?? item.label
  // Nom complet pour les lecteurs d'écran, seulement s'il contient le libellé visible (WCAG 2.5.3).
  const ariaLabel =
    visibleLabel !== item.label && item.label.toLowerCase().includes(visibleLabel.toLowerCase())
      ? item.label
      : undefined

  return (
    <NavLink
      to={item.to}
      end={item.end}
      aria-label={ariaLabel}
      className={({ isActive }) =>
        `flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[var(--radius-sm)] px-1 py-1.5 transition ${
          isActive ? 'text-[var(--accent)]' : 'text-[var(--nav-fg-muted)]'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <NavIcon icon={item.icon} size="sm" active={isActive} />
          <span className="max-w-full truncate text-xs font-body font-semibold">{visibleLabel}</span>
        </>
      )}
    </NavLink>
  )
}

/** In-flow bottom nav (parent provides shrink-0). Avoids iOS standalone fixed-bottom gap. */
export function MobileBottomNav() {
  const navRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const el = navRef.current
    if (!el) return

    const root = document.documentElement
    const sync = () => {
      root.style.setProperty('--mobile-nav-height', `${el.offsetHeight}px`)
      // Distance entre le bord droit et le centre de « Plus » : la bulle Crisp s'y aligne.
      const more = el.querySelector<HTMLElement>('[data-mobile-more]')
      if (more) {
        const rect = more.getBoundingClientRect()
        const centerRight = root.clientWidth - (rect.left + rect.width / 2)
        root.style.setProperty('--mobile-more-center-right', `${Math.round(centerRight)}px`)
      }
    }
    sync()

    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => {
      observer.disconnect()
      root.style.removeProperty('--mobile-nav-height')
      root.style.removeProperty('--mobile-more-center-right')
    }
  }, [])

  return (
    <nav
      ref={navRef}
      className="border-t border-[var(--nav-border)] bg-[var(--nav-bg)] px-1 pb-[max(0.5rem,var(--safe-bottom))] pt-2"
      aria-label="Navigation mobile"
    >
      <div className="mx-auto flex max-w-lg items-end justify-between">
        {MOBILE_PRIMARY_NAV.slice(0, 2).map((item) => (
          <BottomNavLink key={item.id} item={item} />
        ))}

        <Link
          to={NEW_PROJECT_NAV.to}
          className="-mt-3 flex shrink-0 flex-col items-center px-1"
          aria-label={NEW_PROJECT_NAV.label}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--white)] shadow-[0_4px_16px_rgba(91,110,245,0.45)]">
            <NavIcon icon={NEW_PROJECT_NAV.icon} active />
          </span>
          <span className="mt-0.5 max-w-[4.5rem] truncate text-center text-xs font-body font-semibold leading-tight text-[var(--accent)]">
            {NEW_PROJECT_NAV.shortLabel}
          </span>
        </Link>

        {MOBILE_PRIMARY_NAV.slice(2).map((item) => (
          <BottomNavLink key={item.id} item={item} />
        ))}

        <MobileMoreMenu />
      </div>
    </nav>
  )
}
