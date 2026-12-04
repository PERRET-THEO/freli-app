import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Tailwind 3 ne sait pas appliquer une opacité (`/40`) à une couleur en variable CSS :
 * `bg-[var(--accent)]/40` ne génère aucune règle et l'élément perd sa teinte en silence.
 * On écrit plutôt `bg-[color:color-mix(in_srgb,var(--accent)_40%,transparent)]`.
 */
const MUTE_OPACITY = /\[var\(--[a-z0-9-]+\)\]\/\d+/g

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return /\.(tsx?|css)$/.test(name) && !name.endsWith('.test.ts') ? [path] : []
  })
}

describe('classes Tailwind sur couleurs en variable', () => {
  it("n'utilise aucun modificateur d'opacité que Tailwind 3 ignore", () => {
    const offenders = sourceFiles(join(process.cwd(), 'src')).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(MUTE_OPACITY)].map(
        (match) => `${file.replace(process.cwd() + '/', '')}: ${match[0]}`,
      ),
    )
    expect(offenders).toEqual([])
  })
})
