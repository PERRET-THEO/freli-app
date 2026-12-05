import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatRelative } from '../../lib/formatRelative'
import { REMINDER_DELAY_OPTIONS, type ReminderLogRow } from '../../lib/reminderSettings'
import {
  SMART_REMINDER_MAX_OPTIONS,
  TONE_OPTIONS,
  type SmartReminderTone,
} from '../../lib/smartReminders'
import { AI_CREDITS_EXHAUSTED_MESSAGE } from '../../lib/billing/entitlements'
import { describeSendWindow } from '../../lib/settingsDraft'
import { supabase } from '../../lib/supabase'
import { Field, SegmentedControl, Select, SwitchRow } from '../ui'
import { SettingsSection } from './SettingsSection'

type ReminderSettingsPanelProps = {
  agencyId: string | null
  enabled: boolean
  delayHours: number
  onEnabledChange: (value: boolean) => void
  onDelayChange: (hours: number) => void
  /** Change après chaque enregistrement pour recharger le compteur du mois. */
  reloadKey?: number
  /** L'option Modules IA est incluse dans l'abonnement. */
  aiAvailable: boolean
  aiEnabled: boolean
  onAiEnabledChange: (value: boolean) => void
  aiTone: SmartReminderTone
  aiAutoSend: boolean
  aiMaxPerProject: number
  aiSendHourStart: number
  aiSendHourEnd: number
  onAiToneChange: (tone: SmartReminderTone) => void
  onAiAutoSendChange: (value: boolean) => void
  onAiMaxChange: (value: number) => void
  onAiSendHourStartChange: (value: number) => void
  onAiSendHourEndChange: (value: number) => void
  /** Option IA active mais plus de crédits ce mois-ci. */
  creditsExhausted?: boolean
  subscriptionPath: string
}

function clientNameFromLog(log: ReminderLogRow): string {
  const rel = log.projects
  if (!rel) return 'Client'
  const row = Array.isArray(rel) ? rel[0] : rel
  return row?.client_name?.trim() || 'Client'
}

const hourLabel = (h: number) => `${String(h).padStart(2, '0')} h`

export function ReminderSettingsPanel({
  agencyId,
  enabled,
  delayHours,
  onEnabledChange,
  onDelayChange,
  reloadKey = 0,
  aiAvailable,
  aiEnabled,
  onAiEnabledChange,
  aiTone,
  aiAutoSend,
  aiMaxPerProject,
  aiSendHourStart,
  aiSendHourEnd,
  onAiToneChange,
  onAiAutoSendChange,
  onAiMaxChange,
  onAiSendHourStartChange,
  onAiSendHourEndChange,
  creditsExhausted = false,
  subscriptionPath,
}: ReminderSettingsPanelProps) {
  const [autoCountMonth, setAutoCountMonth] = useState(0)
  const [recentLogs, setRecentLogs] = useState<ReminderLogRow[]>([])

  useEffect(() => {
    if (!agencyId) return
    const load = async () => {
      const monthStart = new Date()
      monthStart.setDate(1)
      monthStart.setHours(0, 0, 0, 0)

      // Même filtre pour le compteur et la liste (relances automatiques du mois en cours).
      const { data: logs, count } = await supabase
        .from('project_reminder_logs')
        .select('id, project_id, recipient_email, sent_at, source, projects(client_name)', {
          count: 'exact',
        })
        .eq('agency_id', agencyId)
        .eq('source', 'auto')
        .neq('status', 'failed')
        .gte('sent_at', monthStart.toISOString())
        .order('sent_at', { ascending: false })
        .limit(50)

      setAutoCountMonth(count ?? 0)
      setRecentLogs((logs ?? []) as ReminderLogRow[])
    }
    void load()
  }, [agencyId, reloadKey])

  const aiActive = aiAvailable && aiEnabled

  return (
    <div className="space-y-4">
      <SettingsSection title="Quand relancer">
        <SwitchRow
          label="Relancer automatiquement"
          description={
            enabled
              ? 'Un email part quand la checklist d’un client n’avance plus. Vous pouvez aussi relancer à la main depuis chaque projet.'
              : 'Aucune relance automatique. Vous pouvez toujours relancer à la main depuis chaque projet.'
          }
          checked={enabled}
          onChange={onEnabledChange}
        />

        <fieldset disabled={!enabled} className="mt-5 space-y-5 border-t border-[var(--border)] pt-5 disabled:opacity-50">
          <legend className="sr-only">Rythme des relances</legend>
          <Field
            className="sm:max-w-xs"
            label="Relancer après"
            hint="Le même délai sépare ensuite deux relances."
          >
            {({ invalid, ...control }) => (
              <Select
                {...control}
                invalid={invalid}
                value={delayHours}
                onChange={(event) => onDelayChange(Number(event.target.value))}
              >
                {REMINDER_DELAY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>

          <div>
            <p id="reminder-max-label" className="mb-1.5 text-sm font-body font-medium text-[var(--ink-soft)]">
              Nombre maximum de relances par projet
            </p>
            <SegmentedControl
              aria-labelledby="reminder-max-label"
              options={SMART_REMINDER_MAX_OPTIONS.map((value) => ({ value, label: String(value) }))}
              value={aiMaxPerProject}
              onChange={onAiMaxChange}
              disabled={!enabled}
            />
            <p className="mt-1.5 text-xs font-body text-[var(--ink-muted)]">
              Si le client ne réagit toujours pas, Freli s’arrête et vous signale le projet.
            </p>
          </div>

          <div>
            <p id="reminder-hours-label" className="mb-1.5 text-sm font-body font-medium text-[var(--ink-soft)]">
              Heures d’envoi (heure de Paris)
            </p>
            <div className="flex flex-wrap items-center gap-2 text-sm font-body text-[var(--ink-soft)]">
              <span>Entre</span>
              <Select
                aria-label="Heure de début"
                aria-describedby="reminder-hours-hint"
                className="w-28"
                value={aiSendHourStart}
                onChange={(event) => onAiSendHourStartChange(Number(event.target.value))}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </Select>
              <span>et</span>
              <Select
                aria-label="Heure de fin"
                aria-describedby="reminder-hours-hint"
                className="w-28"
                value={aiSendHourEnd}
                onChange={(event) => onAiSendHourEndChange(Number(event.target.value))}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h + 1} value={h + 1}>
                    {hourLabel(h + 1)}
                  </option>
                ))}
              </Select>
            </div>
            <p id="reminder-hours-hint" className="mt-1.5 text-xs font-body text-[var(--ink-muted)]">
              {describeSendWindow(aiSendHourStart, aiSendHourEnd)} Valable pour les relances classiques et IA.
            </p>
          </div>
        </fieldset>
      </SettingsSection>

      <SettingsSection
        title="Contenu des relances"
        description="Par défaut, Freli envoie un message type. L’IA peut l’adapter à chaque client."
      >
        <SwitchRow
          label="Rédiger les relances avec l’IA"
          description={
            aiAvailable
              ? 'Le message tient compte de ce que le client a déjà fait : email ouvert, portail visité, étape bloquante. Le bouton « Relancer » de la fiche projet l’utilise aussi.'
              : 'Nécessite l’option Modules IA.'
          }
          checked={aiActive}
          onChange={onAiEnabledChange}
          disabled={!aiAvailable}
        >
          {!aiAvailable ? (
            <Link
              to={subscriptionPath}
              className="mt-1 inline-flex min-h-11 items-center text-sm font-body font-medium text-[var(--accent)] underline-offset-2 hover:underline"
            >
              Voir l’option Modules IA
            </Link>
          ) : null}
          {aiActive && creditsExhausted ? (
            <p role="status" className="mt-2 rounded-[var(--radius-sm)] bg-[var(--amber-soft)] px-3 py-2 text-sm font-body text-[var(--amber-ink)]">
              {AI_CREDITS_EXHAUSTED_MESSAGE}
            </p>
          ) : null}
        </SwitchRow>

        <fieldset disabled={!aiActive} className="mt-5 space-y-5 border-t border-[var(--border)] pt-5 disabled:opacity-50">
          <legend className="sr-only">Réglages de la rédaction par l’IA</legend>
          <div>
            <p id="reminder-tone-label" className="mb-1.5 text-sm font-body font-medium text-[var(--ink-soft)]">
              Ton
            </p>
            <SegmentedControl
              aria-labelledby="reminder-tone-label"
              options={TONE_OPTIONS}
              value={aiTone}
              onChange={onAiToneChange}
              disabled={!aiActive}
            />
          </div>
          <SwitchRow
            label="Envoyer sans relecture"
            description={
              aiAutoSend
                ? 'La première relance IA d’un projet attend votre validation (le message type part en attendant) ; les suivantes partent seules.'
                : 'Les relances automatiques partent avec le message type ; la version IA vous attend en brouillon sur la page du projet.'
            }
            checked={aiAutoSend}
            onChange={onAiAutoSendChange}
            disabled={!aiActive}
          />
        </fieldset>
      </SettingsSection>

      <details className="group rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--white)]">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-body text-[var(--ink-soft)] [&::-webkit-details-marker]:hidden">
          <span>
            <span className="font-medium text-[var(--ink)]">
              {autoCountMonth} relance{autoCountMonth !== 1 ? 's' : ''} automatique
              {autoCountMonth !== 1 ? 's' : ''}
            </span>{' '}
            envoyée{autoCountMonth !== 1 ? 's' : ''} ce mois-ci
            <span className="text-[var(--ink-muted)]"> · hors relances manuelles</span>
          </span>
          {recentLogs.length > 0 ? (
            <span className="text-sm font-medium text-[var(--accent)] group-open:hidden">Voir</span>
          ) : null}
        </summary>
        {recentLogs.length > 0 ? (
          <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
            {recentLogs.map((log) => {
              const content = (
                <>
                  <span className="font-medium text-[var(--ink)]">{clientNameFromLog(log)}</span>
                  <span className="text-[var(--ink-muted)]">{formatRelative(log.sent_at)}</span>
                </>
              )
              return (
                <li key={log.id}>
                  {log.project_id ? (
                    <Link
                      to={`/dashboard/project/${log.project_id}`}
                      className="flex min-h-11 items-center justify-between gap-2 px-4 text-sm font-body transition hover:bg-[var(--surface-warm)]"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="flex min-h-11 items-center justify-between gap-2 px-4 text-sm font-body">
                      {content}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        ) : null}
      </details>
    </div>
  )
}
