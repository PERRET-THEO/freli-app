import { useId } from 'react'
import { Button, Card, useEscapeKey } from '../ui'

type DeleteProjectModalProps = {
  /** Titre affiché du projet (projects.name, ou le nom du client à défaut). */
  projectName: string
  loading: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}

/**
 * Confirmation de suppression d'un projet (fiche projet et tableau de bord).
 * La base supprime les étapes et réponses du projet ; les devis et factures restent,
 * simplement détachés du projet (project_id remis à vide).
 */
export function DeleteProjectModal({
  projectName,
  loading,
  error,
  onCancel,
  onConfirm,
}: DeleteProjectModalProps) {
  const titleId = useId()
  useEscapeKey(onCancel, !loading)

  return (
    <div className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4">
      <Card className="modal-panel w-full max-w-md" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h2 id={titleId} className="font-display text-xl font-bold text-[var(--ink)]">
          Supprimer ce projet ?
        </h2>
        <p className="mt-3 text-sm font-body text-[var(--ink-muted)]">
          Le projet <strong className="text-[var(--ink)]">{projectName}</strong> sera définitivement supprimé, avec
          ses étapes et les réponses du client. Ses devis et factures sont conservés.
        </p>
        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-[var(--radius-sm)] border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-sm font-body text-[var(--danger)]"
          >
            {error}
          </p>
        ) : null}
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          {/* Focus sur Annuler : la suppression est définitive. */}
          <Button variant="secondary" onClick={onCancel} disabled={loading} autoFocus>
            Annuler
          </Button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="rounded-[var(--radius-sm)] bg-[var(--danger)] px-5 py-2.5 text-sm font-body font-medium text-white transition hover:bg-[var(--danger-hover)] disabled:opacity-50"
          >
            {loading ? 'Suppression…' : 'Supprimer'}
          </button>
        </div>
      </Card>
    </div>
  )
}
