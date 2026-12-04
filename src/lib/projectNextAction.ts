import { telHref } from './contactLinks'
import { formatBottleneckAge } from './projectBottleneck'

/**
 * « Prochaine action » d'une fiche projet : une phrase et au plus un bouton principal.
 * Même ordre de priorité que « À faire aujourd'hui » sur le tableau de bord.
 */
export type NextActionInput = {
  status: 'pending' | 'in_progress' | 'completed'
  derivedStatus?: string | null
  clientName: string
  clientEmail: string
  clientPhone: string | null
  inviteStatus: 'pending' | 'sent' | 'failed' | null
  paymentFailed: boolean
  /** Éléments transmis par le client qui attendent la validation du freelance. */
  awaiting: { count: number; firstLabel: string | null; firstItemId: string | null; since: string | null }
  pendingExtractions: number
  draftReminders: number
  unreachable: boolean
  consecutiveAutoReminders: number
  totalCount: number
  allSettled: boolean
  /** Prochaine étape attendue du client. */
  clientNext: { label: string; since: string | null; late: boolean; rejected?: boolean } | null
}

export type NextActionKind =
  | 'payment'
  | 'resend_invite'
  | 'review'
  | 'extraction'
  | 'reminder_draft'
  | 'call'
  | 'email'
  | 'send_reminder'
  | 'reset_cap'

export type NextActionButton = {
  kind: NextActionKind
  label: string
  /** Lien `tel:` ou `mailto:`. */
  href?: string
  /** Id de l'élément de la page à afficher. */
  targetId?: string
}

export type NextAction = {
  tone: 'danger' | 'accent' | 'late' | 'neutral' | 'done'
  message: string
  action: NextActionButton | null
  secondary: NextActionButton | null
}

/** Guillemets français avec espaces insécables : « » ne se retrouve jamais seul en début de ligne. */
function quote(text: string): string {
  return `«\u00a0${text}\u00a0»`
}

function plural(count: number, one: string, many: string): string {
  return count > 1 ? many : one
}

export function projectNextAction(input: NextActionInput, now: number = Date.now()): NextAction {
  const none = { action: null, secondary: null }

  if (input.status === 'completed') {
    return { tone: 'done', message: 'Onboarding terminé : toutes les étapes sont validées.', ...none }
  }
  if (input.paymentFailed) {
    return {
      tone: 'danger',
      message: 'Le paiement du client a échoué.',
      action: { kind: 'payment', label: 'Voir le paiement', targetId: 'project-payment' },
      secondary: null,
    }
  }
  if (input.inviteStatus === 'failed') {
    return {
      tone: 'danger',
      message: `L’invitation n’a pas pu être envoyée à ${input.clientEmail}.`,
      action: { kind: 'resend_invite', label: 'Renvoyer l’invitation' },
      secondary: null,
    }
  }
  if (input.inviteStatus === 'pending' && input.derivedStatus !== 'draft') {
    return {
      tone: 'danger',
      message: 'L’invitation n’est pas encore partie.',
      action: { kind: 'resend_invite', label: 'Envoyer l’invitation' },
      secondary: null,
    }
  }
  if (input.awaiting.count > 0) {
    const label = input.awaiting.firstLabel ? quote(input.awaiting.firstLabel) : 'Un élément'
    const age = input.awaiting.since ? formatBottleneckAge(input.awaiting.since, now) : ''
    return {
      tone: 'accent',
      message:
        input.awaiting.count > 1
          ? `${input.awaiting.count} éléments transmis attendent votre validation, dont ${label}.`
          : `${label} attend votre validation${age ? ` depuis ${age}` : ''}.`,
      action: {
        kind: 'review',
        label: 'Valider',
        targetId: input.awaiting.firstItemId ? `checklist-item-${input.awaiting.firstItemId}` : 'project-checklist',
      },
      secondary: null,
    }
  }
  if (input.pendingExtractions > 0) {
    return {
      tone: 'accent',
      message: `${input.pendingExtractions} ${plural(input.pendingExtractions, 'document a', 'documents ont')} des données extraites à vérifier.`,
      action: { kind: 'extraction', label: 'Vérifier', targetId: 'project-extractions' },
      secondary: null,
    }
  }
  if (input.draftReminders > 0) {
    return {
      tone: 'accent',
      message:
        input.draftReminders > 1
          ? `${input.draftReminders} relances IA sont prêtes : relisez-les avant envoi.`
          : 'Une relance IA est prête : relisez-la avant envoi.',
      action: { kind: 'reminder_draft', label: 'Relire', targetId: 'project-reminders' },
      secondary: null,
    }
  }
  if (input.unreachable) {
    const count = input.consecutiveAutoReminders
    return {
      tone: 'late',
      message: `${input.clientName} ne répond plus${count > 1 ? ` après ${count} relances` : ''} : les relances automatiques sont suspendues.`,
      action: input.clientPhone
        ? { kind: 'call', label: 'Appeler', href: telHref(input.clientPhone) }
        : { kind: 'email', label: 'Écrire au client', href: `mailto:${input.clientEmail}` },
      secondary: { kind: 'reset_cap', label: 'J’ai contacté le client' },
    }
  }
  if (input.totalCount === 0) {
    return { tone: 'neutral', message: 'La checklist est vide : rien n’est demandé au client.', ...none }
  }
  if (input.allSettled || !input.clientNext) {
    return { tone: 'done', message: 'Toutes les étapes sont validées.', ...none }
  }

  const verb = input.clientNext.rejected ? 'corriger' : 'envoyer'
  if (input.clientNext.late || input.derivedStatus === 'stalled') {
    const age = input.clientNext.since ? formatBottleneckAge(input.clientNext.since, now) : ''
    return {
      tone: 'late',
      message: input.clientNext.rejected
        ? `${input.clientName} n’a pas corrigé ${quote(input.clientNext.label)}${age ? ` depuis ${age}` : ''}.`
        : `${input.clientName} n’a pas envoyé ${quote(input.clientNext.label)}${age ? ` depuis ${age}` : ''}.`,
      action: { kind: 'send_reminder', label: 'Relancer' },
      secondary: null,
    }
  }
  return {
    tone: 'neutral',
    message: `Rien à faire pour l’instant : ${input.clientName} doit ${verb} ${quote(input.clientNext.label)}.`,
    ...none,
  }
}
