import { describe, expect, it } from 'vitest'
import { buildPortalConfetti, CONFETTI_ACCENT } from './portalConfetti'

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('buildPortalConfetti', () => {
  const pieces = buildPortalConfetti(seeded(42))

  it('lance une grande pluie de confettis', () => {
    expect(pieces.length).toBeGreaterThanOrEqual(150)
  })

  it('tire deux salves depuis les côtés en plus de la pluie', () => {
    const left = pieces.filter((p) => p.kind === 'burst-left')
    const right = pieces.filter((p) => p.kind === 'burst-right')
    expect(left.length).toBeGreaterThanOrEqual(30)
    expect(right.length).toBe(left.length)
    expect(left.every((p) => p.dx > 0)).toBe(true)
    expect(right.every((p) => p.dx < 0)).toBe(true)
    expect(pieces.some((p) => p.kind === 'rain')).toBe(true)
  })

  it('mélange plusieurs formes', () => {
    expect(new Set(pieces.map((p) => p.shape))).toEqual(new Set(['rect', 'strip', 'circle']))
  })

  it('reprend la couleur de l’agence', () => {
    expect(pieces.some((p) => p.color === CONFETTI_ACCENT)).toBe(true)
  })

  it('reste dans des bornes raisonnables', () => {
    for (const p of pieces) {
      expect(p.left).toBeGreaterThanOrEqual(0)
      expect(p.left).toBeLessThanOrEqual(100)
      expect(p.width).toBeGreaterThan(0)
      expect(p.height).toBeGreaterThan(0)
      expect(p.delay + p.duration).toBeLessThanOrEqual(7)
    }
  })

  it('donne des identifiants uniques', () => {
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length)
  })
})
