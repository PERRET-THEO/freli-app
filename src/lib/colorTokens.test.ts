import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { contrastRatio } from './portalTheme'

/** Lit la valeur hexadécimale d'un jeton déclaré dans :root (src/index.css). */
const css = readFileSync(resolve(__dirname, '../index.css'), 'utf8')
function token(name: string): string {
  const match = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))
  if (!match) throw new Error(`Jeton --${name} introuvable ou non hexadécimal`)
  return match[1]
}

/**
 * WCAG AA, texte normal. Le violet de marque (--accent) est volontairement hors de ce test :
 * il reste la couleur d'origine (#5b6ef5), identique aux réseaux et supports Freli.
 */
const AA = 4.5

describe('violet de marque Freli (couleur d’origine, identique aux réseaux)', () => {
  it.each([
    ['accent', '#5b6ef5'],
    ['accent-strong', '#5163dc'],
    ['accent-light', '#8b9bff'],
    ['accent-soft', '#eef0ff'],
  ])('--%s reste %s', (name, hex) => {
    expect(token(name).toLowerCase()).toBe(hex)
  })

  it('le fond des modales floute sans modifier les couleurs (pas de saturation)', () => {
    expect(css).not.toMatch(/backdrop-filter:[^;]*(saturate|hue-rotate|contrast|brightness)/)
  })
})

describe('jetons de couleur (contrastes WCAG AA)', () => {
  const pairs: [texte: string, fond: string][] = [
    ['status-action-fg', 'status-action-soft'],
    ['status-blocked', 'status-blocked-soft'],
    ['status-done-fg', 'status-done-soft-hex'],
    ['status-waiting-fg', 'status-waiting-soft'],
    ['mint-ink', 'white'],
    ['mint-ink', 'mint-soft'],
    ['amber-ink', 'white'],
    ['amber-ink', 'amber-soft'],
    ['danger', 'white'],
    ['danger', 'danger-soft'],
  ]

  it.each(pairs)('--%s sur --%s atteint 4,5:1', (fg, bg) => {
    const background = bg === 'status-done-soft-hex' ? token('mint-soft') : token(bg)
    expect(contrastRatio(token(fg), background)).toBeGreaterThanOrEqual(AA)
  })

  it('le texte blanc des boutons « Supprimer » atteint 4,5:1', () => {
    expect(contrastRatio(token('white'), token('danger'))).toBeGreaterThanOrEqual(AA)
  })
})
