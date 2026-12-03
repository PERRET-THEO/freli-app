import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { NAV_THEME_COOKIE, SIDEBAR_COOKIE_MAX_AGE } from './navConfig'
import { AppChromeContext, type NavTheme } from './appChromeContext'
import { canHover, parseSidebarMode, SIDEBAR_MODE_COOKIE, type SidebarMode } from './sidebarPeek'

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; SameSite=Lax`
}

function readInitialMode(): SidebarMode {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-sidebar')
    if (attr === 'auto' || attr === 'pinned') return attr
  }
  return parseSidebarMode(readCookie(SIDEBAR_MODE_COOKIE), canHover())
}

function applyMode(mode: SidebarMode) {
  document.documentElement.setAttribute('data-sidebar', mode)
  writeCookie(SIDEBAR_MODE_COOKIE, mode)
}

function readInitialTheme(): NavTheme {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement.getAttribute('data-nav-theme')
    if (attr === 'light' || attr === 'dark') return attr
  }
  const cookie = readCookie(NAV_THEME_COOKIE)
  return cookie === 'light' ? 'light' : 'dark'
}

export function AppChromeProvider({ children }: { children: ReactNode }) {
  const [sidebarMode, setSidebarModeState] = useState<SidebarMode>(readInitialMode)
  const [peekOpen, setPeekOpen] = useState(false)
  const [navTheme, setNavThemeState] = useState<NavTheme>(readInitialTheme)
  const [commandOpen, setCommandOpen] = useState(false)

  const setSidebarMode = useCallback((mode: SidebarMode) => {
    setSidebarModeState(mode)
    setPeekOpen(false)
    applyMode(mode)
  }, [])

  const toggleSidebarMode = useCallback(() => {
    setSidebarMode(sidebarMode === 'pinned' ? 'auto' : 'pinned')
  }, [sidebarMode, setSidebarMode])

  const setNavTheme = useCallback((theme: NavTheme) => {
    setNavThemeState(theme)
    document.documentElement.setAttribute('data-nav-theme', theme)
    writeCookie(NAV_THEME_COOKIE, theme)
  }, [])

  const toggleCommand = useCallback(() => {
    setCommandOpen((open) => !open)
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-sidebar', sidebarMode)
    document.documentElement.setAttribute('data-nav-theme', navTheme)
  }, [sidebarMode, navTheme])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      const isTyping =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((open) => !open)
        return
      }

      if (isTyping || event.metaKey || event.ctrlKey || event.altKey) return

      if (event.key === '[') {
        event.preventDefault()
        setSidebarModeState((prev) => {
          const next: SidebarMode = prev === 'pinned' ? 'auto' : 'pinned'
          applyMode(next)
          return next
        })
        setPeekOpen(false)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const collapsed = sidebarMode === 'auto' && !peekOpen

  const value = useMemo(
    () => ({
      collapsed,
      sidebarMode,
      setSidebarMode,
      toggleSidebarMode,
      peekOpen,
      setPeekOpen,
      navTheme,
      setNavTheme,
      commandOpen,
      setCommandOpen,
      toggleCommand,
    }),
    [
      collapsed,
      sidebarMode,
      setSidebarMode,
      toggleSidebarMode,
      peekOpen,
      navTheme,
      setNavTheme,
      commandOpen,
      toggleCommand,
    ],
  )

  return <AppChromeContext.Provider value={value}>{children}</AppChromeContext.Provider>
}
