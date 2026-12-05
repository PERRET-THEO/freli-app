import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { DashboardLayout } from '../components/DashboardLayout'
import { AdminSubscriptionPanel } from '../components/settings/AdminSubscriptionPanel'
import { Card } from '../components/ui'
import { supabase } from '../lib/supabase'

function adminEmails(): string[] {
  return (import.meta.env.VITE_INVITE_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e: string) => e.trim().toLowerCase())
    .filter(Boolean)
}

/** Outil interne : liens de paiement d'abonnement (réservé aux administrateurs Freli). */
export function AdminSubscriptions() {
  const [state, setState] = useState<'loading' | 'allowed' | 'denied'>('loading')
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      const email = data.user?.email?.trim().toLowerCase() ?? ''
      setState(email && adminEmails().includes(email) ? 'allowed' : 'denied')
    })
  }, [])

  if (state === 'denied') return <Navigate to="/dashboard/settings" replace />

  return (
    <DashboardLayout title="Admin · abonnements" subtitle="Liens de paiement envoyés aux prospects." maxWidth="5xl">
      {state === 'loading' ? (
        <p className="text-sm font-body text-[var(--ink-muted)]">Chargement…</p>
      ) : (
        <Card>
          <AdminSubscriptionPanel
            onFeedback={(_type, text) => {
              setToast(text)
              window.setTimeout(() => setToast(null), 2500)
            }}
          />
        </Card>
      )}
      {toast ? (
        <div
          role="status"
          className="fixed bottom-[calc(5.25rem+var(--safe-bottom))] left-1/2 z-50 -translate-x-1/2 rounded-[var(--radius-sm)] bg-[var(--ink)] px-4 py-2 text-sm font-body text-[var(--white)] shadow-lg md:bottom-8"
        >
          {toast}
        </div>
      ) : null}
    </DashboardLayout>
  )
}
