-- Lien de prise de rendez-vous par défaut de l'agence (Calendly, Cal.com…).
--
-- Une étape « Prise de rendez-vous » sans lien propre (config.scheduleUrl vide)
-- utilise ce lien au moment où le client ouvre son portail, comme le contrat
-- par défaut : changer de lien met à jour tous les projets en cours. Un lien
-- saisi dans l'étape reste prioritaire (surcharge pour ce projet).

-- ---------------------------------------------------------------------------
-- agencies.booking_url : https uniquement, 500 caractères maximum
-- ---------------------------------------------------------------------------
ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS booking_url text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'agencies_booking_url_https_check'
      AND conrelid = 'public.agencies'::regclass
  ) THEN
    ALTER TABLE public.agencies
      ADD CONSTRAINT agencies_booking_url_https_check
      CHECK (booking_url IS NULL OR (booking_url ~ '^https://' AND length(booking_url) <= 500));
  END IF;
END $$;

COMMENT ON COLUMN public.agencies.booking_url IS
  'Lien de rendez-vous par défaut (Calendly, Cal.com…) des étapes « Prise de rendez-vous » sans lien propre.';

-- Volontairement absent de la vue agency_portal_public (lisible par anon pour
-- toutes les agences) : le lien n'est exposé qu'au porteur d'un jeton projet,
-- via portal_load_by_token ci-dessous.

-- ---------------------------------------------------------------------------
-- portal_load_by_token : exposer project.agency_booking_url
-- Copie intégrale de la version de 202610192200_portal_welcome_and_placeholders.sql,
-- seuls ajouts : jointure agencies + clé 'agency_booking_url'.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portal_load_by_token(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_project record;
  v_items jsonb;
  v_branding jsonb;
BEGIN
  IF p_token IS NULL OR length(p_token) < 16 THEN
    RAISE EXCEPTION 'invalid_token' USING ERRCODE = 'P0001';
  END IF;

  SELECT
    p.id,
    p.name,
    p.client_name,
    p.client_email,
    p.status,
    p.agency_id,
    p.price,
    p.payment_status,
    p.stripe_checkout_url,
    p.payment_unlock_mode,
    p.payment_unlocked_at,
    p.amount_type,
    p.deposit_percent,
    p.last_payment_email_sent_at,
    c.first_name AS client_first_name,
    c.company_name AS client_company_name,
    a.booking_url AS agency_booking_url
  INTO v_project
  FROM public.projects p
  LEFT JOIN public.clients c ON c.id = p.client_id
  LEFT JOIN public.agencies a ON a.id = p.agency_id
  WHERE p.token = p_token
  LIMIT 1;

  IF v_project.id IS NULL THEN
    RAISE EXCEPTION 'project_not_found' USING ERRCODE = 'P0001';
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(i)::jsonb ORDER BY i.order_index), '[]'::jsonb)
  INTO v_items
  FROM (
    SELECT
      ci.id,
      ci.label,
      ci.type,
      ci.completed,
      ci.required,
      CASE
        WHEN ci.type = 'credentials' THEN
          CASE
            WHEN ci.value IN ('submitted', 'cleared') THEN ci.value
            ELSE NULL
          END
        ELSE ci.value
      END AS value,
      ci.order_index,
      ci.review_status,
      ci.review_note,
      ci.config
    FROM public.checklist_items ci
    WHERE ci.project_id = v_project.id
    ORDER BY ci.order_index ASC
  ) i;

  SELECT to_jsonb(b)
  INTO v_branding
  FROM public.agency_portal_public b
  WHERE b.id = v_project.agency_id;

  RETURN jsonb_build_object(
    'project', jsonb_build_object(
      'id', v_project.id,
      'name', v_project.name,
      'client_name', v_project.client_name,
      'client_email', v_project.client_email,
      'client_first_name', v_project.client_first_name,
      'client_company_name', v_project.client_company_name,
      'status', v_project.status,
      'agency_id', v_project.agency_id,
      'price', v_project.price,
      'payment_status', v_project.payment_status,
      'stripe_checkout_url', v_project.stripe_checkout_url,
      'payment_unlock_mode', v_project.payment_unlock_mode,
      'payment_unlocked_at', v_project.payment_unlocked_at,
      'amount_type', v_project.amount_type,
      'deposit_percent', v_project.deposit_percent,
      'last_payment_email_sent_at', v_project.last_payment_email_sent_at,
      'agency_booking_url', v_project.agency_booking_url
    ),
    'items', v_items,
    'branding', COALESCE(v_branding, 'null'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.portal_load_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portal_load_by_token(text) TO anon;
GRANT EXECUTE ON FUNCTION public.portal_load_by_token(text) TO service_role;
