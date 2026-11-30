-- Allège la charge disque de la base (plan gratuit, instance Nano).
--
-- Constat (30/11/2026) : 3 jobs pg_cron tournaient chaque minute
-- (4 320 passages/jour), chacun écrivant 4 à 5 fois dans cron.job_run_details,
-- et expire-stale-checkouts appelait une Edge Function chaque minute alors que
-- sa file est vide depuis le 18/10. L'historique cron n'était jamais purgé
-- (142 000 lignes, 51 Mo sur 75 Mo de base). Résultat : budget Disk IO épuisé,
-- base bridée pendant des heures (« job startup timeout », HTTP 522), mails
-- d'alerte Supabase et échecs du workflow GitHub « Retry pending invites ».
--
-- Ce qui change (comportement identique pour l'app) :
--   * un seul job par minute « freli-maintenance-minutely » qui fait le travail
--     des 3 anciens jobs, avec la même fréquence et les mêmes seuils ;
--   * les Edge Functions ne sont appelées QUE s'il y a quelque chose à traiter ;
--   * la relance des invitations en attente (ex-workflow GitHub toutes les 10 min,
--     exécuté en pratique 2 à 4 fois par jour) passe ici, toutes les minutes,
--     avec exactement les conditions de retry-pending-invites ;
--   * purge quotidienne de l'historique pg_cron (> 3 jours).

CREATE OR REPLACE FUNCTION public.run_minutely_maintenance()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_secret text;
  v_has_checkouts boolean;
  v_has_invites boolean;
BEGIN
  -- 1. Extractions IA bloquées en processing > 2 min (ex-job 5).
  BEGIN
    PERFORM public.finalize_stale_processing_extractions();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'finalize_stale_processing_extractions: %', SQLERRM;
  END;

  -- 2. Relances IA bloquées en generating > 5 min (ex-job 6).
  BEGIN
    PERFORM public.finalize_stale_generating_reminders();
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'finalize_stale_generating_reminders: %', SQLERRM;
  END;

  -- 3. Appels HTTP seulement s'il y a du travail (même filtre que les fonctions).
  SELECT EXISTS (
    SELECT 1 FROM public.stripe_checkout_expire_queue
    WHERE processed_at IS NULL AND attempts < 5
  ) INTO v_has_checkouts;

  SELECT EXISTS (
    SELECT 1 FROM public.projects
    WHERE invite_status = 'pending'
      AND created_at < now() - interval '5 minutes'
      AND (
        coalesce(invite_attempts, 0) >= 2
        OR invite_last_attempt_at IS NULL
        OR invite_last_attempt_at < now() - interval '5 minutes'
      )
  ) INTO v_has_invites;

  IF NOT (v_has_checkouts OR v_has_invites) THEN
    RETURN;
  END IF;

  SELECT value INTO v_secret
  FROM public.app_internal_secrets
  WHERE key = 'cron_shared'
  LIMIT 1;

  IF v_has_checkouts THEN
    PERFORM net.http_post(
      url := 'https://xxghfeshnihagvahmmpr.supabase.co/functions/v1/expire-stale-checkouts',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
      body := '{}'::jsonb
    );
  END IF;

  IF v_has_invites THEN
    PERFORM net.http_post(
      url := 'https://xxghfeshnihagvahmmpr.supabase.co/functions/v1/retry-pending-invites',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', v_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  END IF;
END;
$$;

COMMENT ON FUNCTION public.run_minutely_maintenance() IS
  'Job minute unique : finalise extractions/relances bloquées, expire les Checkouts en file et relance les invitations en attente (HTTP seulement si nécessaire).';

REVOKE ALL ON FUNCTION public.run_minutely_maintenance() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.run_minutely_maintenance() FROM anon;
REVOKE ALL ON FUNCTION public.run_minutely_maintenance() FROM authenticated;
GRANT EXECUTE ON FUNCTION public.run_minutely_maintenance() TO service_role;

DO $$
DECLARE
  v_name text;
BEGIN
  FOREACH v_name IN ARRAY ARRAY[
    'expire-stale-stripe-checkouts',
    'finalize-stale-processing-extractions',
    'finalize-stale-generating-reminders',
    'freli-maintenance-minutely',
    'purge-cron-history-daily'
  ] LOOP
    IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = v_name) THEN
      PERFORM cron.unschedule(v_name);
    END IF;
  END LOOP;
END $$;

SELECT cron.schedule(
  'freli-maintenance-minutely',
  '* * * * *',
  $$SELECT public.run_minutely_maintenance()$$
);

-- Purge quotidienne de l'historique pg_cron (recommandation Supabase).
SELECT cron.schedule(
  'purge-cron-history-daily',
  '17 3 * * *',
  $$DELETE FROM cron.job_run_details WHERE start_time < now() - interval '3 days'$$
);

-- Purge initiale de l'historique existant : faite hors migration, par lots
-- (≈ 140 000 lignes), pour ne pas risquer un statement timeout qui annulerait
-- toute la migration sur une base déjà bridée. Ensuite le job quotidien suffit.
