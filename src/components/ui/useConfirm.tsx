import { useCallback, useRef, useState, type ReactNode } from 'react'
import { ConfirmDialog } from './ConfirmDialog'

export type ConfirmOptions = {
  title: string
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** « danger » : bouton rouge et focus sur Annuler (l'action fait perdre quelque chose). */
  tone?: 'primary' | 'danger'
}

type PendingConfirm = ConfirmOptions & { resolve: (answer: boolean) => void }

/**
 * Remplace window.confirm par la fenêtre Freli (Échap, focus gardé, libellés clairs).
 * `await confirm({...})` répond true ou false ; afficher `confirmDialog` dans le rendu.
 */
export function useConfirm() {
  const [pending, setPending] = useState<PendingConfirm | null>(null)
  const pendingRef = useRef<PendingConfirm | null>(null)

  const confirm = useCallback((options: ConfirmOptions) => {
    // Une demande encore ouverte est considérée comme refusée.
    pendingRef.current?.resolve(false)
    return new Promise<boolean>((resolve) => {
      const next = { ...options, resolve }
      pendingRef.current = next
      setPending(next)
    })
  }, [])

  const settle = useCallback((answer: boolean) => {
    const current = pendingRef.current
    pendingRef.current = null
    setPending(null)
    current?.resolve(answer)
  }, [])

  const onCancel = useCallback(() => settle(false), [settle])
  const onConfirm = useCallback(() => settle(true), [settle])

  const confirmDialog = pending ? (
    <ConfirmDialog
      title={pending.title}
      confirmLabel={pending.confirmLabel}
      cancelLabel={pending.cancelLabel}
      tone={pending.tone ?? 'primary'}
      initialFocus={pending.tone === 'danger' ? 'cancel' : 'confirm'}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      <p>{pending.message}</p>
    </ConfirmDialog>
  ) : null

  return { confirm, confirmDialog }
}
