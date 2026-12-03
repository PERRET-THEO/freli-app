/**
 * Sidebar en mode « auto » : réduite en rail d'icônes, elle s'ouvre par-dessus le contenu au survol
 * ou au focus clavier, et se referme quand la souris sort.
 * Temps alignés sur le tableau de bord Supabase (mesurés le 03/12/2026) : ouverture et fermeture
 * immédiates, largeur animée en 100 ms linéaire (classes `duration-100 ease-linear`).
 */

export type SidebarMode = 'auto' | 'pinned'

export const SIDEBAR_MODE_COOKIE = 'freli_sidebar_mode'
/** Délai de survol avant ouverture (0 : immédiat, comme Supabase). */
export const SIDEBAR_PEEK_OPEN_MS = 0
/** Marge avant fermeture quand la souris sort (0 : immédiat, comme Supabase). */
export const SIDEBAR_PEEK_CLOSE_MS = 0

/**
 * L'appareil sait-il survoler (souris, trackpad) ? Sur une tablette tactile, le mode auto
 * laisserait la barre réduite aux icônes sans aucun moyen d'en voir les libellés.
 */
export function canHover(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true
  return window.matchMedia('(hover: hover)').matches
}

/**
 * Choix enregistré par l'utilisateur, sinon : auto avec une souris, épinglée sur écran tactile.
 * Même logique que le script de démarrage d'index.html (appliqué avant le premier rendu).
 */
export function parseSidebarMode(value: string | null, hover = true): SidebarMode {
  if (value === 'pinned' || value === 'auto') return value
  return hover ? 'auto' : 'pinned'
}

type SidebarPeekOptions = {
  onChange: (open: boolean) => void
  openDelayMs?: number
  closeDelayMs?: number
}

export type SidebarPeek = {
  pointerEnter: () => void
  pointerLeave: () => void
  keyboardFocusIn: () => void
  focusOut: () => void
  /** Échap : referme tout de suite, sans rouvrir avant que la souris ressorte. */
  dismiss: () => void
  dispose: () => void
}

export function createSidebarPeek({
  onChange,
  openDelayMs = SIDEBAR_PEEK_OPEN_MS,
  closeDelayMs = SIDEBAR_PEEK_CLOSE_MS,
}: SidebarPeekOptions): SidebarPeek {
  let open = false
  let hovered = false
  let keyboardInside = false
  let dismissed = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
    }
  }

  const setOpen = (next: boolean) => {
    if (open === next) return
    open = next
    onChange(next)
  }

  const later = (delayMs: number, next: boolean) => {
    clearTimer()
    if (delayMs <= 0) {
      setOpen(next)
      return
    }
    timer = setTimeout(() => {
      timer = null
      setOpen(next)
    }, delayMs)
  }

  return {
    pointerEnter() {
      hovered = true
      if (dismissed) return
      if (open) {
        clearTimer()
        return
      }
      later(openDelayMs, true)
    },
    pointerLeave() {
      hovered = false
      dismissed = false
      if (keyboardInside) {
        clearTimer()
        return
      }
      if (open) later(closeDelayMs, false)
      else clearTimer()
    },
    keyboardFocusIn() {
      keyboardInside = true
      dismissed = false
      clearTimer()
      setOpen(true)
    },
    focusOut() {
      keyboardInside = false
      if (hovered && !dismissed) return
      clearTimer()
      setOpen(false)
    },
    dismiss() {
      keyboardInside = false
      dismissed = hovered
      clearTimer()
      setOpen(false)
    },
    dispose() {
      clearTimer()
    },
  }
}
