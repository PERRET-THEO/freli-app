import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ExternalLink, Link2, MoreHorizontal, UserRound } from 'lucide-react'
import { DashboardLayout } from '../components/DashboardLayout'
import { ProjectDetailSkeleton } from '../components/dashboard/ProjectDetailSkeleton'
import { ExtractionReviewPanel } from '../components/extraction/ExtractionReviewPanel'
import { ChecklistReviewPanel } from '../components/review/ChecklistReviewPanel'
import { SmartRemindersPanel } from '../components/reminders/SmartRemindersPanel'
import { ContractGeneratorPanel } from '../components/contracts/ContractGeneratorPanel'
import { ClientActivityTimeline } from '../components/client/ClientActivityTimeline'
import { Badge, Button, Card, Input, useConfirm } from '../components/ui'
import {
  mergeClientActivityEvents,
  type ClientActivityEvent,
} from '../lib/clientActivity'
import { ResendInviteModal } from '../components/projects/ResendInviteModal'
import { AsideCard } from '../components/projects/AsideCard'
import { ClientInfoModal } from '../components/projects/ClientInfoModal'
import { ProjectNextActionBanner } from '../components/projects/ProjectNextActionBanner'
import { ProjectActionsMenu } from '../components/dashboard/ProjectActionsMenu'
import {
  projectNextAction,
  type NextAction,
  type NextActionButton,
  type NextActionKind,
} from '../lib/projectNextAction'
import {
  InviteRateLimitError,
  sendProjectInviteEmail,
  sendProjectReminderEmail,
} from '../lib/resend'
import {
  canResendInvite,
  formatRetryAfterMessage,
  inviteBannerLabel,
  shouldHighlightResendInvite,
  shouldShowResendInvite,
} from '../lib/projectInvite'
import { requestSmartReminder } from '../lib/smartReminders'
import { sendPaymentLink } from '../lib/stripePayment'
import { syncProjectDriveFolder } from '../lib/googleDriveConnect'
import { openStripeExpressDashboard } from '../lib/stripeConnectDashboard'
import {
  canEditProjectPrice,
  formatEuro,
  getPaymentUnlockInfo,
  parsePriceInput,
  PAYMENT_LIFECYCLE_LABELS,
  resolvePaymentState,
  type PaymentLifecycleState,
} from '../lib/payments'
import { updateProjectPrice } from '../lib/projectPrice'
import { formatRelative } from '../lib/formatRelative'
import { fetchAgencyAiFlags } from '../lib/agencyQueries'
import { getVisibleItems } from '../lib/checklistConditions'
import type { ChecklistItemConfig } from '../lib/checklistFields'
import {
  isAwaitingReview,
  isOnboardingSettled,
  isRejected,
  type ReviewStatus,
} from '../lib/checklistReview'
import { getClientPendingActions } from '../lib/clientPendingActions'
import { findProjectBottleneck, isBottleneckStale } from '../lib/projectBottleneck'
import {
  countConsecutiveAutoReminders,
  isReminderCapReached,
  lastClientActivityAnchor,
} from '../lib/reminderCap'
import { pushRecentProject, removeRecentProject } from '../lib/recentProjects'
import { fetchProjectSignatureProofs, type SignatureProof } from '../lib/signatureProof'
import { fetchProjectSmartReminders, type SmartReminderRecord } from '../lib/smartReminders'
import { fetchProjectExtractions, type ExtractionRecord } from '../lib/documentExtraction'
import {
  fetchProjectGeneratedDocuments,
  type GeneratedDocumentRecord,
} from '../lib/generatedDocuments'
import {
  buildContractProjectContext,
  type ContractProjectContext,
} from '../lib/contractProjectContext'
import { useAgencySession } from '../contexts/AgencyContext'
import { ProjectSalesDocumentsSection } from '../components/sales/ProjectSalesDocumentsSection'
import { deleteProject } from '../lib/deleteProject'
import { DeleteProjectModal } from '../components/projects/DeleteProjectModal'
import { supabase } from '../lib/supabase'

const ICON_BUTTON =
  'flex h-11 w-11 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--white)] text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:h-10 sm:w-10'

type ClientJoin = {
  phone: string | null
  address_street: string | null
  address_postal_code: string | null
  address_city: string | null
  address_country: string | null
  company_name: string | null
  first_name?: string | null
  last_name?: string | null
  siret?: string | null
}

type ProjectRecord = {
  id: string
  name: string | null
  client_name: string
  client_email: string
  client_id: string | null
  status: 'pending' | 'in_progress' | 'completed'
  token: string
  created_at: string
  last_reminder_sent_at: string | null
  last_portal_visit_at: string | null
  reminder_cap_reset_at: string | null
  price: number | null
  payment_status: string | null
  stripe_checkout_url: string | null
  last_payment_email_sent_at: string | null
  payment_unlock_mode: string | null
  payment_unlocked_at: string | null
  google_drive_folder_url: string | null
  google_drive_files_synced_at: string | null
  google_drive_sync_status: 'synced' | 'partial' | 'failed' | null
  invite_status: 'pending' | 'sent' | 'failed' | null
  invite_sent_at: string | null
  invite_error: string | null
  invite_last_attempt_at: string | null
  derivedStatus?:
    | 'action_required'
    | 'waiting_client'
    | 'stalled'
    | 'completed'
    | 'draft'
  agency_id: string
  agencies?:
    | {
        name: string | null
        ai_reminder_max_per_project?: number | null
        legal_form?: string | null
        address_street?: string | null
        address_postal_code?: string | null
        address_city?: string | null
        siret?: string | null
        contact_email?: string | null
        contact_phone?: string | null
      }
    | {
        name: string | null
        ai_reminder_max_per_project?: number | null
        legal_form?: string | null
        address_street?: string | null
        address_postal_code?: string | null
        address_city?: string | null
        siret?: string | null
        contact_email?: string | null
        contact_phone?: string | null
      }[]
    | null
  clients?: ClientJoin | ClientJoin[] | null
}

type ChecklistItemRecord = {
  id: string
  label: string
  type: string
  completed: boolean
  required: boolean | null
  value: string | null
  order_index: number
  review_status: ReviewStatus | null
  review_note: string | null
  reviewed_at: string | null
  submitted_at: string | null
  config: ChecklistItemConfig | null
}

type ReminderLog = {
  id: string
  source: 'auto' | 'manual'
  sent_at: string
  status?: 'sending' | 'sent' | 'failed' | null
}

export function ProjectDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { email: sessionEmail, agency: sessionAgency } = useAgencySession()
  const priceInputRef = useRef<HTMLInputElement>(null)
  const paymentFeedbackTimer = useRef<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [project, setProject] = useState<ProjectRecord | null>(null)
  const [items, setItems] = useState<ChecklistItemRecord[]>([])
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([])
  const [projectActivity, setProjectActivity] = useState<ClientActivityEvent[]>([])
  const [signatureProofs, setSignatureProofs] = useState<Record<string, SignatureProof>>({})
  const [panelReminders, setPanelReminders] = useState<SmartReminderRecord[] | undefined>()
  const [panelExtractions, setPanelExtractions] = useState<ExtractionRecord[] | undefined>()
  const [panelDocuments, setPanelDocuments] = useState<GeneratedDocumentRecord[] | undefined>()
  const [panelContractCtx, setPanelContractCtx] = useState<ContractProjectContext | null>(null)
  const [sendingReminder, setSendingReminder] = useState(false)
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null)
  const [sendingPayment, setSendingPayment] = useState(false)
  const [paymentFeedback, setPaymentFeedback] = useState<string | null>(null)
  const [paymentError, setPaymentError] = useState<string | null>(null)
  const [priceFieldError, setPriceFieldError] = useState<string | null>(null)
  const [openingStripe, setOpeningStripe] = useState(false)
  const [syncingDrive, setSyncingDrive] = useState(false)
  const [driveFeedback, setDriveFeedback] = useState<string | null>(null)
  const [driveError, setDriveError] = useState<string | null>(null)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [aiContractsEnabled, setAiContractsEnabled] = useState(false)
  const [aiRemindersEnabled, setAiRemindersEnabled] = useState(false)
  const [reminderMaxPerProject, setReminderMaxPerProject] = useState(3)
  const [resettingCap, setResettingCap] = useState(false)
  const [smartRemindersKey, setSmartRemindersKey] = useState(0)
  const [resendingInvite, setResendingInvite] = useState(false)
  const [showResendInviteModal, setShowResendInviteModal] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [inviteRetryAfterMs, setInviteRetryAfterMs] = useState<number | null>(null)
  const [inviteResendCount24h, setInviteResendCount24h] = useState(0)
  const [hasManualResend, setHasManualResend] = useState(false)
  const [resendModalError, setResendModalError] = useState<string | null>(null)
  const [editingPrice, setEditingPrice] = useState(false)
  const [priceDraft, setPriceDraft] = useState('')
  const [resendPaymentEmail, setResendPaymentEmail] = useState(true)
  const [savingPrice, setSavingPrice] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [showClientModal, setShowClientModal] = useState(false)
  const clientButtonRef = useRef<HTMLButtonElement>(null)
  const [showAllReminderLogs, setShowAllReminderLogs] = useState(false)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const toastTimer = useRef<number | null>(null)

  const showPaymentFeedback = useCallback((message: string) => {
    if (paymentFeedbackTimer.current) {
      window.clearTimeout(paymentFeedbackTimer.current)
    }
    setPaymentFeedback(message)
    paymentFeedbackTimer.current = window.setTimeout(() => {
      setPaymentFeedback(null)
      paymentFeedbackTimer.current = null
    }, 6000)
  }, [])

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast(message)
    toastTimer.current = window.setTimeout(() => {
      setToast(null)
      toastTimer.current = null
    }, 3000)
  }, [])

  const loadProject = useCallback(async () => {
    if (!id) {
      setError('Projet introuvable.')
      setLoading(false)
      return
    }

    // Une seule vague parallèle : l'id est dans l'URL (pas besoin d'attendre le SELECT projet).
    // Acteur timeline = email session (pas getUser() réseau).
    const [
      { data: projectData, error: projectError },
      { data: checklistData, error: checklistError },
      { data: logsData },
      { data: activityRows },
      { data: derivedRows },
      signatureProofsResult,
      remindersResult,
      extractionsResult,
      documentsResult,
    ] = await Promise.all([
      supabase
        .from('projects')
        .select(
          'id, agency_id, client_id, name, client_name, client_email, status, token, created_at, last_reminder_sent_at, last_portal_visit_at, reminder_cap_reset_at, price, payment_status, stripe_checkout_url, last_payment_email_sent_at, payment_unlock_mode, payment_unlocked_at, google_drive_folder_url, google_drive_files_synced_at, google_drive_sync_status, invite_status, invite_sent_at, invite_error, invite_last_attempt_at, agencies(name, ai_reminder_max_per_project, ai_contracts_enabled, ai_reminders_enabled, legal_form, address_street, address_postal_code, address_city, siret, contact_email, contact_phone), clients(phone, address_street, address_postal_code, address_city, address_country, company_name, first_name, last_name, siret)',
        )
        .eq('id', id)
        .maybeSingle(),
      supabase
        .from('checklist_items')
        .select(
          'id, label, type, completed, required, value, order_index, review_status, review_note, reviewed_at, submitted_at, config',
        )
        .eq('project_id', id)
        .order('order_index', { ascending: true }),
      supabase
        .from('project_reminder_logs')
        .select('id, source, sent_at, status')
        .eq('project_id', id)
        .order('sent_at', { ascending: false })
        .limit(20),
      supabase
        .from('client_activity_events')
        .select('id, event_type, title, occurred_at, project_id, metadata')
        .eq('project_id', id)
        .in('event_type', [
          'secret.reveal',
          'secret.copy',
          'secret.cleared',
          'payment.amount_changed',
          'reminder_cap_reset',
          'invite.resent',
        ])
        .order('occurred_at', { ascending: false })
        .limit(50),
      supabase.rpc('project_derived_statuses', { p_project_ids: [id] }),
      fetchProjectSignatureProofs(id),
      fetchProjectSmartReminders(id).catch(() => [] as SmartReminderRecord[]),
      fetchProjectExtractions(id, sessionAgency?.id).catch(() => [] as ExtractionRecord[]),
      fetchProjectGeneratedDocuments(id).catch(() => [] as GeneratedDocumentRecord[]),
    ])

    if (projectError || !projectData) {
      // Projet supprimé (ici ou sur un autre appareil) : il ne doit plus apparaître dans « Récents ».
      if (!projectError) removeRecentProject(id)
      setError('Projet introuvable.')
      setLoading(false)
      return
    }

    if (checklistError) {
      setError('Impossible de charger la checklist.')
      setLoading(false)
      return
    }

    const agencySettingsRel = projectData.agencies as
      | {
          ai_reminder_max_per_project?: number | null
          ai_contracts_enabled?: boolean | null
          ai_reminders_enabled?: boolean | null
          name?: string | null
        }
      | {
          ai_reminder_max_per_project?: number | null
          ai_contracts_enabled?: boolean | null
          ai_reminders_enabled?: boolean | null
          name?: string | null
        }[]
      | null
    const agencySettings = Array.isArray(agencySettingsRel)
      ? agencySettingsRel[0]
      : agencySettingsRel

    // Flags IA depuis le join (évite fetchAgencyAiFlags séparé) ; fallback si colonnes absentes.
    if (
      typeof agencySettings?.ai_contracts_enabled === 'boolean' ||
      typeof agencySettings?.ai_reminders_enabled === 'boolean'
    ) {
      setAiContractsEnabled(agencySettings?.ai_contracts_enabled === true)
      setAiRemindersEnabled(agencySettings?.ai_reminders_enabled === true)
    } else {
      const aiFlags = await fetchAgencyAiFlags(projectData.agency_id)
      setAiContractsEnabled(aiFlags.ai_contracts_enabled === true)
      setAiRemindersEnabled(aiFlags.ai_reminders_enabled === true)
    }
    setReminderMaxPerProject(
      typeof agencySettings?.ai_reminder_max_per_project === 'number'
        ? agencySettings.ai_reminder_max_per_project
        : 3,
    )

    const derivedStatus = (
      (derivedRows as { derived_status?: string }[] | null)?.[0]?.derived_status ??
      (projectData.status === 'completed' ? 'completed' : 'waiting_client')
    ) as NonNullable<ProjectRecord['derivedStatus']>

    const record = { ...(projectData as ProjectRecord), derivedStatus }
    const agenciesRel = record.agencies
    const agencyRow = Array.isArray(agenciesRel) ? agenciesRel[0] : agenciesRel
    const actorLabel = sessionEmail?.trim() || agencyRow?.name?.trim() || null

    setPanelReminders(remindersResult)
    setPanelExtractions(extractionsResult)
    setPanelDocuments(documentsResult)
    setPanelContractCtx(
      buildContractProjectContext({
        projectId: record.id,
        clientName: record.client_name,
        clientEmail: record.client_email,
        price: record.price,
        agencies: record.agencies,
        clients: record.clients,
      }),
    )
    setProject(record)
    pushRecentProject(record.id, record.name?.trim() || record.client_name)
    setItems((checklistData ?? []) as ChecklistItemRecord[])
    setReminderLogs((logsData ?? []) as ReminderLog[])
    {
      const dayAgo = Date.now() - 24 * 60 * 60_000
      const resentRows = (activityRows ?? []).filter((row) => row.event_type === 'invite.resent')
      setHasManualResend(resentRows.length > 0)
      setInviteResendCount24h(
        resentRows.filter((row) => new Date(row.occurred_at).getTime() > dayAgo).length,
      )
    }
    setProjectActivity(
      mergeClientActivityEvents({
        projects: [
          {
            id: record.id,
            client_name: record.name?.trim() || record.client_name,
            created_at: record.created_at,
          },
        ],
        // Les relances ont leur propre historique dans la carte « Relances ».
        reminders: [],
        checklist: [],
        extractions: [],
        storedEvents: (activityRows ?? []).map((row) => ({
          ...row,
          project_id: row.project_id ?? record.id,
        })),
        defaultActorLabel: actorLabel,
      }).map((event) => ({ ...event, projectName: null })),
    )
    setSignatureProofs(signatureProofsResult)
    setLoading(false)
  }, [id, sessionEmail, sessionAgency?.id])

  useEffect(() => {
    loadProject()
  }, [loadProject])

  // Une étape masquée par une condition n'est pas attendue du client : elle ne
  // compte ni dans l'avancement, ni dans les relances.
  const visibleItems = useMemo(() => getVisibleItems(items), [items])
  const completedCount = visibleItems.filter((item) => item.completed).length
  const totalCount = visibleItems.length

  const createdAtLabel = useMemo(() => {
    if (!project?.created_at) return ''
    return new Date(project.created_at).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }, [project?.created_at])

  const awaitingItems = visibleItems.filter(isAwaitingReview)
  const allSettled = isOnboardingSettled(visibleItems)
  const reminderDisabled = sendingReminder || allSettled

  const bottleneck = useMemo(() => {
    if (!project || project.status === 'completed') return null
    return findProjectBottleneck(items, project.created_at)
  }, [items, project])

  const clientPendingActions = useMemo(() => getClientPendingActions(items), [items])
  const clientActionLabels = useMemo(
    () => clientPendingActions.map((item) => item.label),
    [clientPendingActions],
  )
  const firstClientAction = clientPendingActions[0] ?? null

  const consecutiveAutoReminders = useMemo(() => {
    if (!project) return 0
    const maxSubmittedAt = items.reduce<string | null>((latest, item) => {
      if (!item.submitted_at) return latest
      if (!latest) return item.submitted_at
      return new Date(item.submitted_at) > new Date(latest) ? item.submitted_at : latest
    }, null)
    const anchor = lastClientActivityAnchor({
      maxSubmittedAt,
      lastPortalVisitAt: project.last_portal_visit_at,
      reminderCapResetAt: project.reminder_cap_reset_at,
    })
    return countConsecutiveAutoReminders(reminderLogs, anchor)
  }, [items, project, reminderLogs])

  const unreachableClient =
    project != null &&
    project.status !== 'completed' &&
    isReminderCapReached(consecutiveAutoReminders, reminderMaxPerProject)

  const handleResetReminderCap = async () => {
    if (!project) return
    setResettingCap(true)
    setReminderFeedback(null)
    try {
      const { data, error: rpcError } = await supabase.rpc('reset_reminder_cap', {
        p_project_id: project.id,
      })
      if (rpcError) throw new Error(rpcError.message)
      const row = (Array.isArray(data) ? data[0] : data) as
        | { ok?: boolean; error_code?: string | null }
        | null
      if (!row || row.ok !== true) {
        throw new Error(row?.error_code ?? 'reset_failed')
      }
      setReminderFeedback('Compteur de relances réarmé — les auto-relances peuvent reprendre.')
      await loadProject()
    } catch (reason: unknown) {
      setReminderFeedback(
        reason instanceof Error ? reason.message : 'Impossible de réarmer le compteur.',
      )
    } finally {
      setResettingCap(false)
    }
  }

  const handleSendReminder = async () => {
    if (!project) return
    if (aiRemindersEnabled && clientActionLabels.length === 0) {
      setError('Rien à demander au client : des éléments attendent votre validation.')
      return
    }
    setSendingReminder(true)
    setReminderFeedback(null)
    setError(null)
    try {
      if (aiRemindersEnabled) {
        setReminderFeedback('Génération du brouillon…')
        const result = await requestSmartReminder(project.id)
        setSmartRemindersKey((key) => key + 1)
        if (result.status === 'sent') {
          setReminderFeedback('Relance intelligente envoyée au client.')
        } else if (result.existing) {
          setReminderFeedback(
            'Un brouillon de relance IA est déjà prêt ci-dessous — validez-le pour l’envoyer.',
          )
        } else if (!result.reminderId) {
          throw new Error("Le brouillon n'a pas pu être généré — réessayez.")
        } else {
          setReminderFeedback(
            'Brouillon de relance IA généré — validez-le dans la section Relances intelligentes.',
          )
        }
      } else {
        await sendProjectReminderEmail({ projectId: project.id })
        setReminderFeedback('Relance envoyée au client.')
      }
      await loadProject()
    } catch (reason: unknown) {
      const exactError =
        reason instanceof Error
          ? reason.message
          : "Le brouillon n'a pas pu être généré — réessayez."
      setError(exactError)
      setReminderFeedback(null)
    } finally {
      setSendingReminder(false)
    }
  }

  const paymentUnlockInfo = useMemo(
    () =>
      getPaymentUnlockInfo({
        unlockMode: project?.payment_unlock_mode,
        paymentUnlockedAt: project?.payment_unlocked_at,
        items,
      }),
    [project?.payment_unlock_mode, project?.payment_unlocked_at, items],
  )

  const paymentLifecycle = useMemo(
    (): PaymentLifecycleState | null =>
      resolvePaymentState({
        price: project?.price,
        paymentStatus: project?.payment_status,
        unlockMode: project?.payment_unlock_mode,
        paymentUnlockedAt: project?.payment_unlocked_at,
        lastPaymentEmailSentAt: project?.last_payment_email_sent_at,
        stripeCheckoutUrl: project?.stripe_checkout_url,
        unlockInfo: paymentUnlockInfo,
      }),
    [project, paymentUnlockInfo],
  )

  const canRequestPayment =
    Boolean(paymentUnlockInfo.unlocked) &&
    (paymentLifecycle === 'available' ||
      paymentLifecycle === 'link_created' ||
      paymentLifecycle === 'link_sent' ||
      paymentLifecycle === 'failed')

  const priceEditable = canEditProjectPrice(paymentLifecycle)
  const needsCheckoutInvalidate =
    paymentLifecycle === 'link_created' || paymentLifecycle === 'link_sent'

  const startEditPrice = () => {
    if (!project || !priceEditable) return
    setPriceDraft(project.price != null ? String(project.price) : '')
    setResendPaymentEmail(Boolean(project.last_payment_email_sent_at))
    setEditingPrice(true)
    setPaymentError(null)
    setPriceFieldError(null)
    setPaymentFeedback(null)
  }

  const { confirm, confirmDialog } = useConfirm()
  const handleSavePrice = async () => {
    if (!project) return
    const next = parsePriceInput(priceDraft)
    if (next == null) {
      const message = 'Montant invalide (doit être > 0, max 2 décimales).'
      setPriceFieldError(message)
      window.setTimeout(() => priceInputRef.current?.focus(), 0)
      return
    }
    if (
      needsCheckoutInvalidate &&
      !(await confirm({
        title: 'Changer le montant ?',
        message: 'Le lien de paiement actuel sera désactivé et un nouveau lien sera créé au nouveau montant.',
        confirmLabel: 'Changer le montant',
      }))
    ) {
      return
    }

    setSavingPrice(true)
    setPaymentError(null)
    setPriceFieldError(null)
    setPaymentFeedback(null)
    try {
      const result = await updateProjectPrice(project.id, next)
      // Update local state immediately so the payment block reflects the DB
      // before / even if the subsequent refetch is slow.
      setProject((cur) =>
        cur
          ? {
              ...cur,
              price: result.price,
              stripe_checkout_url: null,
              last_payment_email_sent_at: null,
            }
          : cur,
      )
      setEditingPrice(false)

      if (result.changed && resendPaymentEmail && result.hadPaymentEmail) {
        const sent = await sendPaymentLink(project.id, true)
        showPaymentFeedback(
          sent.emailSent
            ? `Montant mis à jour (${formatEuro(result.oldPrice)} → ${formatEuro(result.price)}). Nouveau lien envoyé au client.`
            : `Montant mis à jour. Lien généré (email non envoyé).`,
        )
      } else if (result.changed) {
        showPaymentFeedback(
          `Montant mis à jour : ${formatEuro(result.oldPrice)} → ${formatEuro(result.price)}.`,
        )
      }
      await loadProject()
    } catch (reason: unknown) {
      const message =
        reason instanceof Error ? reason.message : 'Impossible de modifier le montant.'
      if (message.includes('Montant invalide')) {
        setEditingPrice(true)
        setPriceFieldError(message)
        window.setTimeout(() => priceInputRef.current?.focus(), 0)
      } else {
        setPaymentError(message)
      }
    } finally {
      setSavingPrice(false)
    }
  }

  useEffect(() => {
    return () => {
      if (paymentFeedbackTimer.current) {
        window.clearTimeout(paymentFeedbackTimer.current)
      }
      if (toastTimer.current) {
        window.clearTimeout(toastTimer.current)
      }
    }
  }, [])

  const handleSendPaymentLink = async () => {
    if (!project) return
    setSendingPayment(true)
    setPaymentFeedback(null)
    setPaymentError(null)
    try {
      const result = await sendPaymentLink(project.id)
      setPaymentFeedback(
        result.emailSent
          ? 'Lien de paiement envoyé au client par email.'
          : 'Lien de paiement généré (email non envoyé).',
      )
      await loadProject()
    } catch (reason: unknown) {
      setPaymentError(
        reason instanceof Error ? reason.message : 'Impossible de générer le lien de paiement.',
      )
    } finally {
      setSendingPayment(false)
    }
  }

  const handleCopyPaymentLink = async () => {
    if (!project?.stripe_checkout_url) return
    await navigator.clipboard.writeText(project.stripe_checkout_url)
    setPaymentFeedback('Lien de paiement copié.')
  }

  const handleOpenStripeDashboard = async () => {
    setOpeningStripe(true)
    setPaymentError(null)
    try {
      await openStripeExpressDashboard()
    } catch (reason: unknown) {
      setPaymentError(
        reason instanceof Error ? reason.message : 'Impossible d\'ouvrir l\'espace Stripe',
      )
    } finally {
      setOpeningStripe(false)
    }
  }

  const handleCreateDriveFolder = async () => {
    if (!project) return
    setSyncingDrive(true)
    setDriveFeedback(null)
    setDriveError(null)
    try {
      const result = await syncProjectDriveFolder(project.id)
      const synced = result.filesUploaded + result.filesSkipped
      setDriveFeedback(
        result.status === 'partial'
          ? `Synchronisation partielle : ${result.filesUploaded} fichier(s) envoyé(s).`
          : `Dossier Google Drive à jour : ${synced} fichier(s) synchronisé(s).`,
      )
      await loadProject()
    } catch (reason: unknown) {
      setDriveError(
        reason instanceof Error ? reason.message : 'Impossible de synchroniser vers Drive',
      )
    } finally {
      setSyncingDrive(false)
    }
  }

  const handleDelete = async () => {
    if (!id) return
    setDeleteLoading(true)
    setDeleteError(null)
    const result = await deleteProject(supabase, id)
    if (!result.ok) {
      setDeleteLoading(false)
      setDeleteError(result.message)
      return
    }
    removeRecentProject(id)
    navigate('/dashboard', { replace: true })
  }

  const closeDeleteModal = () => {
    setShowDeleteModal(false)
    setDeleteError(null)
  }

  const inviteGate = useMemo(() => {
    if (!project) return { ok: false as const, reason: 'completed' as const }
    return canResendInvite({
      inviteStatus: project.invite_status,
      inviteLastAttemptAt: project.invite_last_attempt_at,
      inviteSentAt: project.invite_sent_at,
      projectStatus: project.status,
      resendCount24h: inviteResendCount24h,
      retryAfterMs: inviteRetryAfterMs,
    })
  }, [project, inviteResendCount24h, inviteRetryAfterMs])

  const handleConfirmResendInvite = async (email: string) => {
    if (!project?.id || resendingInvite) return
    if (!inviteGate.ok) {
      const msg =
        inviteGate.reason === 'sending'
          ? "Invitation en cours d'envoi…"
          : formatRetryAfterMessage(inviteGate.retryAfterMs ?? 60_000)
      setResendModalError(msg)
      return
    }
    setResendingInvite(true)
    setResendModalError(null)
    try {
      const result = await sendProjectInviteEmail({
        projectId: project.id,
        resend: true,
        clientEmail: email,
      })
      setShowResendInviteModal(false)
      setResendModalError(null)
      setInviteRetryAfterMs(null)
      setHasManualResend(true)
      showToast(`Invitation renvoyée à ${result.recipient ?? email}`)
      await loadProject()
    } catch (err) {
      // Garder la modale ouverte pour corriger l'email / attendre le cooldown.
      if (err instanceof InviteRateLimitError) {
        setInviteRetryAfterMs(err.retryAfterMs)
        setResendModalError(err.message)
      } else {
        setResendModalError(err instanceof Error ? err.message : 'Renvoi impossible.')
      }
    } finally {
      setResendingInvite(false)
    }
  }

  const layoutTitle = project?.name?.trim() || project?.client_name || 'Projet'
  const clientJoin = useMemo(() => {
    if (!project?.clients) return null
    return Array.isArray(project.clients) ? project.clients[0] ?? null : project.clients
  }, [project?.clients])
  const clientDisplayName = clientJoin
    ? [clientJoin.first_name, clientJoin.last_name].filter(Boolean).join(' ').trim() ||
      clientJoin.company_name ||
      project?.client_name ||
      'Client'
    : project?.client_name || 'Client'
  const signedChecklistPath =
    items.find(
      (item) =>
        item.type === 'signature' &&
        item.completed &&
        typeof item.value === 'string' &&
        item.value.trim().length > 0,
    )?.value ?? null

  const nextAction: NextAction | null = project
    ? projectNextAction({
        status: project.status,
        derivedStatus: project.derivedStatus,
        clientName: clientDisplayName,
        clientEmail: project.client_email,
        clientPhone: clientJoin?.phone ?? null,
        inviteStatus: project.invite_status,
        paymentFailed: paymentLifecycle === 'failed',
        awaiting: {
          count: awaitingItems.length,
          firstLabel: awaitingItems[0]?.label ?? null,
          firstItemId: awaitingItems[0]?.id ?? null,
          since: awaitingItems[0]?.submitted_at ?? null,
        },
        pendingExtractions: (panelExtractions ?? []).filter((row) => row.status === 'pending_review')
          .length,
        draftReminders: aiRemindersEnabled
          ? (panelReminders ?? []).filter((row) => row.status === 'draft').length
          : 0,
        unreachable: unreachableClient,
        consecutiveAutoReminders,
        totalCount,
        allSettled,
        clientNext: firstClientAction
          ? {
              label: firstClientAction.label,
              since:
                bottleneck?.owner === 'client' && bottleneck.label === firstClientAction.label
                  ? bottleneck.since
                  : null,
              late:
                bottleneck?.owner === 'client' &&
                bottleneck.label === firstClientAction.label &&
                isBottleneckStale(bottleneck),
              rejected: isRejected(firstClientAction),
            }
          : null,
      })
    : null
  // Avec les relances IA, « Relancer » prépare un brouillon à relire.
  const nextActionShown: NextAction | null =
    nextAction && aiRemindersEnabled && nextAction.action?.kind === 'send_reminder'
      ? { ...nextAction, action: { ...nextAction.action, label: 'Préparer une relance' } }
      : nextAction
  const nextBusyKind: NextActionKind | null = sendingReminder
    ? 'send_reminder'
    : resettingCap
      ? 'reset_cap'
      : resendingInvite
        ? 'resend_invite'
        : null

  const revealSection = (targetId: string) => {
    const target = document.getElementById(targetId)
    if (!target) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    if (target.hasAttribute('tabindex')) target.focus({ preventScroll: true })
  }

  const handleNextAction = (button: NextActionButton) => {
    switch (button.kind) {
      case 'resend_invite':
        setResendModalError(null)
        setShowResendInviteModal(true)
        return
      case 'reset_cap':
        void handleResetReminderCap()
        return
      case 'send_reminder':
        void handleSendReminder()
        return
      default:
        if (button.targetId) revealSection(button.targetId)
    }
  }

  const closeClientModal = useCallback(() => {
    setShowClientModal(false)
    clientButtonRef.current?.focus()
  }, [])

  const handleCopyClientLink = async (token: string) => {
    setMenuOpen(false)
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${token}`)
      showToast('Lien client copié.')
    } catch {
      showToast('Impossible de copier le lien.')
    }
  }

  if (loading) {
    return (
      <DashboardLayout maxWidth="7xl" loading skeleton={<ProjectDetailSkeleton />}>
        {null}
      </DashboardLayout>
    )
  }

  if (error && !project) {
    return (
      <DashboardLayout title="Projet" maxWidth="7xl">
        <p className="text-sm font-body text-[var(--danger)]">{error}</p>
      </DashboardLayout>
    )
  }

  const showTitleCrumb =
    layoutTitle.trim().toLocaleLowerCase('fr') !== clientDisplayName.trim().toLocaleLowerCase('fr')
  const visibleReminderLogs = showAllReminderLogs ? reminderLogs : reminderLogs.slice(0, 3)
  const inviteHighlighted = project
    ? shouldHighlightResendInvite({
        inviteStatus: project.invite_status,
        lastPortalVisitAt: project.last_portal_visit_at,
      })
    : false

  return (
    <>
      {confirmDialog}
      <DashboardLayout maxWidth="7xl">
        <nav className="mb-2 text-sm font-body text-[var(--ink-muted)]" aria-label="Fil d'Ariane">
          <Link to="/dashboard" className="text-[var(--accent)] underline-offset-2 hover:underline">
            Vue d&apos;ensemble
          </Link>
          <span className="mx-1.5" aria-hidden>
            /
          </span>
          {project?.client_id ? (
            <Link
              to={`/dashboard/client/${project.client_id}`}
              className="text-[var(--accent)] underline-offset-2 hover:underline"
            >
              {clientDisplayName}
            </Link>
          ) : (
            <span>{clientDisplayName}</span>
          )}
          {showTitleCrumb ? (
            <>
              <span className="mx-1.5" aria-hidden>
                /
              </span>
              <span className="text-[var(--ink)]" aria-current="page">
                {layoutTitle}
              </span>
            </>
          ) : null}
        </nav>

        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--ink)] [overflow-wrap:anywhere]">
              {layoutTitle}
            </h1>
            {project ? (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Badge
                  variant={project.derivedStatus ?? project.status}
                  className="normal-case tracking-normal"
                />
                <span className="text-sm font-body text-[var(--ink-muted)]">Créé le {createdAtLabel}</span>
              </div>
            ) : null}
          </div>
          {project ? (
            <div className="relative flex shrink-0 items-center gap-2">
              <button
                ref={clientButtonRef}
                type="button"
                aria-haspopup="dialog"
                aria-label={`Coordonnées du client : ${clientDisplayName}`}
                title="Coordonnées du client"
                onClick={() => setShowClientModal(true)}
                className={ICON_BUTTON}
              >
                <UserRound className="h-5 w-5" aria-hidden />
              </button>
              <Button
                variant="secondary"
                className="min-h-11 gap-2 whitespace-nowrap !px-4 !py-2 max-sm:flex-1 sm:min-h-10"
                onClick={() => void handleCopyClientLink(project.token)}
              >
                <Link2 className="h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Copier le lien<span className="max-[379px]:sr-only"> client</span>
                </span>
              </Button>
              <button
                ref={menuTriggerRef}
                type="button"
                aria-label="Autres actions sur le projet"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
                className={ICON_BUTTON}
              >
                <MoreHorizontal className="h-5 w-5" aria-hidden />
              </button>
              {menuOpen ? (
                <ProjectActionsMenu
                  token={project.token}
                  triggerRef={menuTriggerRef}
                  className="right-0 top-full mt-1"
                  showCopyLink={false}
                  onClose={() => setMenuOpen(false)}
                  onCopyLink={(token) => void handleCopyClientLink(token)}
                  onDelete={() => {
                    setMenuOpen(false)
                    setShowDeleteModal(true)
                  }}
                />
              ) : null}
            </div>
          ) : null}
        </header>

        {project && nextActionShown ? (
          <div className="mt-5 sm:mt-6">
            <ProjectNextActionBanner
              next={nextActionShown}
              busyKind={nextBusyKind}
              onAction={handleNextAction}
            />
          </div>
        ) : null}

        {project ? (
          // La composition suit la largeur réellement disponible (barre latérale épinglée ou non).
          <div className="@container mt-4 sm:mt-6">
            <div className="grid items-start gap-4 sm:gap-6 @[52rem]:grid-cols-[minmax(0,1fr)_20rem] @[52rem]:grid-rows-[auto_auto_auto_1fr] @[72rem]:grid-cols-[minmax(0,1fr)_22rem]">
              <div className="min-w-0 @[52rem]:col-start-1 @[52rem]:row-start-1">
                <ChecklistReviewPanel
                  projectId={project.id}
                  items={items}
                  signatureProofs={signatureProofs}
                  progress={{ completed: completedCount, total: totalCount }}
                  onReviewed={async () => {
                    await loadProject()
                    setSmartRemindersKey((key) => key + 1)
                  }}
                  aiRemindersEnabled={aiRemindersEnabled}
                />
              </div>

              <aside
                aria-label="Client, relances et paiement"
                className="min-w-0 gap-6 *:break-inside-avoid [&>*:not(:last-child)]:mb-4 sm:[&>*:not(:last-child)]:mb-6 @[35rem]:columns-2 @[52rem]:col-start-2 @[52rem]:row-span-4 @[52rem]:row-start-1 @[52rem]:columns-1"
              >
                {/* Projet terminé sans relance envoyée : rien à montrer ni à faire ici. */}
                {project.status === 'completed' && reminderLogs.length === 0 ? null : (
                  <AsideCard id="project-reminders" title="Relances">
                    <p className="mt-2 text-sm font-body text-[var(--ink-soft)]">
                      {project.last_reminder_sent_at
                        ? `Dernière relance ${formatRelative(project.last_reminder_sent_at)}`
                        : 'Aucune relance envoyée pour l’instant.'}
                    </p>
                    {allSettled ? (
                      <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
                        Checklist complétée : plus besoin de relancer.
                      </p>
                    ) : null}
                    {unreachableClient ? (
                      <p className="mt-1 text-xs font-body text-[var(--status-blocked)]">
                        Relances automatiques suspendues : {consecutiveAutoReminders} sans réponse (plafond{' '}
                        {reminderMaxPerProject}).
                        {nextActionShown?.secondary?.kind === 'reset_cap' ? null : (
                          <>
                            {' '}
                            <button
                              type="button"
                              className="font-medium text-[var(--accent)] underline underline-offset-2 disabled:opacity-50"
                              onClick={() => void handleResetReminderCap()}
                              disabled={resettingCap}
                            >
                              {resettingCap ? 'Réarmement…' : 'Les réarmer'}
                            </button>
                          </>
                        )}
                      </p>
                    ) : null}

                    {allSettled ? null : aiRemindersEnabled ? (
                      <SmartRemindersPanel
                        key={smartRemindersKey}
                        embedded
                        autoPaused={unreachableClient}
                        projectId={project.id}
                        aiEnabled={aiRemindersEnabled}
                        clientActionLabels={clientActionLabels}
                        initialReminders={panelReminders}
                        onSent={loadProject}
                        onRequestGenerate={async () => {
                          await handleSendReminder()
                        }}
                      />
                    ) : (
                      <Button
                        variant="secondary"
                        className="mt-3 min-h-11 w-full !py-2 sm:min-h-10"
                        onClick={() => void handleSendReminder()}
                        disabled={reminderDisabled}
                      >
                        {sendingReminder ? 'Envoi…' : 'Envoyer une relance'}
                      </Button>
                    )}
                    {reminderFeedback ? (
                      <p className="mt-2 text-sm font-body text-[var(--mint-ink)]" role="status">
                        {reminderFeedback}
                      </p>
                    ) : null}
                    {error ? (
                      <p className="mt-2 text-sm font-body text-[var(--danger)]" role="alert">
                        {error}
                      </p>
                    ) : null}

                    {reminderLogs.length > 0 ? (
                      <div className="mt-4 border-t border-[var(--border)] pt-3">
                        <h3 className="text-xs font-body font-medium text-[var(--ink-soft)]">Historique</h3>
                        <ul className="mt-2 space-y-1.5">
                          {visibleReminderLogs.map((log) => (
                            <li
                              key={log.id}
                              className="flex items-center justify-between gap-2 text-xs font-body text-[var(--ink-muted)]"
                            >
                              <span>{formatRelative(log.sent_at)}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 ${
                                  log.source === 'auto'
                                    ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                                    : 'bg-[var(--surface-warm)] text-[var(--ink-soft)]'
                                }`}
                              >
                                {log.source === 'auto' ? 'Auto' : 'Manuelle'}
                              </span>
                            </li>
                          ))}
                        </ul>
                        {reminderLogs.length > 3 ? (
                          <button
                            type="button"
                            aria-expanded={showAllReminderLogs}
                            className="mt-1 min-h-11 text-xs font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline sm:min-h-8"
                            onClick={() => setShowAllReminderLogs((value) => !value)}
                          >
                            {showAllReminderLogs ? 'Réduire' : `Voir tout (${reminderLogs.length})`}
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </AsideCard>
                )}

                {paymentLifecycle ? (
                  <AsideCard
                    id="project-payment"
                    title="Paiement"
                    aside={
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-body ${
                          paymentLifecycle === 'paid'
                            ? 'bg-[var(--mint-soft)] text-[var(--mint-ink)]'
                            : paymentLifecycle === 'failed'
                              ? 'bg-[var(--amber-soft)] text-[var(--amber-ink)]'
                              : 'bg-[var(--surface-warm)] text-[var(--ink-soft)]'
                        }`}
                      >
                        {paymentLifecycle === 'paid'
                          ? 'Payé par le client'
                          : PAYMENT_LIFECYCLE_LABELS[paymentLifecycle]}
                      </span>
                    }
                  >
                    {!editingPrice ? (
                      <div className="mt-2 flex items-baseline gap-3">
                        <p className="font-display text-2xl font-bold text-[var(--ink)]">
                          {formatEuro(project.price)}
                        </p>
                        {priceEditable ? (
                          <button
                            type="button"
                            onClick={startEditPrice}
                            className="inline-flex min-h-11 items-center sm:min-h-0 text-xs font-body text-[var(--accent)] underline"
                          >
                            Modifier
                          </button>
                        ) : paymentLifecycle === 'paid' || paymentLifecycle === 'refunded' ? (
                          <span className="text-xs font-body text-[var(--ink-muted)]">
                            Montant verrouillé après paiement
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-3">
                        <label className="block" htmlFor="project-price-draft">
                          <span className="text-xs font-body font-medium text-[var(--ink-soft)]">
                            Nouveau montant (€)
                          </span>
                          <Input
                            ref={priceInputRef}
                            id="project-price-draft"
                            type="number"
                            min={0.01}
                            step={0.01}
                            className="mt-1"
                            value={priceDraft}
                            onChange={(e) => {
                              setPriceDraft(e.target.value)
                              if (priceFieldError) setPriceFieldError(null)
                            }}
                            disabled={savingPrice}
                            invalid={Boolean(priceFieldError)}
                            aria-describedby={
                              priceFieldError ? 'project-price-draft-error' : undefined
                            }
                          />
                        </label>
                        {priceFieldError ? (
                          <p
                            id="project-price-draft-error"
                            role="alert"
                            className="text-xs font-body text-[var(--amber-ink)]"
                          >
                            {priceFieldError}
                          </p>
                        ) : null}
                        {needsCheckoutInvalidate ? (
                          <p className="text-xs font-body text-[var(--ink-muted)]">
                            Le lien actuel sera désactivé ; un nouveau lien sera créé au nouveau
                            montant.
                          </p>
                        ) : null}
                        {project.last_payment_email_sent_at ? (
                          <label className="flex cursor-pointer items-start gap-2">
                            <input
                              type="checkbox"
                              className="mt-0.5 accent-[var(--accent)]"
                              checked={resendPaymentEmail}
                              onChange={(e) => setResendPaymentEmail(e.target.checked)}
                              disabled={savingPrice}
                            />
                            <span className="text-xs font-body text-[var(--ink-soft)]">
                              Renvoyer le nouveau lien au client
                            </span>
                          </label>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                          <Button onClick={() => void handleSavePrice()} disabled={savingPrice}>
                            {savingPrice ? 'Enregistrement…' : 'Enregistrer'}
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setEditingPrice(false)
                              setPriceFieldError(null)
                            }}
                            disabled={savingPrice}
                          >
                            Annuler
                          </Button>
                        </div>
                      </div>
                    )}

                    {paymentLifecycle === 'link_sent' && project.last_payment_email_sent_at ? (
                      <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
                        Lien envoyé {formatRelative(project.last_payment_email_sent_at)}
                      </p>
                    ) : null}

                    {paymentLifecycle === 'link_created' ? (
                      <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
                        Lien de paiement créé — pas encore envoyé par email.
                      </p>
                    ) : null}

                    {paymentLifecycle === 'not_available' ? (
                      <p className="mt-2 text-xs font-body text-[var(--ink-muted)]">
                        {paymentUnlockInfo.lockMessage ??
                          'Le paiement se débloque quand les étapes précédentes obligatoires sont soumises (contrat signé inclus).'}
                      </p>
                    ) : null}

                    {canRequestPayment ? (
                      <>
                        <Button
                            variant="secondary"
                            className="mt-3 min-h-11 w-full !py-2 sm:min-h-10"
                            onClick={handleSendPaymentLink}
                            disabled={sendingPayment}
                          >
                          {sendingPayment
                            ? 'Envoi…'
                            : paymentLifecycle === 'link_sent'
                              ? 'Renvoyer le lien de paiement'
                              : paymentLifecycle === 'link_created'
                                ? 'Envoyer le lien par email'
                                : 'Envoyer le lien de paiement'}
                        </Button>
                        {project.stripe_checkout_url ? (
                          <button
                            onClick={handleCopyPaymentLink}
                            className="mt-2 block text-xs font-body text-[var(--ink-muted)] underline"
                          >
                            Copier le lien de paiement
                          </button>
                        ) : null}
                      </>
                    ) : null}

                    {paymentLifecycle === 'paid' ? (
                      <>
                        <p className="mt-2 text-xs font-body text-[var(--ink-muted)]">
                          Le virement vers votre compte bancaire est géré automatiquement par Stripe.
                          Consultez votre espace Stripe pour le détail.
                        </p>
                        <button
                          type="button"
                          onClick={handleOpenStripeDashboard}
                          disabled={openingStripe}
                          className="mt-2 block text-xs font-body text-[var(--accent)] underline disabled:opacity-50"
                        >
                          {openingStripe ? 'Ouverture…' : 'Voir dans Stripe →'}
                        </button>
                      </>
                    ) : null}

                    {paymentLifecycle === 'failed' ? (
                      <p className="mt-2 text-xs font-body text-[var(--amber-ink)]">
                        Le dernier paiement a échoué. Vous pouvez renvoyer un lien dès que le paiement
                        est débloqué.
                      </p>
                    ) : null}

                    {paymentLifecycle === 'refunded' ? (
                      <p className="mt-2 text-xs font-body text-[var(--ink-muted)]">
                        Paiement remboursé intégralement.
                      </p>
                    ) : null}

                    {paymentFeedback ? (
                      <p className="mt-2 text-sm font-body text-[var(--mint-ink)]">{paymentFeedback}</p>
                    ) : null}
                    {paymentError ? (
                      <p className="mt-2 text-sm font-body text-[var(--danger)]">{paymentError}</p>
                    ) : null}
                  </AsideCard>
                ) : null}

                <AsideCard title="Documents">
                  <ProjectSalesDocumentsSection
                    className="mt-3"
                    agencyId={project.agency_id}
                    projectId={project.id}
                    clientId={project.client_id}
                  />
                  <div className="mt-4 border-t border-[var(--border)] pt-3">
                    <h3 className="text-xs font-body font-medium text-[var(--ink-soft)]">Google Drive</h3>
                    {project.google_drive_folder_url ? (
                      <>
                        <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
                          {project.google_drive_sync_status === 'partial'
                            ? 'Documents partiellement synchronisés vers Drive.'
                            : project.google_drive_files_synced_at
                              ? 'Documents, contrats signés et récap copiés dans le dossier.'
                              : 'Créé automatiquement à la fin de l\u2019onboarding.'}
                        </p>
                        <a
                          href={project.google_drive_folder_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-body text-[var(--accent)] underline underline-offset-2 sm:min-h-9"
                        >
                          Ouvrir le dossier client
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </a>
                        {project.google_drive_sync_status === 'partial' ? (
                          <Button
                            variant="secondary"
                            className="mt-3 min-h-11 w-full !py-2 sm:min-h-10"
                            onClick={handleCreateDriveFolder}
                            disabled={syncingDrive}
                          >
                            {syncingDrive ? 'Synchronisation…' : 'Relancer la synchronisation'}
                          </Button>
                        ) : null}
                      </>
                    ) : project.status === 'completed' ? (
                      <>
                        <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
                          Aucun dossier Drive pour ce projet.
                        </p>
                        <Button
                          variant="secondary"
                          className="mt-3 min-h-11 w-full !py-2 sm:min-h-10"
                          onClick={handleCreateDriveFolder}
                          disabled={syncingDrive}
                        >
                          {syncingDrive ? 'Synchronisation…' : 'Synchroniser vers Drive'}
                        </Button>
                      </>
                    ) : (
                      <p className="mt-1 text-xs font-body text-[var(--ink-muted)]">
                        Le dossier sera créé automatiquement à la fin de l&apos;onboarding (si Google Drive est connecté).
                      </p>
                    )}
                    {driveFeedback ? (
                      <p className="mt-2 text-sm font-body text-[var(--mint-ink)]">{driveFeedback}</p>
                    ) : null}
                    {driveError ? (
                      <p className="mt-2 text-sm font-body text-[var(--danger)]">{driveError}</p>
                    ) : null}
                  </div>
                </AsideCard>
              </aside>

              <div className="min-w-0 empty:hidden @[52rem]:col-start-1">
                <ExtractionReviewPanel projectId={project.id} initialExtractions={panelExtractions} />
              </div>
              <div className="min-w-0 empty:hidden @[52rem]:col-start-1">
                <ContractGeneratorPanel
                  projectId={project.id}
                  aiContractsEnabled={aiContractsEnabled}
                  checklistContext={items
                    .map((item) => item.label?.trim())
                    .filter((label): label is string => Boolean(label))}
                  initialDocuments={panelDocuments}
                  initialProjectContext={panelContractCtx}
                  signedChecklistPath={signedChecklistPath}
                />
              </div>
              <div className="min-w-0 @[52rem]:col-start-1">
                <Card>
                  <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Activité</h2>
                  <ClientActivityTimeline key={project.id} events={projectActivity} framed={false} />
                </Card>
              </div>
            </div>
          </div>
        ) : null}

        {showClientModal && project ? (
          <ClientInfoModal
            clientName={clientDisplayName}
            clientId={project.client_id}
            email={project.client_email}
            phone={clientJoin?.phone}
            companyName={clientJoin?.company_name}
            address={
              clientJoin
                ? {
                    street: clientJoin.address_street,
                    postal: clientJoin.address_postal_code,
                    city: clientJoin.address_city,
                    country: clientJoin.address_country,
                  }
                : null
            }
            invite={
              project.invite_status && shouldShowResendInvite({ projectStatus: project.status })
                ? {
                    text: inviteBannerLabel({
                      inviteStatus: project.invite_status,
                      inviteSentAt: project.invite_sent_at,
                      inviteError: project.invite_error,
                      hasManualResend,
                    }).text,
                    highlighted: inviteHighlighted,
                    resend:
                      nextActionShown?.action?.kind === 'resend_invite'
                        ? null
                        : {
                            disabled: resendingInvite || !inviteGate.ok,
                            title: !inviteGate.ok
                              ? formatRetryAfterMessage(inviteGate.retryAfterMs ?? 60_000)
                              : undefined,
                            onResend: () => {
                              setShowClientModal(false)
                              setResendModalError(null)
                              setShowResendInviteModal(true)
                            },
                          },
                  }
                : null
            }
            onClose={closeClientModal}
          />
        ) : null}

        {showDeleteModal && project && (
          <DeleteProjectModal
            projectName={project.name?.trim() || project.client_name}
            loading={deleteLoading}
            error={deleteError}
            onCancel={closeDeleteModal}
            onConfirm={() => void handleDelete()}
          />
        )}

        {showResendInviteModal && project ? (
          <ResendInviteModal
            email={project.client_email}
            hasClientRecord={Boolean(project.client_id)}
            submitting={resendingInvite}
            error={resendModalError}
            confirmDisabled={!inviteGate.ok}
            disabledTitle={
              !inviteGate.ok
                ? formatRetryAfterMessage(inviteGate.retryAfterMs ?? 60_000)
                : undefined
            }
            onClose={() => {
              setShowResendInviteModal(false)
              setResendModalError(null)
            }}
            onClearError={() => setResendModalError(null)}
            onConfirm={(email) => void handleConfirmResendInvite(email)}
          />
        ) : null}

        {toast ? (
          <div
            role="status"
            className="fixed bottom-[calc(5.25rem+var(--safe-bottom))] left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-[var(--radius-sm)] bg-[var(--ink)] px-4 py-2.5 md:bottom-6 text-sm font-body text-[var(--white)] shadow-lg"
          >
            {toast}
          </div>
        ) : null}
      </DashboardLayout>
    </>
  )
}
