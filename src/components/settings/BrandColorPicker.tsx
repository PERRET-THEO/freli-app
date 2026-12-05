import { BRAND_COLOR_PRESETS, DEFAULT_BRAND_COLOR } from '../../lib/agencyBranding'
import { derivePortalTokens } from '../../lib/portalTheme'

type BrandColorPickerProps = {
  value: string
  onChange: (color: string) => void
}

export function BrandColorPicker({ value, onChange }: BrandColorPickerProps) {
  const normalized = value || DEFAULT_BRAND_COLOR
  const tokens = derivePortalTokens(normalized)

  const isPreset = BRAND_COLOR_PRESETS.some(
    (preset) => preset.value.toLowerCase() === normalized.toLowerCase(),
  )

  return (
    <div className="space-y-3">
      <div>
        <p id="brand-color-label" className="text-sm font-body font-medium text-[var(--ink-soft)]">
          Couleur d&apos;accent du portail
        </p>
        <p className="mt-0.5 text-xs font-body text-[var(--ink-muted)]">
          Boutons et barre de progression de vos clients. Le texte des boutons passe en noir ou en blanc pour rester lisible.
        </p>
      </div>
      <div role="group" aria-labelledby="brand-color-label" className="flex flex-wrap items-center gap-2">
        {BRAND_COLOR_PRESETS.map((preset) => {
          const selected = normalized.toLowerCase() === preset.value.toLowerCase()
          return (
            <button
              key={preset.value}
              type="button"
              title={preset.label}
              aria-label={preset.label}
              aria-pressed={selected}
              onClick={() => onChange(preset.value)}
              className={`h-10 w-10 rounded-full ring-2 ring-offset-2 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] ${
                selected ? 'ring-[var(--ink)]' : 'ring-transparent hover:ring-[var(--border)]'
              }`}
              style={{ backgroundColor: preset.value }}
            />
          )
        })}
        <label
          className={`relative flex h-10 w-10 cursor-pointer items-center justify-center overflow-hidden rounded-full border ring-2 ring-offset-2 transition focus-within:outline focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-[var(--accent)] ${
            isPreset ? 'border-[var(--border)] bg-[var(--white)] ring-transparent' : 'border-transparent ring-[var(--ink)]'
          }`}
          style={isPreset ? undefined : { backgroundColor: normalized }}
          title="Couleur personnalisée"
        >
          {isPreset ? <span className="text-sm font-body text-[var(--ink-muted)]" aria-hidden>+</span> : null}
          <input
            type="color"
            value={normalized}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Couleur personnalisée"
          />
        </label>
        <span className="ml-1 font-mono text-sm text-[var(--ink-muted)]">{normalized.toLowerCase()}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-body font-medium"
          style={{ backgroundColor: tokens.accent, color: tokens.accentFg }}
        >
          Aperçu bouton
        </span>
        <span className="font-body text-sm text-[var(--ink-muted)]">
          Lisibilité du texte : {tokens.buttonContrast.toFixed(1)}:1
        </span>
      </div>
      {!tokens.passesOnWhiteUi ? (
        <p className="rounded-[var(--radius-sm)] bg-[var(--amber-soft)] px-3 py-2 text-sm font-body text-[var(--ink)]">
          Cette couleur ressort peu sur fond clair ({tokens.onWhiteContrast.toFixed(1)}:1) : les liens
          du portail seront moins lisibles. Ce n&apos;est pas bloquant.
        </p>
      ) : null}
    </div>
  )
}
