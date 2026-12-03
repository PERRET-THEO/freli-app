import { useContext, createContext } from 'react'
import type { SidebarMode } from './sidebarPeek'

export type NavTheme = 'dark' | 'light'

export type AppChromeContextValue = {
  /** Rendu en rail d'icônes (mode auto, aperçu fermé). */
  collapsed: boolean
  sidebarMode: SidebarMode
  setSidebarMode: (mode: SidebarMode) => void
  toggleSidebarMode: () => void
  /** Aperçu au survol ouvert (mode auto uniquement). */
  peekOpen: boolean
  setPeekOpen: (open: boolean) => void
  navTheme: NavTheme
  setNavTheme: (theme: NavTheme) => void
  commandOpen: boolean
  setCommandOpen: (open: boolean) => void
  toggleCommand: () => void
}

export const AppChromeContext = createContext<AppChromeContextValue | null>(null)

export function useAppChrome() {
  const ctx = useContext(AppChromeContext)
  if (!ctx) {
    throw new Error('useAppChrome must be used within AppChromeProvider')
  }
  return ctx
}
