import { useCallback, useEffect, useState } from 'react'
import { Button, Field, Input } from '../ui'
import { ConfirmDialog } from '../sales/ConfirmDialog'
import {
  inviteAgencyMember,
  listAgencyMembers,
  removeAgencyMember,
  type AgencyMemberRow,
} from '../../lib/agencyMembership'

type TeamMembersPanelProps = {
  agencyId: string
  currentUserId: string
  isOwner: boolean
}

export function TeamMembersPanel({ agencyId, currentUserId, isOwner }: TeamMembersPanelProps) {
  const [members, setMembers] = useState<AgencyMemberRow[]>([])
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [inviting, setInviting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingRemoval, setPendingRemoval] = useState<AgencyMemberRow | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setMembers(await listAgencyMembers(agencyId))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible de charger l’équipe.')
    } finally {
      setLoading(false)
    }
  }, [agencyId])

  useEffect(() => {
    void reload()
  }, [reload])

  const handleInvite = async () => {
    if (!isOwner) return
    setInviting(true)
    setFeedback(null)
    setError(null)
    try {
      await inviteAgencyMember(email)
      setEmail('')
      setFeedback('Invitation envoyée.')
      await reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Invitation impossible.')
    } finally {
      setInviting(false)
    }
  }

  const handleRemove = async (member: AgencyMemberRow) => {
    if (!isOwner || member.role === 'owner' || member.user_id === currentUserId) return
    setError(null)
    try {
      await removeAgencyMember(member.id)
      setFeedback('Membre retiré.')
      await reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Suppression impossible.')
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-sm font-body text-[var(--ink-muted)]">
        Vos collaborateurs partagent le tableau de bord, les clients et les projets. Stripe et
        Google Drive restent rattachés au compte du propriétaire.
      </p>

      {loading ? (
        <p className="text-sm font-body text-[var(--ink-muted)]">Chargement…</p>
      ) : (
        <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex min-h-14 items-center justify-between gap-3 py-2 text-sm font-body"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-[var(--ink)]">
                  {member.user_id === currentUserId
                    ? `Vous${member.email ? ` · ${member.email}` : ''}`
                    : member.email ?? 'Collaborateur'}
                </p>
                <p className="text-sm text-[var(--ink-muted)]">
                  {member.role === 'owner' ? 'Propriétaire' : 'Membre'}
                </p>
              </div>
              {isOwner && member.role !== 'owner' ? (
                <button
                  type="button"
                  onClick={() => setPendingRemoval(member)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-[var(--radius-sm)] px-3 text-sm font-medium text-[var(--danger)] transition hover:bg-[color:color-mix(in_srgb,var(--danger)_8%,transparent)]"
                >
                  Retirer
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {isOwner ? (
        <Field label="Inviter un collaborateur" hint="L’invitation part tout de suite par email.">
          {({ invalid, ...control }) => (
            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                {...control}
                invalid={invalid}
                className="flex-1"
                type="email"
                autoComplete="off"
                placeholder="collaborateur@agence.fr"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
              <Button onClick={() => void handleInvite()} disabled={inviting || !email.trim()}>
                {inviting ? 'Invitation…' : 'Inviter'}
              </Button>
            </div>
          )}
        </Field>
      ) : (
        <p className="text-sm font-body text-[var(--ink-muted)]">
          Seul le propriétaire peut inviter ou retirer des membres.
        </p>
      )}

      {feedback ? <p className="text-sm font-body text-[var(--mint-ink)]">{feedback}</p> : null}
      {error ? <p className="text-sm font-body text-[var(--danger)]">{error}</p> : null}

      {pendingRemoval ? (
        <ConfirmDialog
          title="Retirer ce membre ?"
          confirmLabel="Retirer"
          cancelLabel="Annuler"
          initialFocus="cancel"
          tone="danger"
          onConfirm={() => {
            const member = pendingRemoval
            setPendingRemoval(null)
            void handleRemove(member)
          }}
          onCancel={() => setPendingRemoval(null)}
        >
          <p>
            {pendingRemoval.email ?? 'Ce collaborateur'} n’aura plus accès à votre espace Freli. Vous
            pourrez l’inviter à nouveau plus tard.
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  )
}
