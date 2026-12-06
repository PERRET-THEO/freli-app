/**
 * Tirage des confettis qui fêtent la fin de l'onboarding dans le portail client :
 * deux salves lancées depuis les coins bas de l'écran, puis une pluie depuis le haut.
 * Calcul pur (le hasard est injecté) pour rester testable et hors du rendu React.
 */

export type ConfettiKind = 'burst-left' | 'burst-right' | 'rain'
export type ConfettiShape = 'rect' | 'strip' | 'circle'

export type ConfettiPiece = {
  id: number
  kind: ConfettiKind
  shape: ConfettiShape
  color: string
  width: number
  height: number
  /** Position horizontale de départ, en % de l'écran. */
  left: number
  /** Déplacement horizontal total, en vw (salves : vers le centre ; pluie : balancement). */
  dx: number
  /** Hauteur atteinte par une salve, en vh (négatif = vers le haut). */
  peak: number
  /** Rotation totale, en degrés. */
  rotate: number
  delay: number
  duration: number
}

/** Couleur de l'agence, définie par le thème du portail. */
export const CONFETTI_ACCENT = 'var(--accent)'

// L'accent revient deux fois pour dominer légèrement la palette.
const PALETTE = [CONFETTI_ACCENT, CONFETTI_ACCENT, '#2dd4a0', '#f5a623', '#8b9bff', '#ef4444', '#38bdf8', '#f472b6']
const SHAPES: ConfettiShape[] = ['rect', 'rect', 'strip', 'circle']

const BURST_COUNT = 40
const RAIN_COUNT = 80

type Random = () => number

function between(random: Random, min: number, max: number) {
  return min + random() * (max - min)
}

function pick<T>(random: Random, list: readonly T[]): T {
  return list[Math.floor(random() * list.length) % list.length]
}

function dimensions(shape: ConfettiShape, size: number) {
  if (shape === 'strip') return { width: size * 0.45, height: size * 1.7 }
  if (shape === 'circle') return { width: size * 0.8, height: size * 0.8 }
  return { width: size, height: size * 0.6 }
}

function piece(id: number, kind: ConfettiKind, random: Random): ConfettiPiece {
  const shape = pick(random, SHAPES)
  const base = {
    id,
    kind,
    shape,
    color: pick(random, PALETTE),
    ...dimensions(shape, between(random, 7, 13)),
    rotate: between(random, 360, 1080) * (random() < 0.5 ? -1 : 1),
  }
  if (kind === 'rain') {
    return {
      ...base,
      left: between(random, 0, 100),
      dx: between(random, -8, 8),
      peak: 0,
      delay: between(random, 0.3, 2.6),
      duration: between(random, 3, 4.2),
    }
  }
  const towardCenter = kind === 'burst-left' ? 1 : -1
  return {
    ...base,
    left: kind === 'burst-left' ? 0 : 100,
    dx: towardCenter * between(random, 12, 55),
    peak: -between(random, 45, 85),
    delay: between(random, 0, 0.25),
    duration: between(random, 2.4, 3.6),
  }
}

export function buildPortalConfetti(random: Random = Math.random): ConfettiPiece[] {
  const pieces: ConfettiPiece[] = []
  let id = 0
  for (let i = 0; i < BURST_COUNT; i += 1) pieces.push(piece(id++, 'burst-left', random))
  for (let i = 0; i < BURST_COUNT; i += 1) pieces.push(piece(id++, 'burst-right', random))
  for (let i = 0; i < RAIN_COUNT; i += 1) pieces.push(piece(id++, 'rain', random))
  return pieces
}

/** Durée après laquelle tous les confettis sont retombés. */
export const PORTAL_CONFETTI_DURATION_MS = 7000
