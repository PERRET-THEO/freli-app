import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Field, Input, Select, Textarea } from '../ui'
import { supabase } from '../../lib/supabase'

type Clause = {
  id: string
  title: string
  content: string
  category: string
  is_active: boolean
}

const CATEGORIES = [
  { value: 'general', label: 'Général' },
  { value: 'payment', label: 'Paiement' },
  { value: 'ip', label: 'Propriété intellectuelle' },
  { value: 'confidentiality', label: 'Confidentialité' },
  { value: 'termination', label: 'Résiliation' },
  { value: 'liability', label: 'Responsabilité' },
  { value: 'other', label: 'Autre' },
] as const

type Props = {
  agencyId: string | null
  enabled: boolean
}

export function ClauseLibraryPanel({ agencyId, enabled }: Props) {
  const [clauses, setClauses] = useState<Clause[]>([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [category, setCategory] = useState<string>('general')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!agencyId) return
    let cancelled = false
    void (async () => {
      const { data } = await supabase
        .from('ai_clause_library')
        .select('id, title, content, category, is_active')
        .eq('agency_id', agencyId)
        .order('updated_at', { ascending: false })
      if (!cancelled) setClauses((data as Clause[]) ?? [])
    })()
    return () => {
      cancelled = true
    }
  }, [agencyId])

  const reload = async () => {
    if (!agencyId) return
    const { data } = await supabase
      .from('ai_clause_library')
      .select('id, title, content, category, is_active')
      .eq('agency_id', agencyId)
      .order('updated_at', { ascending: false })
    setClauses((data as Clause[]) ?? [])
  }

  const handleAdd = async () => {
    setError(null)
    if (!agencyId || !title.trim() || !content.trim()) {
      setError('Titre et contenu requis.')
      return
    }
    setSaving(true)
    const { error: insertError } = await supabase.from('ai_clause_library').insert({
      agency_id: agencyId,
      title: title.trim(),
      content: content.trim(),
      category,
      is_active: true,
    })
    setSaving(false)
    if (insertError) {
      setError('Impossible d’ajouter la clause. Réessayez.')
      return
    }
    setTitle('')
    setContent('')
    await reload()
  }

  const setActive = async (id: string, isActive: boolean) => {
    await supabase
      .from('ai_clause_library')
      .update({ is_active: isActive, updated_at: new Date().toISOString() })
      .eq('id', id)
    await reload()
  }

  const [undoId, setUndoId] = useState<string | null>(null)
  const deactivate = async (id: string) => {
    await setActive(id, false)
    setUndoId(id)
    window.setTimeout(() => setUndoId((current) => (current === id ? null : current)), 6000)
  }

  if (!enabled) {
    return (
      <Card>
        <p className="text-base font-body text-[var(--ink)]">
          La bibliothèque de clauses sert à la rédaction de contrats par l’IA.
        </p>
        <p className="mt-1 text-sm font-body text-[var(--ink-muted)]">
          Activez « Rédaction de contrats » dans les{' '}
          <Link to="/dashboard/settings/ia" className="font-medium text-[var(--accent)] underline-offset-2 hover:underline">
            modules IA
          </Link>{' '}
          pour l’utiliser.
        </p>
      </Card>
    )
  }

  const active = clauses.filter((c) => c.is_active)

  return (
    <div className="space-y-4">
      <p className="max-w-prose text-sm font-body text-[var(--ink-muted)]">
        Rangez ici vos clauses déjà validées. Quand l’IA rédige un contrat, elle les reprend en
        priorité et les signale ; le reste du texte est à faire relire.
      </p>

      <Card>
        <h2 className="font-display text-lg font-semibold text-[var(--ink)]">Nouvelle clause</h2>
        <div className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <Field label="Titre">
              {({ invalid, ...control }) => (
                <Input
                  {...control}
                  invalid={invalid}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex. Confidentialité"
                />
              )}
            </Field>
            <Field label="Catégorie">
              {({ invalid, ...control }) => (
                <Select {...control} invalid={invalid} value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Texte de la clause" error={error}>
            {({ invalid, ...control }) => (
              <Textarea
                {...control}
                invalid={invalid}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={5}
              />
            )}
          </Field>
          <Button onClick={() => void handleAdd()} disabled={saving || !agencyId}>
            {saving ? 'Ajout…' : 'Ajouter la clause'}
          </Button>
        </div>
      </Card>

      {undoId ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] bg-[var(--ink)] px-4 py-2 text-sm font-body text-[var(--white)]">
          Clause désactivée.
          <button
            type="button"
            onClick={() => {
              const id = undoId
              setUndoId(null)
              void setActive(id, true)
            }}
            className="inline-flex min-h-9 items-center font-medium underline underline-offset-2"
          >
            Annuler
          </button>
        </div>
      ) : null}

      {active.length > 0 ? (
        <Card className="!p-0">
          <ul className="divide-y divide-[var(--border)]">
            {active.map((clause) => (
              <li key={clause.id} className="p-4 sm:px-7">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-body font-medium text-[var(--ink)]">{clause.title}</p>
                    <p className="mt-0.5 text-sm font-body text-[var(--ink-muted)]">
                      {CATEGORIES.find((c) => c.value === clause.category)?.label ?? clause.category}
                    </p>
                    <p className="mt-2 max-w-prose whitespace-pre-wrap text-sm font-body text-[var(--ink-soft)]">
                      {clause.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deactivate(clause.id)}
                    className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] px-3 text-sm font-body text-[var(--ink-muted)] transition hover:bg-[var(--surface-warm)] hover:text-[var(--ink)]"
                  >
                    Désactiver
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <p className="text-sm font-body text-[var(--ink-muted)]">Aucune clause pour l’instant.</p>
      )}
    </div>
  )
}
