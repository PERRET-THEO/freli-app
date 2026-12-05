import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useBlocker, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Eye, X } from 'lucide-react'
import { DashboardLayout } from '../components/DashboardLayout'
import { LogoUpload } from '../components/settings/LogoUpload'
import { PortalBrandingPanel } from '../components/settings/PortalBrandingPanel'
import { PortalPreviewLink } from '../components/settings/PortalPreviewLink'
import { ReminderSettingsPanel } from '../components/settings/ReminderSettingsPanel'
import { AgencyLegalProfilePanel } from '../components/settings/AgencyLegalProfilePanel'
import { AiModulesPanel } from '../components/settings/AiModulesPanel'
import { AiUsagePanel } from '../components/settings/AiUsagePanel'
import { TeamMembersPanel } from '../components/settings/TeamMembersPanel'
import { BillingStatusPanel } from '../components/settings/BillingStatusPanel'
import { SettingsIndexList } from '../components/settings/SettingsIndexList'
import { SettingsNav } from '../components/settings/SettingsNav'
import { settingsPagePath } from '../components/settings/settingsPages'
import { SettingsSaveBar } from '../components/settings/SettingsSaveBar'
import {
  SettingsPageHeader,
  SettingsRootHeader,
  SettingsRootTitle,
  SettingsSection,
} from '../components/settings/SettingsSection'
import { SettingsSkeleton } from '../components/settings/SettingsSkeleton'
import { ConfirmDialog } from '../components/sales/ConfirmDialog'
import { AI_CREDITS_EXHAUSTED_MESSAGE, FRELI_AI_ADDON } from '../lib/billing/entitlements'
import { fetchBillingAccount } from '../lib/billing/saasCheckout'
import { useAgencySession } from '../contexts/AgencyContext'
import { normalizeBrandColor, type AgencyBranding } from '../lib/agencyBranding'
import { describeBookingProvider, fetchAgencyBookingUrl } from '../lib/agencyBookingUrl'
import { getOrCreateAgency } from '../lib/agency'
import { AGENCY_SELECT_BASE, mergeAgencyWithAiFlags } from '../lib/agencyQueries'
import { formatDisplayName } from '../lib/formatPersonName'
import { DEFAULT_PORTAL_HELP_TITLE } from '../lib/portalWelcomeTemplate'
import { getAppScrollContainer, setScrollTop } from '../lib/scrollContainer'
import {
  SETTINGS_PAGES,
  SETTINGS_SECTION_LABELS,
  buildAgencyUpdate,
  describeDirtySections,
  dirtySections,
  draftFromAgency,
  findSettingsPage,
  settingsPageFromLegacyHash,
  validateSettingsDraft,
  type SettingsDraft,
  type SettingsFieldError,
  type SettingsPageId,
} from '../lib/settingsDraft'
import { supabase } from '../lib/supabase'
import type { CompanyLookupResult } from '../lib/companyLookup'
import { SUPPORT_EMAIL, supportMailto } from '../lib/support'
import { Button, Field, Input } from '../components/ui'

const SETTINGS_ROOT = '/dashboard/settings'
const DESKTOP_QUERY = '(min-width: 1024px)'
const MIN_PASSWORD_LENGTH = 8

function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(query).matches
  const [matches, setMatches] = useState(get)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    onChange()
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return matches
}

function shortDelay(hours: number): string {
  return hours < 72 ? `${hours} h` : `${Math.round(hours / 24)} jours`
}

/** Message lisible pour les erreurs renvoyées par Supabase (souvent en anglais). */
function friendlyError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('network') || m.includes('fetch')) return 'Connexion impossible. Vérifiez votre réseau et réessayez.'
  if (m.includes('jwt') || m.includes('session')) return 'Votre session a expiré. Reconnectez-vous.'
  if (m.includes('password') && m.includes('different')) return 'Choisissez un mot de passe différent de l’actuel.'
  if (m.includes('password')) return 'Ce mot de passe n’est pas accepté. Choisissez-en un plus long ou plus complexe.'
  if (/[àâçéèêëîïôûùüÿœ’]/i.test(message)) return message
  return 'Une erreur est survenue. Réessayez dans un instant.'
}

/** Fenêtre plein écran pour l'aperçu du portail (mobile et tablette). */
function PreviewSheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center modal-backdrop sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Aperçu du portail"
        className="modal-panel max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[var(--radius-lg)] bg-[var(--white)] p-4 pb-[max(1rem,var(--safe-bottom))] sm:rounded-[var(--radius-lg)]"
      >
        <div className="mb-2 flex justify-end">
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-soft)] transition hover:bg-[var(--surface-warm)]"
            aria-label="Fermer l’aperçu"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Settings() {
  const navigate = useNavigate()
  const location = useLocation()
  const params = useParams()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const { isOwner, userId: sessionUserId, setDisplayName } = useAgencySession()
  const [userId, setUserId] = useState<string | null>(null)
  const [agency, setAgency] = useState<AgencyBranding | null>(null)
  /** Dernière version enregistrée et brouillon en cours : la différence = ce qui reste à enregistrer. */
  const [saved, setSaved] = useState<SettingsDraft>(() => draftFromAgency(null, ''))
  const [draft, setDraft] = useState<SettingsDraft>(() => draftFromAgency(null, ''))
  const [bookingUrlSupported, setBookingUrlSupported] = useState(false)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<SettingsFieldError[]>([])
  const [pendingFocus, setPendingFocus] = useState<SettingsFieldError | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedCount, setSavedCount] = useState(0)
  const [logoutPrompt, setLogoutPrompt] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const leavingRef = useRef(false)
  const [accountEmail, setAccountEmail] = useState('')
  const [passwordDialog, setPasswordDialog] = useState(false)
  const [password, setPassword] = useState('')
  const [passwordConfirm, setPasswordConfirm] = useState('')
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [pageLoading, setPageLoading] = useState(true)
  const [aiAddonActive, setAiAddonActive] = useState(false)
  const [aiCreditsBalance, setAiCreditsBalance] = useState<number | null>(null)
  const [aiCreditsLoading, setAiCreditsLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const splat = (params['*'] ?? '').split('/')[0]
  const requestedPage = findSettingsPage(splat)
  /** Sur ordinateur, l'accueil des paramètres ouvre directement le profil de l'agence. */
  const pageId: SettingsPageId | null = requestedPage?.id ?? (isDesktop ? 'agence' : null)
  const page = pageId ? SETTINGS_PAGES.find((p) => p.id === pageId) ?? null : null

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    setTimeout(() => setToast(null), 2500)
  }, [])

  useEffect(() => {
    if (!logoFile) {
      setLogoPreviewUrl(null)
      return
    }
    const url = URL.createObjectURL(logoFile)
    setLogoPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [logoFile])

  // Anciens liens (page unique à ancres) et adresses inconnues.
  useEffect(() => {
    const legacy = settingsPageFromLegacyHash(location.hash)
    if (legacy) {
      navigate(settingsPagePath(legacy), { replace: true })
      return
    }
    if (splat && !requestedPage) navigate(SETTINGS_ROOT, { replace: true })
  }, [location.hash, navigate, requestedPage, splat])

  // Chaque page s'ouvre en haut.
  useEffect(() => {
    setScrollTop(0, getAppScrollContainer())
  }, [pageId])

  const dirty = useMemo(
    () => dirtySections(saved, draft, { logoPending: logoFile !== null }),
    [saved, draft, logoFile],
  )
  const isDirty = dirty.length > 0

  /** Met à jour un champ du brouillon et efface son erreur éventuelle. */
  const setField = useCallback(
    <S extends keyof SettingsDraft, K extends keyof SettingsDraft[S]>(
      section: S,
      key: K,
      value: SettingsDraft[S][K],
    ) => {
      setDraft((current) => ({ ...current, [section]: { ...current[section], [key]: value } }))
      setFieldErrors((errors) =>
        errors.filter((e) => !(e.section === section && e.field === String(key))),
      )
      setSaveError(null)
    },
    [],
  )

  const errorFor = (section: keyof SettingsDraft, field: string) =>
    fieldErrors.find((e) => e.section === section && e.field === field)?.message ?? null

  /** Complète la ligne agence avec les flags IA, les extras portail et le lien de rendez-vous. */
  const completeAgencyRow = useCallback(async (row: AgencyBranding): Promise<AgencyBranding> => {
    const [merged, booking] = await Promise.all([
      mergeAgencyWithAiFlags(row),
      fetchAgencyBookingUrl(row.id),
    ])
    setBookingUrlSupported(booking.supported)
    return { ...merged, booking_url: booking.url }
  }, [])

  const loadAiBilling = useCallback(async (agencyId: string) => {
    setAiCreditsLoading(true)
    const billing = await fetchBillingAccount(agencyId)
    setAiAddonActive(billing?.ai_addon_active === true)
    if (billing?.ai_addon_active) {
      const { data } = await supabase
        .from('ai_credit_balances')
        .select('balance')
        .eq('agency_id', agencyId)
        .maybeSingle()
      setAiCreditsBalance(typeof data?.balance === 'number' ? data.balance : null)
    } else {
      setAiCreditsBalance(null)
    }
    setAiCreditsLoading(false)
  }, [])

  useEffect(() => {
    const loadSettings = async () => {
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) {
        setPageLoading(false)
        return
      }
      setUserId(userData.user.id)
      setAccountEmail(userData.user.email ?? '')
      const meta = userData.user.user_metadata as Record<string, unknown> | undefined
      const rawFirst =
        (typeof meta?.first_name === 'string' && meta.first_name.trim()) ||
        (typeof meta?.given_name === 'string' && meta.given_name.trim()) ||
        ''
      const firstName = rawFirst ? formatDisplayName(rawFirst) : ''
      const empty = draftFromAgency(null, firstName)
      setSaved(empty)
      setDraft(empty)

      const resolved = await getOrCreateAgency(userData.user.id)
      if (resolved?.id) {
        const { data: agencyData } = await supabase
          .from('agencies')
          .select(AGENCY_SELECT_BASE)
          .eq('id', resolved.id)
          .maybeSingle()

        if (agencyData) {
          const row = await completeAgencyRow(agencyData as AgencyBranding)
          const fresh = draftFromAgency(row, firstName)
          setAgency(row)
          setSaved(fresh)
          setDraft(fresh)
          await loadAiBilling(resolved.id)
        }
      }
      setPageLoading(false)
    }

    void loadSettings()
  }, [completeAgencyRow, loadAiBilling])

  // Déconnexion depuis le menu du compte : on laisse partir vers la connexion sans alerte.
  useEffect(() => {
    const auth = supabase.auth as Partial<typeof supabase.auth>
    if (typeof auth.onAuthStateChange !== 'function') return
    const { data } = auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') leavingRef.current = true
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Fermer l'onglet ou recharger avec des modifications : alerte native du navigateur.
  useEffect(() => {
    if (!isDirty) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [isDirty])

  // Quitter les paramètres avec des modifications : fenêtre de confirmation.
  // Passer d'une page de réglages à une autre garde le brouillon : pas d'alerte.
  const blocker = useBlocker(
    ({ nextLocation }) =>
      isDirty && !leavingRef.current && !nextLocation.pathname.startsWith(SETTINGS_ROOT),
  )

  const previewData = useMemo(
    () => ({
      name: draft.agence.name.trim() || 'Mon agence',
      logoUrl: logoPreviewUrl ?? agency?.logo_url ?? null,
      brandColor: normalizeBrandColor(draft.portail.brandColor),
      tagline: draft.portail.tagline.trim(),
      welcomeMessage: draft.portail.welcomeMessage.trim(),
      contactEmail: draft.agence.contactEmail.trim(),
      contactPhone: draft.agence.contactPhone.trim(),
      helpTitle: draft.portail.helpTitle.trim() || DEFAULT_PORTAL_HELP_TITLE,
      helpText: draft.portail.helpText.trim(),
      availability: draft.agence.availability.trim(),
      portfolioUrl: draft.portail.portfolioUrl.trim(),
      portfolioLabel: draft.portail.portfolioLabel.trim(),
    }),
    [agency?.logo_url, draft.agence, draft.portail, logoPreviewUrl],
  )

  const uploadLogo = async (agencyId: string, file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop()?.toLowerCase() || 'png'
    const contentType =
      file.type ||
      (fileExt === 'svg' ? 'image/svg+xml' : fileExt === 'jpg' ? 'image/jpeg' : `image/${fileExt}`)
    const filePath = `${agencyId}/logo-${Date.now()}.${fileExt === 'jpeg' ? 'jpg' : fileExt}`
    const { error: uploadError } = await supabase.storage
      .from('logos')
      .upload(filePath, file, { upsert: true, contentType })
    if (uploadError) throw new Error('Impossible d’envoyer le logo. Réessayez.')
    const { data } = supabase.storage.from('logos').getPublicUrl(filePath)
    return data.publicUrl
  }

  /** Ouvre la page du premier champ en erreur, puis y place le curseur. */
  const focusFirstError = (errors: SettingsFieldError[]) => {
    const first = errors[0]
    if (!first) return
    if (first.section !== pageId) navigate(settingsPagePath(first.section))
    setPendingFocus(first)
  }

  useEffect(() => {
    if (!pendingFocus || pendingFocus.section !== pageId) return
    const frame = window.requestAnimationFrame(() => {
      const field = document.querySelector<HTMLElement>('main [aria-invalid="true"]')
      field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      field?.focus({ preventScroll: true })
      setPendingFocus(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pendingFocus, pageId])

  /** Enregistre toutes les pages modifiées en une fois. */
  const handleSaveAll = async () => {
    if (!isDirty || saving) return
    setSaveError(null)
    // Un logo refusé n'a rien laissé en attente : son message reste affiché sans bloquer.
    const errors = validateSettingsDraft(draft).filter((e) =>
      dirty.includes(e.section),
    )
    setFieldErrors(errors)
    if (errors.length > 0) {
      focusFirstError(errors)
      return
    }
    if (!userId) {
      setSaveError('Votre session a expiré. Reconnectez-vous.')
      return
    }

    setSaving(true)
    try {
      const agencySections = dirty.filter((section) => section !== 'compte')
      if (agencySections.length > 0) {
        let agencyId = agency?.id ?? null
        if (!agencyId) {
          const created = await getOrCreateAgency(userId, draft.agence.name.trim())
          if (!created?.id) throw new Error('Impossible de créer votre agence.')
          agencyId = created.id
        }
        const update = buildAgencyUpdate(draft, agencySections, {
          aiAddonActive,
          bookingUrlSupported,
          savedBookingUrl: saved.agence.bookingUrl,
        })
        if (logoFile) update.logo_url = await uploadLogo(agencyId, logoFile)
        if (Object.keys(update).length > 0) {
          const { data: updated, error } = await supabase
            .from('agencies')
            .update(update)
            .eq('id', agencyId)
            .select(AGENCY_SELECT_BASE)
            .single()
          if (error || !updated) throw new Error(error?.message ?? 'Enregistrement impossible.')
          const row = await completeAgencyRow(updated as AgencyBranding)
          const fresh = draftFromAgency(row, saved.compte.firstName)
          setAgency(row)
          setLogoFile(null)
          // Le prénom n'est pas encore enregistré : on garde sa saisie.
          setSaved((current) => ({ ...fresh, compte: current.compte }))
          setDraft((current) => ({ ...fresh, compte: current.compte }))
          if (agencySections.includes('ia') || agencySections.includes('relances')) {
            await loadAiBilling(agencyId)
          }
        }
      }

      if (dirty.includes('compte')) {
        const trimmed = draft.compte.firstName.trim()
        const formatted = trimmed ? formatDisplayName(trimmed) : ''
        const { error } = await supabase.auth.updateUser({ data: { first_name: formatted || null } })
        if (error) throw new Error(error.message)
        setDisplayName(formatted)
        setSaved((current) => ({ ...current, compte: { firstName: formatted } }))
        setDraft((current) => ({ ...current, compte: { firstName: formatted } }))
      }

      setSavedCount((n) => n + 1)
      showToast('Paramètres enregistrés.')
    } catch (err) {
      setSaveError(
        `Échec de l’enregistrement. ${friendlyError(err instanceof Error ? err.message : '')}`,
      )
    } finally {
      setSaving(false)
    }
  }

  // ⌘S / Ctrl+S enregistre le brouillon.
  const saveRef = useRef(handleSaveAll)
  saveRef.current = handleSaveAll
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        void saveRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const handleDiscard = () => {
    setDraft(saved)
    setLogoFile(null)
    setLogoError(null)
    setFieldErrors([])
    setSaveError(null)
  }

  const closePasswordDialog = () => {
    setPasswordDialog(false)
    setPassword('')
    setPasswordConfirm('')
    setPasswordError(null)
  }

  const handleChangePassword = async () => {
    setPasswordError(null)
    if (password.length < MIN_PASSWORD_LENGTH) {
      setPasswordError(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`)
      return
    }
    if (password !== passwordConfirm) {
      setPasswordError('Les deux mots de passe ne correspondent pas.')
      return
    }
    setPasswordSaving(true)
    const { error } = await supabase.auth.updateUser({ password })
    setPasswordSaving(false)
    if (error) {
      setPasswordError(friendlyError(error.message))
      return
    }
    closePasswordDialog()
    showToast('Mot de passe mis à jour.')
  }

  /** Pré-remplissage depuis l'API Recherche d'Entreprises (autocomplete ou refresh). */
  const handleLegalCompanySelect = (company: CompanyLookupResult) => {
    if (company.raison_sociale && !draft.agence.name.trim()) {
      setField('agence', 'name', company.raison_sociale)
    }
    setFieldErrors((errors) => errors.filter((e) => e.section !== 'legal'))
    setDraft((current) => ({
      ...current,
      legal: {
        ...current.legal,
        legalForm: company.forme_juridique,
        addressStreet: company.adresse,
        addressPostalCode: company.code_postal,
        addressCity: company.ville,
        siret: company.siret,
        siren: company.siren,
        codeNaf: company.code_naf,
        vatNumber: company.vat_number || current.legal.vatNumber,
        legalSource: 'api_gouv',
      },
    }))
  }

  /** Une correction manuelle après pré-remplissage API change la source des données. */
  const setLegalField = <K extends keyof SettingsDraft['legal']>(
    key: K,
    value: SettingsDraft['legal'][K],
    { manual = true }: { manual?: boolean } = {},
  ) => {
    setFieldErrors((errors) => errors.filter((e) => !(e.section === 'legal' && e.field === key)))
    setDraft((current) => ({
      ...current,
      legal: {
        ...current.legal,
        [key]: value,
        legalSource:
          manual && current.legal.legalSource === 'api_gouv' ? 'saisie_manuelle' : current.legal.legalSource,
      },
    }))
  }

  const signOutNow = async () => {
    leavingRef.current = true
    await supabase.auth.signOut()
    navigate('/signin', { replace: true })
  }

  const handleLogout = () => {
    if (isDirty) {
      setLogoutPrompt(true)
      return
    }
    void signOutNow()
  }

  if (pageLoading) {
    return (
      <DashboardLayout maxWidth="7xl">
        {page ? null : <SettingsRootHeader />}
        <SettingsSkeleton page={page} />
      </DashboardLayout>
    )
  }

  const inviteAdminEmails = (import.meta.env.VITE_INVITE_ADMIN_EMAILS ?? '')
    .split(',')
    .map((e: string) => e.trim().toLowerCase())
    .filter(Boolean)
  const isInviteAdmin =
    Boolean(accountEmail) && inviteAdminEmails.includes(accountEmail.trim().toLowerCase())

  const r = draft.relances
  const a = draft.agence
  const bookingHint = describeBookingProvider(a.bookingUrl)
  const activeAiModules = [draft.ia.extraction, draft.ia.contracts, r.aiEnabled].filter(Boolean).length

  const summaries: Partial<Record<SettingsPageId, string>> = {
    legal: draft.legal.siret.trim() ? 'Renseignées' : 'À compléter',
    relances: r.autoEnabled ? `Après ${shortDelay(r.delayHours)}` : 'Désactivées',
    ia: !aiAddonActive
      ? 'Non incluse'
      : `${activeAiModules} module${activeAiModules > 1 ? 's' : ''} actif${activeAiModules > 1 ? 's' : ''}`,
    abonnement: aiAddonActive ? 'Freli + option IA' : 'Freli',
  }

  const pageHeader = (action?: ReactNode) =>
    page ? (
      <SettingsPageHeader
        title={page.label}
        description={page.description}
        backTo={SETTINGS_ROOT}
        level={isDesktop ? 2 : 1}
        action={action}
      />
    ) : null

  const renderPage = (id: SettingsPageId): ReactNode => {
    switch (id) {
      case 'agence':
        return (
          <>
            {pageHeader()}
            <div className="space-y-4">
              <SettingsSection title={agency ? 'Identité' : 'Créer mon agence'}>
                <div className="space-y-5">
                  <Field label="Nom de l’agence" error={errorFor('agence', 'name')}>
                    {({ invalid, ...control }) => (
                      <Input
                        {...control}
                        invalid={invalid}
                        autoComplete="organization"
                        value={a.name}
                        onChange={(event) => setField('agence', 'name', event.target.value)}
                      />
                    )}
                  </Field>
                  <div>
                    <LogoUpload
                      currentUrl={agency?.logo_url ?? null}
                      file={logoFile}
                      onFileChange={(file) => {
                        setLogoFile(file)
                        setFieldErrors((errors) => errors.filter((e) => e.field !== 'logo'))
                      }}
                      onError={(message) => {
                        setLogoError(message)
                        // Fichier refusé : on n'envoie pas non plus le logo choisi juste avant.
                        if (message) setLogoFile(null)
                      }}
                    />
                    {logoError ? (
                      <p className="mt-1.5 text-sm font-body text-[var(--danger)]">{logoError}</p>
                    ) : null}
                  </div>
                </div>
              </SettingsSection>

              <SettingsSection
                title="Coordonnées"
                description="Affichées sur le portail client pour que vos clients puissent vous joindre."
              >
                <div className="space-y-5">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Email de contact" optional error={errorFor('agence', 'contactEmail')}>
                      {({ invalid, ...control }) => (
                        <Input
                          {...control}
                          invalid={invalid}
                          type="email"
                          autoComplete="email"
                          placeholder="contact@agence.fr"
                          value={a.contactEmail}
                          onChange={(event) => setField('agence', 'contactEmail', event.target.value)}
                        />
                      )}
                    </Field>
                    <Field label="Téléphone" optional error={errorFor('agence', 'contactPhone')}>
                      {({ invalid, ...control }) => (
                        <Input
                          {...control}
                          invalid={invalid}
                          type="tel"
                          autoComplete="tel"
                          placeholder="06 12 34 56 78"
                          value={a.contactPhone}
                          onChange={(event) => setField('agence', 'contactPhone', event.target.value)}
                        />
                      )}
                    </Field>
                  </div>
                  <Field label="Horaires de disponibilité" optional>
                    {({ invalid, ...control }) => (
                      <Input
                        {...control}
                        invalid={invalid}
                        placeholder="Ex. Du lundi au vendredi, 9 h – 18 h"
                        value={a.availability}
                        onChange={(event) => setField('agence', 'availability', event.target.value)}
                      />
                    )}
                  </Field>
                  <Field
                    label="Lien de prise de rendez-vous"
                    optional
                    error={errorFor('agence', 'bookingUrl')}
                    hint={
                      !bookingUrlSupported
                        ? 'Bientôt disponible : ce réglage sera actif après la prochaine mise à jour de Freli.'
                        : saved.agence.bookingUrl && !a.bookingUrl.trim()
                          ? 'Sans lien par défaut, les étapes « Prise de rendez-vous » qui n’ont pas leur propre lien n’afficheront plus de calendrier à vos clients.'
                          : (bookingHint ?? 'Calendly ou Cal.com recommandés.') +
                            ' Repris automatiquement dans les étapes « Prise de rendez-vous » de vos checklists.'
                    }
                  >
                    {({ invalid, ...control }) => (
                      <Input
                        {...control}
                        invalid={invalid}
                        type="url"
                        inputMode="url"
                        disabled={!bookingUrlSupported}
                        placeholder="https://calendly.com/votre-nom/rendez-vous"
                        value={a.bookingUrl}
                        onChange={(event) => setField('agence', 'bookingUrl', event.target.value)}
                        className="disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    )}
                  </Field>
                </div>
              </SettingsSection>
            </div>
          </>
        )

      case 'legal':
        return (
          <>
            {pageHeader()}
            <SettingsSection
              title="Votre entreprise"
              description="Cherchez votre entreprise pour remplir les champs automatiquement."
            >
              <AgencyLegalProfilePanel
                legalForm={draft.legal.legalForm}
                addressStreet={draft.legal.addressStreet}
                addressPostalCode={draft.legal.addressPostalCode}
                addressCity={draft.legal.addressCity}
                siret={draft.legal.siret}
                siren={draft.legal.siren}
                shareCapital={draft.legal.shareCapital}
                vatNumber={draft.legal.vatNumber}
                rcsCity={draft.legal.rcsCity}
                siretError={errorFor('legal', 'siret')}
                onLegalFormChange={(v) => setLegalField('legalForm', v)}
                onAddressStreetChange={(v) => setLegalField('addressStreet', v)}
                onAddressPostalCodeChange={(v) => setLegalField('addressPostalCode', v)}
                onAddressCityChange={(v) => setLegalField('addressCity', v)}
                onSiretChange={(v) => setLegalField('siret', v)}
                onShareCapitalChange={(v) => setLegalField('shareCapital', v, { manual: false })}
                onVatNumberChange={(v) => setLegalField('vatNumber', v)}
                onRcsCityChange={(v) => setLegalField('rcsCity', v, { manual: false })}
                onCompanySelect={handleLegalCompanySelect}
              />
            </SettingsSection>
            <p className="mt-4 px-1 text-sm font-body text-[var(--ink-muted)]">
              IBAN, pénalités de retard et numérotation se règlent dans{' '}
              <Link to="/dashboard/documents" className="font-medium text-[var(--accent)] underline-offset-2 hover:underline">
                Devis &amp; factures
              </Link>
              .
            </p>
          </>
        )

      case 'equipe':
        return (
          <>
            {pageHeader()}
            {agency?.id && (userId || sessionUserId) ? (
              <SettingsSection title="Membres">
                <TeamMembersPanel
                  agencyId={agency.id}
                  currentUserId={(userId ?? sessionUserId) as string}
                  isOwner={isOwner}
                />
              </SettingsSection>
            ) : (
              <SettingsSection title="Membres">
                <p className="text-sm font-body text-[var(--ink-muted)]">
                  Enregistrez d’abord le nom de votre agence pour inviter des collaborateurs.
                </p>
              </SettingsSection>
            )}
          </>
        )

      case 'portail':
        return (
          <>
            {pageHeader(
              <Button
                variant="secondary"
                className="min-h-11 !px-4 !py-0 xl:hidden"
                onClick={() => setPreviewOpen(true)}
              >
                <Eye className="mr-2 h-4 w-4" aria-hidden />
                Aperçu
              </Button>,
            )}
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px] xl:items-start">
              <PortalBrandingPanel
                tagline={draft.portail.tagline}
                onTaglineChange={(v) => setField('portail', 'tagline', v)}
                welcomeMessage={draft.portail.welcomeMessage}
                onWelcomeMessageChange={(v) => setField('portail', 'welcomeMessage', v)}
                brandColor={draft.portail.brandColor}
                onBrandColorChange={(v) => setField('portail', 'brandColor', v)}
                portfolioUrl={draft.portail.portfolioUrl}
                onPortfolioUrlChange={(v) => setField('portail', 'portfolioUrl', v)}
                portfolioLabel={draft.portail.portfolioLabel}
                onPortfolioLabelChange={(v) => setField('portail', 'portfolioLabel', v)}
                helpTitle={draft.portail.helpTitle}
                onHelpTitleChange={(v) => setField('portail', 'helpTitle', v)}
                helpText={draft.portail.helpText}
                onHelpTextChange={(v) => setField('portail', 'helpText', v)}
                agencyPagePath={settingsPagePath('agence')}
                errors={{ portfolioUrl: errorFor('portail', 'portfolioUrl') ?? undefined }}
              />
              <aside aria-label="Aperçu du portail" className="sticky top-[7.5rem] hidden self-start xl:block">
                <PortalPreviewLink data={previewData} />
              </aside>
            </div>
            {previewOpen ? (
              <PreviewSheet onClose={() => setPreviewOpen(false)}>
                <PortalPreviewLink data={previewData} />
              </PreviewSheet>
            ) : null}
          </>
        )

      case 'relances':
        return (
          <>
            {pageHeader()}
            <ReminderSettingsPanel
              agencyId={agency?.id ?? null}
              enabled={r.autoEnabled}
              delayHours={r.delayHours}
              onEnabledChange={(v) => setField('relances', 'autoEnabled', v)}
              onDelayChange={(v) => setField('relances', 'delayHours', v)}
              reloadKey={savedCount}
              aiAvailable={aiAddonActive}
              aiEnabled={r.aiEnabled}
              onAiEnabledChange={(v) => setField('relances', 'aiEnabled', v)}
              aiTone={r.aiTone}
              aiAutoSend={r.aiAutoSend}
              aiMaxPerProject={r.aiMax}
              aiSendHourStart={r.aiHourStart}
              aiSendHourEnd={r.aiHourEnd}
              onAiToneChange={(v) => setField('relances', 'aiTone', v)}
              onAiAutoSendChange={(v) => setField('relances', 'aiAutoSend', v)}
              onAiMaxChange={(v) => setField('relances', 'aiMax', v)}
              onAiSendHourStartChange={(v) => {
                setField('relances', 'aiHourStart', v)
                setFieldErrors((errors) => errors.filter((e) => e.field !== 'hours'))
              }}
              onAiSendHourEndChange={(v) => {
                setField('relances', 'aiHourEnd', v)
                setFieldErrors((errors) => errors.filter((e) => e.field !== 'hours'))
              }}
              creditsExhausted={aiAddonActive && !aiCreditsLoading && aiCreditsBalance === 0}
              subscriptionPath={settingsPagePath('abonnement')}
            />
          </>
        )

      case 'ia':
        return (
          <>
            {pageHeader()}
            <AiModulesPanel
              flags={draft.ia}
              onFlagsChange={(flags) => setDraft((current) => ({ ...current, ia: { ...flags } }))}
              aiAddonActive={aiAddonActive}
              creditsBalance={aiCreditsBalance}
              creditsLoading={aiCreditsLoading}
              remindersAiEnabled={r.aiEnabled}
              remindersPath={settingsPagePath('relances')}
              subscriptionPath={settingsPagePath('abonnement')}
              clausesPath="/dashboard/templates?onglet=clauses"
            />
          </>
        )

      case 'compte':
        return (
          <>
            {pageHeader()}
            <div className="space-y-4">
              <SettingsSection title="Profil">
                <div className="space-y-5">
                  <Field label="Email de connexion" hint="Pour le changer, écrivez au support.">
                    {({ invalid, ...control }) => (
                      <Input {...control} invalid={invalid} value={accountEmail} readOnly className="bg-[var(--surface-warm)]" />
                    )}
                  </Field>
                  <Field
                    className="sm:max-w-sm"
                    label="Votre prénom"
                    optional
                    hint="Affiché dans le tableau de bord (« Bonjour, … »)."
                    error={errorFor('compte', 'firstName')}
                  >
                    {({ invalid, ...control }) => (
                      <Input
                        {...control}
                        invalid={invalid}
                        value={draft.compte.firstName}
                        onChange={(event) => setField('compte', 'firstName', event.target.value)}
                        autoComplete="given-name"
                      />
                    )}
                  </Field>
                </div>
              </SettingsSection>

              <SettingsSection title="Sécurité">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-body font-medium text-[var(--ink)]">Mot de passe</p>
                    <p className="text-sm font-body text-[var(--ink-muted)]">
                      Changez-le dès que vous pensez qu’il a pu être vu.
                    </p>
                  </div>
                  <Button variant="secondary" className="min-h-11 !py-0" onClick={() => setPasswordDialog(true)}>
                    Modifier
                  </Button>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
                  <div>
                    <p className="text-base font-body font-medium text-[var(--ink)]">Déconnexion</p>
                    <p className="text-sm font-body text-[var(--ink-muted)]">Sur cet appareil uniquement.</p>
                  </div>
                  <Button variant="secondary" className="min-h-11 !py-0" onClick={handleLogout}>
                    Se déconnecter
                  </Button>
                </div>
              </SettingsSection>

              <SettingsSection title="Aide et informations légales">
                <div className="space-y-3 text-sm font-body text-[var(--ink-soft)]">
                  <p>
                    Une question, un souci ?{' '}
                    <a href={supportMailto} className="font-medium text-[var(--accent)] underline-offset-2 hover:underline">
                      {SUPPORT_EMAIL}
                    </a>
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    Pour supprimer votre compte et vos données, écrivez à cette même adresse.
                  </p>
                  <p className="flex flex-wrap gap-x-4">
                    <Link to="/confidentialite" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
                      Confidentialité
                    </Link>
                    <Link
                      to="/conditions-utilisation"
                      className="inline-flex min-h-11 items-center underline-offset-2 hover:underline"
                    >
                      Conditions d’utilisation
                    </Link>
                  </p>
                </div>
              </SettingsSection>
            </div>
          </>
        )

      case 'abonnement':
        return (
          <>
            {pageHeader()}
            <div className="space-y-4">
              <SettingsSection title="Formule">
                {agency?.id ? <BillingStatusPanel agencyId={agency.id} /> : null}
                <p className="mt-3 text-sm font-body text-[var(--ink-muted)]">
                  Les paiements de vos clients passent par Stripe, à configurer dans{' '}
                  <Link to="/dashboard/integrations" className="font-medium text-[var(--accent)] underline-offset-2 hover:underline">
                    Intégrations
                  </Link>
                  .
                </p>
              </SettingsSection>

              <SettingsSection
                title="Option Modules IA"
                description={
                  aiAddonActive
                    ? aiCreditsBalance === 0 && !aiCreditsLoading
                      ? AI_CREDITS_EXHAUSTED_MESSAGE
                      : `${aiCreditsLoading ? '…' : aiCreditsBalance ?? '—'} sur ${FRELI_AI_ADDON.includedCreditsPerMonth} crédits restants ce mois-ci. 1 crédit = 1 document lu, 1 relance rédigée ou 1 contrat.`
                    : `Lecture des documents, relances et contrats rédigés par l’IA : ${FRELI_AI_ADDON.monthlyLabelHt} par mois, ${FRELI_AI_ADDON.includedCreditsPerMonth} crédits inclus.`
                }
              >
                {aiAddonActive ? (
                  <AiUsagePanel agencyId={agency?.id ?? null} enabled={aiAddonActive} />
                ) : (
                  <a
                    href={`${supportMailto}?subject=${encodeURIComponent('Ajouter l’option Modules IA')}`}
                    className="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] bg-[var(--accent)] px-5 text-sm font-body font-medium text-[var(--white)] transition hover:brightness-95"
                  >
                    Demander l’option IA
                  </a>
                )}
              </SettingsSection>

              {isInviteAdmin ? (
                <Link
                  to="/dashboard/admin/abonnements"
                  className="inline-flex min-h-11 items-center px-1 text-sm font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline"
                >
                  Outil admin : liens de paiement
                </Link>
              ) : null}
            </div>
          </>
        )
    }
  }

  const dirtyPages = dirty as SettingsPageId[]

  return (
    <DashboardLayout maxWidth="7xl">
      {pageId ? (
        <div className="grid min-w-0 gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
          {/* « Paramètres » et le menu restent fixes pendant le défilement (ordinateur). */}
          <div className="sticky top-0 -mt-8 hidden self-start pt-8 lg:block">
            <SettingsRootTitle />
            <SettingsNav activeId={pageId} dirtyIds={dirtyPages} />
          </div>
          <div
            data-settings-content
            className={`min-w-0 ${pageId === 'portail' ? 'max-w-6xl' : 'max-w-3xl'}`}
          >
            {/* Pendant l'enregistrement, rien ne peut être saisi (la page est rechargée ensuite). */}
            <fieldset disabled={saving} className="m-0 min-w-0 border-0 p-0">
              {renderPage(pageId)}
            </fieldset>
            {isDirty ? (
              <SettingsSaveBar
                summary={describeDirtySections(dirty)}
                invalidCount={fieldErrors.length}
                error={saveError}
                saving={saving}
                onSave={() => void handleSaveAll()}
                onDiscard={handleDiscard}
                onShowFirstError={() => focusFirstError(fieldErrors)}
              />
            ) : null}
          </div>
        </div>
      ) : (
        <>
          <SettingsRootHeader />
          <SettingsIndexList
            agencyName={a.name}
            logoUrl={previewData.logoUrl}
            brandColor={previewData.brandColor}
            summaries={summaries}
            dirtyIds={dirtyPages}
            supportHref={supportMailto}
            onLogout={handleLogout}
          />
          {isDirty ? (
            <SettingsSaveBar
              summary={describeDirtySections(dirty)}
              invalidCount={fieldErrors.length}
              error={saveError}
              saving={saving}
              onSave={() => void handleSaveAll()}
              onDiscard={handleDiscard}
              onShowFirstError={() => focusFirstError(fieldErrors)}
            />
          ) : null}
        </>
      )}

      {blocker.state === 'blocked' ? (
        <ConfirmDialog
          title="Quitter sans enregistrer ?"
          confirmLabel="Quitter sans enregistrer"
          cancelLabel="Rester sur la page"
          initialFocus="cancel"
          tone="danger"
          onConfirm={() => blocker.proceed()}
          onCancel={() => blocker.reset()}
        >
          <p>
            Vos modifications ({dirty.map((section) => SETTINGS_SECTION_LABELS[section]).join(', ')})
            ne sont pas enregistrées et seront perdues.
          </p>
        </ConfirmDialog>
      ) : null}

      {logoutPrompt ? (
        <ConfirmDialog
          title="Se déconnecter sans enregistrer ?"
          confirmLabel="Se déconnecter"
          cancelLabel="Rester sur la page"
          initialFocus="cancel"
          tone="danger"
          onConfirm={() => {
            setLogoutPrompt(false)
            void signOutNow()
          }}
          onCancel={() => setLogoutPrompt(false)}
        >
          <p>Vos modifications ne sont pas enregistrées et seront perdues.</p>
        </ConfirmDialog>
      ) : null}

      {passwordDialog ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="password-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop p-4"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !passwordSaving) closePasswordDialog()
          }}
        >
          <form
            className="modal-panel w-full max-w-md rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)] p-5"
            onSubmit={(event) => {
              event.preventDefault()
              void handleChangePassword()
            }}
          >
            <h2 id="password-dialog-title" className="font-display text-lg font-bold text-[var(--ink)]">
              Nouveau mot de passe
            </h2>
            <div className="mt-4 space-y-4">
              <Field label="Nouveau mot de passe" hint={`${MIN_PASSWORD_LENGTH} caractères minimum.`}>
                {({ invalid, ...control }) => (
                  <Input
                    {...control}
                    invalid={invalid}
                    type="password"
                    autoComplete="new-password"
                    autoFocus
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                )}
              </Field>
              <Field label="Confirmer le mot de passe" error={passwordError}>
                {({ invalid, ...control }) => (
                  <Input
                    {...control}
                    invalid={invalid}
                    type="password"
                    autoComplete="new-password"
                    value={passwordConfirm}
                    onChange={(event) => setPasswordConfirm(event.target.value)}
                  />
                )}
              </Field>
            </div>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" className="min-h-11 !py-0" onClick={closePasswordDialog} disabled={passwordSaving}>
                Annuler
              </Button>
              <Button type="submit" className="min-h-11 !py-0" disabled={passwordSaving}>
                {passwordSaving ? 'Mise à jour…' : 'Changer le mot de passe'}
              </Button>
            </div>
          </form>
        </div>
      ) : null}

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
