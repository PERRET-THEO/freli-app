import { Link, NavLink, useLocation } from 'react-router-dom'
import { NavIcon } from './NavIcon'
import { matchesActivePrefix, type NavDestination, type NavBadgeKey } from './navConfig'
import { useAppChrome } from './appChromeContext'

type NavItemProps = {
  item: NavDestination
  badge?: number
  variant?: 'primary' | 'footer'
}

function navItemClass(isActive: boolean, variant: 'primary' | 'footer') {
  const base =
    'group relative flex h-9 w-full items-center gap-2.5 rounded-[var(--radius-sm)] text-left font-body text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--nav-ring-offset)]'
  // Padding identique réduite / ouverte : l'icône (20 px) reste centrée sur le rail de 52 px.
  const pad = 'overflow-hidden pl-2 pr-2.5'
  const tone = isActive
    ? 'bg-[var(--nav-active-bg)] font-semibold text-[var(--nav-fg-strong)] shadow-[inset_3px_0_0_0_var(--accent)]'
    : variant === 'footer'
      ? 'font-medium text-[var(--nav-fg-muted)] hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg)]'
      : 'font-medium text-[var(--nav-fg)] hover:bg-[var(--nav-hover)] hover:text-[var(--nav-fg-strong)]'
  return `${base} ${pad} ${tone}`
}

export function NavItem({ item, badge = 0, variant = 'primary' }: NavItemProps) {
  const { collapsed } = useAppChrome()
  const { pathname } = useLocation()
  const showBadge = badge > 0
  const prefixActive = matchesActivePrefix(item, pathname)

  const fade = `transition-opacity duration-100 ${collapsed ? 'opacity-0' : 'opacity-100'}`

  const renderContent = (isActive: boolean) => (
    <>
      <NavIcon
        icon={item.icon}
        active={isActive}
        className={isActive ? 'text-[var(--accent)]' : 'text-current opacity-90'}
      />
      <span className={`min-w-0 flex-1 truncate whitespace-nowrap ${fade}`}>{item.label}</span>
      {showBadge ? (
        <span
          className={`ml-auto shrink-0 rounded-md bg-[var(--nav-badge-bg)] px-1.5 py-0.5 font-body text-xs font-semibold tabular-nums text-[var(--nav-badge-fg)] ${fade}`}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      ) : null}
      {collapsed && showBadge ? (
        <span className="absolute left-[26px] top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden />
      ) : null}
    </>
  )

  const sharedProps = { to: item.to }

  // NavLink n'écrit aria-current que pour sa propre correspondance : sur une page « fille »
  // (ex. fiche client sous « Clients »), on rend un Link marqué actif nous-mêmes.
  if (prefixActive) {
    return (
      <Link {...sharedProps} aria-current="page" className={navItemClass(true, variant)}>
        {renderContent(true)}
      </Link>
    )
  }

  return (
    <NavLink
      {...sharedProps}
      end={item.end}
      className={({ isActive }) => navItemClass(isActive, variant)}
    >
      {({ isActive }) => renderContent(isActive)}
    </NavLink>
  )
}

export type { NavBadgeKey }
