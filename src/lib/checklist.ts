import {
  toStoredCondition,
  validateConditions,
  type VisibilityCondition,
} from './checklistConditions'
import { buildPendingTemplateContractValue } from './contractSignatureValue'
import {
  isValidHttpUrl,
  normalizePlaceholderInput,
  normalizeUrl,
  type ChecklistItemConfig,
} from './checklistFields'
import { formatEuro } from './payments'
import { isFreliPortalUrl } from './scheduleEmbed'

export type ChecklistItemType =
  | 'text'
  | 'file'
  | 'signature'
  | 'email'
  | 'phone'
  | 'url'
  | 'choice'
  | 'payment'
  | 'schedule'
  | 'credentials'

export type ContractSource = 'existing' | 'ai_generate' | 'default'

export type DraftChecklistItem = {
  id: string
  label: string
  type: ChecklistItemType
  contractTemplateId?: string | null
  contractSource?: ContractSource
  contractBrief?: string
  choiceOptions?: string[]
  scheduleUrl?: string
  /** Texte indicatif / aide (portail), optionnel. */
  placeholder?: string
  /** Efface le ciphertext à la validation agence. */
  eraseSecretOnApprove?: boolean
  /** Affiche l'étape uniquement si la condition est remplie. */
  visibleWhen?: VisibilityCondition | null
}

export const CHECKLIST_TYPE_LABELS: Record<ChecklistItemType, string> = {
  text: 'Texte',
  file: 'Fichier',
  signature: 'Contrat à signer',
  email: 'Email',
  phone: 'Téléphone',
  url: 'Lien / URL',
  choice: 'Choix dans une liste',
  payment: 'Paiement',
  schedule: 'Prise de rendez-vous',
  credentials: 'Identifiants / Secret',
}

export const CHECKLIST_TYPE_OPTIONS: { value: ChecklistItemType; label: string }[] = (
  [
    'text',
    'email',
    'phone',
    'url',
    'choice',
    'file',
    'signature',
    'payment',
    'schedule',
    'credentials',
  ] as ChecklistItemType[]
).map((value) => ({ value, label: CHECKLIST_TYPE_LABELS[value] }))

export type BuiltinTemplateKey =
  | 'website'
  | 'mobile'
  | 'branding'
  | 'ecommerce'
  | 'consulting'
  | 'photoVideo'
  | 'general'

type TemplateItemSeed = {
  label: string
  type: ChecklistItemType
  placeholder?: string
}

/** Placeholders spécifiques aux libellés des modèles builtins (et migration legacy). */
export const BUILTIN_LABEL_PLACEHOLDERS: Record<string, string> = {
  Brief: 'Décrivez votre projet, vos objectifs…',
  'Brief technique': 'Décrivez le besoin technique, stack et contraintes…',
  'Brief créatif': 'Décrivez l’ambiance, les références et le message…',
  'Brief détaillé': 'Décrivez votre projet, vos objectifs…',
  'Formulaire de brief rempli': 'Résumez les réponses clés du brief…',
  'Contenu pages': 'Listez les pages souhaitées et leur contenu…',
  'Nom de domaine actuel': 'exemple.fr',
  Spécifications: 'Listez les fonctionnalités et contraintes…',
  'Formats souhaités': 'Ex. logo SVG, charte PDF, déclinaisons…',
  'Objectifs de la mission': 'Quels résultats attendez-vous ?',
  'Interlocuteur principal': 'Prénom Nom',
  'Moyens de paiement souhaités': 'Ex. CB, virement, PayPal…',
  'Lieu & date de tournage': 'Ville, adresse, date et créneau…',
}

export const BUILTIN_TEMPLATES: Record<
  BuiltinTemplateKey,
  { label: string; items: TemplateItemSeed[] }
> = {
  website: {
    label: 'Site web',
    items: [
      { label: 'Brief', type: 'text', placeholder: BUILTIN_LABEL_PLACEHOLDERS.Brief },
      { label: 'Logo', type: 'file' },
      {
        label: 'Nom de domaine actuel',
        type: 'url',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Nom de domaine actuel'],
      },
      { label: 'Accès hébergeur', type: 'credentials' },
      { label: 'Contrat', type: 'signature' },
      {
        label: 'Contenu pages',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Contenu pages'],
      },
    ],
  },
  mobile: {
    label: 'Application mobile',
    items: [
      {
        label: 'Brief technique',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Brief technique'],
      },
      { label: 'Charte UI', type: 'file' },
      { label: 'Comptes stores', type: 'credentials' },
      { label: 'Contrat', type: 'signature' },
      {
        label: 'Spécifications',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS.Spécifications,
      },
    ],
  },
  branding: {
    label: 'Identité visuelle',
    items: [
      {
        label: 'Brief créatif',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Brief créatif'],
      },
      { label: 'Références visuelles', type: 'file' },
      { label: 'Contrat', type: 'signature' },
      {
        label: 'Formats souhaités',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Formats souhaités'],
      },
    ],
  },
  ecommerce: {
    label: 'E-commerce',
    items: [
      { label: 'Catalogue produits', type: 'file' },
      { label: 'Logo & charte', type: 'file' },
      { label: 'Accès plateforme (Shopify, etc.)', type: 'credentials' },
      {
        label: 'Moyens de paiement souhaités',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Moyens de paiement souhaités'],
      },
      { label: 'Contrat', type: 'signature' },
    ],
  },
  consulting: {
    label: 'Conseil / Prestation',
    items: [
      { label: 'Cahier des charges', type: 'file' },
      {
        label: 'Objectifs de la mission',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Objectifs de la mission'],
      },
      { label: 'Devis validé', type: 'signature' },
      {
        label: 'Interlocuteur principal',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Interlocuteur principal'],
      },
      { label: 'Email de l’interlocuteur', type: 'email' },
      { label: 'Téléphone de l’interlocuteur', type: 'phone' },
    ],
  },
  photoVideo: {
    label: 'Photo / Vidéo',
    items: [
      {
        label: 'Brief créatif',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Brief créatif'],
      },
      { label: 'Références / moodboard', type: 'file' },
      {
        label: 'Lieu & date de tournage',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Lieu & date de tournage'],
      },
      { label: 'Autorisation de droit à l\u2019image', type: 'signature' },
    ],
  },
  general: {
    label: 'Général',
    items: [
      {
        label: 'Formulaire de brief rempli',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Formulaire de brief rempli'],
      },
      { label: 'Logo & charte graphique', type: 'file' },
      { label: 'Contrat signé', type: 'signature' },
      {
        label: 'Brief détaillé',
        type: 'text',
        placeholder: BUILTIN_LABEL_PLACEHOLDERS['Brief détaillé'],
      },
    ],
  },
}

type DraftOverrides = Partial<
  Pick<
    DraftChecklistItem,
    | 'contractSource'
    | 'contractTemplateId'
    | 'contractBrief'
    | 'choiceOptions'
    | 'scheduleUrl'
    | 'placeholder'
    | 'eraseSecretOnApprove'
    | 'visibleWhen'
  >
>

export function createDraftItem(
  label: string,
  type: ChecklistItemType = 'text',
  overrides?: DraftOverrides,
): DraftChecklistItem {
  const base: DraftChecklistItem = {
    id: crypto.randomUUID(),
    label,
    type,
    contractTemplateId: null,
  }
  if (type === 'signature') {
    base.contractSource = overrides?.contractSource ?? 'default'
    base.contractTemplateId = overrides?.contractTemplateId ?? null
    base.contractBrief = overrides?.contractBrief ?? ''
  }
  if (type === 'choice') {
    base.choiceOptions = overrides?.choiceOptions ?? []
  }
  if (type === 'schedule') {
    base.scheduleUrl = overrides?.scheduleUrl ?? ''
  }
  if (type === 'credentials') {
    base.eraseSecretOnApprove = overrides?.eraseSecretOnApprove ?? false
  }
  return { ...base, ...overrides }
}

export function buildItemsFromSeeds(seeds: TemplateItemSeed[]): DraftChecklistItem[] {
  return seeds.map((seed) => {
    const placeholder =
      seed.placeholder ?? BUILTIN_LABEL_PLACEHOLDERS[seed.label]
    const overrides: DraftOverrides =
      seed.type === 'signature'
        ? { contractSource: 'default', ...(placeholder ? { placeholder } : {}) }
        : placeholder
          ? { placeholder }
          : {}
    return createDraftItem(seed.label, seed.type, overrides)
  })
}

export function duplicateItem(item: DraftChecklistItem): DraftChecklistItem {
  return { ...item, id: crypto.randomUUID() }
}

export function moveItem(
  items: DraftChecklistItem[],
  id: string,
  direction: 'up' | 'down',
): DraftChecklistItem[] {
  const index = items.findIndex((item) => item.id === id)
  if (index === -1) return items
  const target = direction === 'up' ? index - 1 : index + 1
  if (target < 0 || target >= items.length) return items
  const next = [...items]
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

export function hasAiGenerateItems(items: DraftChecklistItem[]): boolean {
  return items.some((item) => item.type === 'signature' && item.contractSource === 'ai_generate')
}

export function countAiGenerateItems(items: DraftChecklistItem[]): number {
  return items.filter((item) => item.type === 'signature' && item.contractSource === 'ai_generate').length
}

export function buildDefaultContractBrief(clientName: string, priceEur?: number | null): string {
  const parts: string[] = []
  if (clientName.trim()) {
    parts.push(`Prestation pour ${clientName.trim()}.`)
  }
  if (priceEur && priceEur > 0) {
    parts.push(`Montant : ${formatEuro(priceEur)} HT.`)
  }
  parts.push('Modalités de paiement à 30 jours. Clause de confidentialité standard.')
  return parts.join(' ')
}

const ONBOARDING_TYPE_HINTS: Record<Exclude<ChecklistItemType, 'signature'>, string> = {
  text: 'texte à fournir',
  file: 'fichier à fournir',
  email: 'email à fournir',
  phone: 'téléphone à fournir',
  url: 'lien à fournir',
  choice: 'choix à faire',
  payment: 'paiement à régler',
  schedule: 'rendez-vous à planifier',
  credentials: 'identifiants à transmettre (chiffrés)',
}

export function getChecklistContextLines(items: DraftChecklistItem[]): string[] {
  return items
    .filter((item) => item.type !== 'signature')
    .map(
      (item) =>
        `- ${item.label.trim()} (${ONBOARDING_TYPE_HINTS[item.type as Exclude<ChecklistItemType, 'signature'>]})`,
    )
}

export function buildContractBriefFromProject(
  items: DraftChecklistItem[],
  clientName: string,
  priceEur: number | null | undefined,
  manualBrief: string,
): string {
  const parts: string[] = []
  if (clientName.trim()) {
    parts.push(`Prestation pour ${clientName.trim()}.`)
  }
  if (priceEur && priceEur > 0) {
    parts.push(`Montant : ${formatEuro(priceEur)} HT.`)
  }
  if (manualBrief.trim()) {
    parts.push('')
    parts.push("Brief de l'agence :")
    parts.push(manualBrief.trim())
  }
  const contextLines = getChecklistContextLines(items)
  if (contextLines.length > 0) {
    parts.push('')
    parts.push('Éléments couverts par l\u2019onboarding client :')
    parts.push(...contextLines)
  }
  return parts.join('\n')
}

export type ContractGenerationContext = {
  brief: string
  checklistHash: string
}

function simpleHash(input: string): string {
  let hash = 0
  for (let i = 0; i < input.length; i += 1) {
    hash = (Math.imul(31, hash) + input.charCodeAt(i)) | 0
  }
  return String(hash)
}

/** Empreinte stable : items onboarding + prix + brief manuel. */
export function hashChecklistContext(
  items: DraftChecklistItem[],
  priceEur: number | null | undefined,
  manualBrief: string,
): string {
  const onboarding = items
    .filter((item) => item.type !== 'signature')
    .map((item) => `${item.type}:${item.label.trim()}`)
    .join('|')
  return simpleHash(`${onboarding}::${priceEur ?? ''}::${manualBrief.trim()}`)
}

export function buildContractGenerationContext(
  items: DraftChecklistItem[],
  clientName: string,
  priceEur: number | null | undefined,
  manualBrief: string,
): ContractGenerationContext {
  return {
    brief: buildContractBriefFromProject(items, clientName, priceEur, manualBrief),
    checklistHash: hashChecklistContext(items, priceEur, manualBrief),
  }
}

export function isGenerationContextStale(
  current: ContractGenerationContext,
  last: ContractGenerationContext | null,
): boolean {
  if (!last) return false
  return current.checklistHash !== last.checklistHash || current.brief !== last.brief
}

export function getAiSignatureItem(items: DraftChecklistItem[]): DraftChecklistItem | null {
  return items.find((item) => item.type === 'signature' && item.contractSource === 'ai_generate') ?? null
}

export function updateAiSignatureBrief(
  items: DraftChecklistItem[],
  brief: string,
): DraftChecklistItem[] {
  return items.map((item) =>
    item.type === 'signature' && item.contractSource === 'ai_generate'
      ? { ...item, contractBrief: brief }
      : item,
  )
}

type ValidateChecklistOptions = {
  hasDefaultContract?: boolean
  /**
   * L'agence a enregistré un lien de rendez-vous par défaut : une étape
   * « Prise de rendez-vous » sans lien propre l'utilisera dans le portail.
   */
  hasDefaultScheduleUrl?: boolean
  aiContractsEnabled?: boolean
  /** Prix du projet : requis pour qu'une étape « Paiement » ait un montant. */
  priceEur?: number | null
  /**
   * Un modèle réutilisable n'a pas de prix : le montant est contrôlé à la
   * création du projet, pas à l'enregistrement du modèle.
   */
  context?: 'project' | 'template'
}

/** Returns an error message if the checklist is invalid, otherwise null. */
export function validateChecklist(
  items: DraftChecklistItem[],
  options: ValidateChecklistOptions = {},
): string | null {
  const {
    hasDefaultContract = false,
    hasDefaultScheduleUrl = false,
    aiContractsEnabled = false,
    priceEur = null,
    context = 'project',
  } = options

  if (!items.length) return 'Ajoutez au moins un item de checklist.'
  if (items.some((item) => !item.label.trim())) {
    return 'Chaque item doit avoir un libellé.'
  }

  const aiCount = countAiGenerateItems(items)
  if (aiCount > 1) {
    return 'Un seul contrat généré par IA est autorisé par projet pour le moment.'
  }

  const paymentCount = items.filter((item) => item.type === 'payment').length
  if (paymentCount > 1) {
    return 'Une seule étape de paiement par projet.'
  }
  if (paymentCount === 1 && context === 'project' && (!priceEur || priceEur <= 0)) {
    return 'Renseignez un prix pour utiliser une étape de paiement.'
  }

  for (const item of items) {
    if (item.type === 'choice') {
      const options = (item.choiceOptions ?? []).filter((option) => option.trim())
      if (options.length < 2) {
        return `L'item « ${item.label.trim()} » doit proposer au moins deux options.`
      }
    }

    if (item.type === 'schedule') {
      const scheduleUrl = item.scheduleUrl ?? ''
      if (!scheduleUrl.trim()) {
        // Lien vide = lien par défaut de l'agence, résolu à l'affichage du portail.
        // Un modèle ne fige pas d'URL ; un projet exige qu'un défaut existe.
        if (context === 'template' || hasDefaultScheduleUrl) continue
        return `L'item « ${item.label.trim()} » : ajoutez un lien de réservation, ou enregistrez votre lien par défaut dans Paramètres › Profil de l’agence.`
      }
      if (isFreliPortalUrl(scheduleUrl)) {
        return `L'item « ${item.label.trim()} » : collez un lien Calendly ou Cal.com, pas le lien du portail Freli.`
      }
      if (!isValidHttpUrl(scheduleUrl)) {
        return `L'item « ${item.label.trim()} » nécessite un lien de réservation valide.`
      }
    }

    if (item.type !== 'signature') continue

    const source = item.contractSource ?? 'default'

    if (source === 'existing' && !item.contractTemplateId) {
      return `L'item « ${item.label.trim()} » nécessite un modèle de contrat.`
    }

    if (source === 'ai_generate') {
      if (!aiContractsEnabled) {
        return 'Activez la génération de contrats dans Paramètres › Modules IA.'
      }
      if (!item.contractBrief?.trim() || item.contractBrief.trim().length < 20) {
        return `Le brief du contrat pour « ${item.label.trim()} » doit contenir au moins 20 caractères.`
      }
    }

    if (source === 'default' && !hasDefaultContract && !item.contractTemplateId) {
      return 'Aucun modèle par défaut défini. Choisissez un modèle existant ou générez un contrat avec l\u2019IA.'
    }
  }

  return validateConditions(items)
}

export function buildChecklistItemValue(item: DraftChecklistItem): string | null {
  if (item.type !== 'signature') return null
  if (item.contractSource === 'ai_generate') {
    return JSON.stringify({ status: 'pending_generation' })
  }
  if (item.contractTemplateId) {
    return buildPendingTemplateContractValue(item.contractTemplateId)
  }
  return null
}

/**
 * Sérialise la configuration d'une étape vers la colonne `config` (JSONB).
 * `siblings` sert à convertir la condition d'affichage en position source.
 */
export function buildChecklistItemConfig(
  item: DraftChecklistItem,
  siblings: DraftChecklistItem[] = [],
): ChecklistItemConfig | null {
  const config: ChecklistItemConfig = {}

  if (item.type === 'choice') {
    const choiceOptions = (item.choiceOptions ?? [])
      .map((option) => option.trim())
      .filter(Boolean)
    if (choiceOptions.length) config.choiceOptions = choiceOptions
  }

  if (item.type === 'schedule') {
    const scheduleUrl = normalizeUrl(item.scheduleUrl ?? '')
    if (scheduleUrl) config.scheduleUrl = scheduleUrl
  }

  if (item.type === 'credentials' && item.eraseSecretOnApprove) {
    config.eraseSecretOnApprove = true
  }

  const placeholder = normalizePlaceholderInput(item.placeholder ?? '')
  if (placeholder) config.placeholder = placeholder

  const visibleWhen = toStoredCondition(item, siblings)
  if (visibleWhen) config.visibleWhen = visibleWhen

  return Object.keys(config).length ? config : null
}

/** Relit la colonne `config` vers les champs de brouillon correspondants. */
export function readChecklistItemConfig(
  type: ChecklistItemType,
  config: ChecklistItemConfig | null | undefined,
): Pick<
  DraftChecklistItem,
  'choiceOptions' | 'scheduleUrl' | 'eraseSecretOnApprove' | 'placeholder'
> {
  const withPlaceholder = (
    base: Pick<DraftChecklistItem, 'choiceOptions' | 'scheduleUrl' | 'eraseSecretOnApprove'>,
  ) => {
    const placeholder = config?.placeholder?.trim()
    return placeholder ? { ...base, placeholder } : base
  }

  if (type === 'choice') {
    return withPlaceholder({ choiceOptions: config?.choiceOptions ?? [] })
  }
  if (type === 'schedule') {
    return withPlaceholder({ scheduleUrl: config?.scheduleUrl ?? '' })
  }
  if (type === 'credentials') {
    return withPlaceholder({
      eraseSecretOnApprove: Boolean(config?.eraseSecretOnApprove),
    })
  }
  const placeholder = config?.placeholder?.trim()
  return placeholder ? { placeholder } : {}
}
