import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSidebarPeek, parseSidebarMode, SIDEBAR_PEEK_CLOSE_MS, SIDEBAR_PEEK_OPEN_MS } from './sidebarPeek'

/** Mesuré sur le tableau de bord Supabase : ouverture/fermeture immédiates, largeur animée en 100 ms linéaire. */
const OPEN_MS = 120
const CLOSE_MS = 180

describe('parseSidebarMode', () => {
  it('passe en mode auto par défaut (aucun cookie)', () => {
    expect(parseSidebarMode(null)).toBe('auto')
  })

  it('garde la navigation épinglée si l’utilisateur l’a choisie', () => {
    expect(parseSidebarMode('pinned')).toBe('pinned')
  })

  it('ignore une valeur inconnue', () => {
    expect(parseSidebarMode('1')).toBe('auto')
  })

  it('écran tactile sans survol (tablette) : navigation épinglée par défaut, libellés visibles', () => {
    expect(parseSidebarMode(null, false)).toBe('pinned')
    expect(parseSidebarMode('1', false)).toBe('pinned')
  })

  it('écran tactile : respecte le choix enregistré par l’utilisateur', () => {
    expect(parseSidebarMode('auto', false)).toBe('auto')
    expect(parseSidebarMode('pinned', false)).toBe('pinned')
  })
})

describe('script de démarrage (index.html)', () => {
  const html = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8')
  const script = html.match(/<script>([\s\S]*?freli_sidebar_mode[\s\S]*?)<\/script>/)?.[1] ?? ''

  function run(cookie: string, canHover: boolean) {
    document.cookie.split(';').forEach((c) => {
      document.cookie = `${c.split('=')[0].trim()}=; max-age=0; path=/`
    })
    if (cookie) document.cookie = cookie
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(hover: hover)' ? canHover : false }))
    document.documentElement.removeAttribute('data-sidebar')
    new Function(script)()
    vi.unstubAllGlobals()
    return document.documentElement.getAttribute('data-sidebar')
  }

  it('applique le même choix que parseSidebarMode avant le premier rendu', () => {
    expect(script).not.toBe('')
    expect(run('', true)).toBe('auto')
    expect(run('', false)).toBe('pinned')
    expect(run('freli_sidebar_mode=auto', false)).toBe('auto')
    expect(run('freli_sidebar_mode=pinned', true)).toBe('pinned')
  })
})

describe('createSidebarPeek', () => {
  let open: boolean
  let peek: ReturnType<typeof createSidebarPeek>

  beforeEach(() => {
    vi.useFakeTimers()
    open = false
    peek = createSidebarPeek({ onChange: (next) => (open = next) })
  })

  afterEach(() => {
    peek.dispose()
    vi.useRealTimers()
  })

  it('comme Supabase : s’ouvre dès que la souris entre, sans délai', () => {
    expect(SIDEBAR_PEEK_OPEN_MS).toBe(0)
    peek.pointerEnter()
    expect(open).toBe(true)
  })

  it('comme Supabase : se referme dès que la souris sort, sans marge', () => {
    expect(SIDEBAR_PEEK_CLOSE_MS).toBe(0)
    peek.pointerEnter()
    peek.pointerLeave()
    expect(open).toBe(false)
  })

  describe('avec des délais explicites', () => {
    beforeEach(() => {
      peek.dispose()
      peek = createSidebarPeek({ onChange: (next) => (open = next), openDelayMs: OPEN_MS, closeDelayMs: CLOSE_MS })
    })

    it('n’ouvre qu’après le délai de survol', () => {
      peek.pointerEnter()
      vi.advanceTimersByTime(OPEN_MS - 1)
      expect(open).toBe(false)
      vi.advanceTimersByTime(1)
      expect(open).toBe(true)
    })

    it('n’ouvre pas si la souris repart avant le délai', () => {
      peek.pointerEnter()
      vi.advanceTimersByTime(OPEN_MS - 50)
      peek.pointerLeave()
      vi.advanceTimersByTime(1000)
      expect(open).toBe(false)
    })

    it('reste ouverte si la souris revient pendant la marge de fermeture', () => {
      peek.pointerEnter()
      vi.advanceTimersByTime(OPEN_MS)
      peek.pointerLeave()
      vi.advanceTimersByTime(CLOSE_MS - 50)
      peek.pointerEnter()
      vi.advanceTimersByTime(1000)
      expect(open).toBe(true)
    })
  })

  it('ouvre tout de suite au focus clavier', () => {
    peek.keyboardFocusIn()
    expect(open).toBe(true)
  })

  it('reste ouverte tant que le focus clavier est dedans, même si la souris sort', () => {
    peek.keyboardFocusIn()
    peek.pointerEnter()
    peek.pointerLeave()
    vi.advanceTimersByTime(1000)
    expect(open).toBe(true)
  })

  it('se referme quand le focus clavier sort et que la souris n’est pas dessus', () => {
    peek.keyboardFocusIn()
    peek.focusOut()
    expect(open).toBe(false)
  })

  it('se referme immédiatement avec Échap', () => {
    peek.pointerEnter()
    peek.dismiss()
    expect(open).toBe(false)
  })

  it('ne se rouvre pas toute seule après Échap tant que la souris ne ressort pas', () => {
    peek.pointerEnter()
    peek.dismiss()
    vi.advanceTimersByTime(1000)
    expect(open).toBe(false)
    peek.pointerLeave()
    peek.pointerEnter()
    expect(open).toBe(true)
  })
})

describe('animation de la sidebar (mêmes temps que Supabase)', () => {
  const read = (file: string) => readFileSync(resolve(__dirname, file), 'utf8')
  const files = ['AppSidebar.tsx', 'NavItem.tsx', 'AccountMenu.tsx', '../DashboardLayout.tsx']

  it('la largeur et le décalage du contenu s’animent en 100 ms linéaire', () => {
    expect(read('AppSidebar.tsx')).toMatch(/md:transition-\[width,box-shadow\] md:duration-100 md:ease-linear/)
    expect(read('../DashboardLayout.tsx')).toMatch(/transition-\[padding\] duration-100 ease-linear/)
  })

  it.each(files)('%s n’a aucune durée d’animation plus longue que 100 ms', (file) => {
    expect(read(file)).not.toMatch(/duration-(150|200|300|500|700|1000)\b/)
  })
})
