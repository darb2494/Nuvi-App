-- =============================================================================
-- MIGRACIÓN 021 — Feedback Bidireccional y Notificaciones In-App (Actualizada)
--   1. Columna feedback_profesional JSONB NULL en public.portal_diario_paciente
--   2. Política RLS UPDATE multi-tenant para profesionales autenticados
--   3. RPCs SECURITY DEFINER (sin abrir RLS al rol anon):
--      - fn_obtener_diario_paciente (devuelve feedback_profesional y feedback_no_leidos 14 días)
--      - fn_marcar_feedback_visto(p_token, p_fecha, p_pin)
--   4. NOTIFY pgrst, 'reload schema'
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

-- 1. COLUMNA feedback_profesional EN portal_diario_paciente -------------------
ALTER TABLE public.portal_diario_paciente
  ADD COLUMN IF NOT EXISTS feedback_profesional JSONB NULL;

COMMENT ON COLUMN public.portal_diario_paciente.feedback_profesional IS
  'Feedback de la nutricionista: { reaccion, mensaje, updated_at, visto_paciente }.';

-- 2. PERMITIR UPDATE A PROFESIONALES AUTENTICADOS DE SU TENANT ----------------
GRANT UPDATE (feedback_profesional) ON public.portal_diario_paciente TO authenticated;

DROP POLICY IF EXISTS "portal_diario_update_policy" ON public.portal_diario_paciente;
CREATE POLICY "portal_diario_update_policy" ON public.portal_diario_paciente
  FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- 3. RPC: OBTENER DIARIO (CON feedback_profesional Y feedback_no_leidos 14d) --
CREATE OR REPLACE FUNCTION public.fn_obtener_diario_paciente(
  p_token TEXT,
  p_fecha DATE,
  p_pin   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc       public.portal_accesos_paciente%ROWTYPE;
  v_row       public.portal_diario_paciente%ROWTYPE;
  v_no_leidos JSONB;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RETURN jsonb_build_object('error', 'enlace_invalido');
  END IF;

  SELECT * INTO v_acc
  FROM public.portal_accesos_paciente
  WHERE token = trim(p_token) AND activo = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'enlace_invalido');
  END IF;

  IF v_acc.pin_acceso IS NOT NULL AND v_acc.pin_acceso <> ''
     AND COALESCE(p_pin, '') <> v_acc.pin_acceso THEN
    RETURN jsonb_build_object('requires_pin', true);
  END IF;

  SELECT COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb) INTO v_no_leidos
  FROM (
    SELECT
      d.fecha,
      d.feedback_profesional->>'reaccion' AS reaccion,
      COALESCE(d.feedback_profesional->>'mensaje', '') AS mensaje,
      d.feedback_profesional->>'updated_at' AS updated_at
    FROM public.portal_diario_paciente d
    WHERE d.paciente_id = v_acc.paciente_id
      AND d.fecha >= (CURRENT_DATE - 14)
      AND d.feedback_profesional IS NOT NULL
      AND COALESCE((d.feedback_profesional->>'visto_paciente')::boolean, false) = false
  ) t;

  SELECT * INTO v_row
  FROM public.portal_diario_paciente
  WHERE paciente_id = v_acc.paciente_id
    AND fecha = COALESCE(p_fecha, CURRENT_DATE)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'fecha',                COALESCE(p_fecha, CURRENT_DATE),
      'comidas',              '[]'::jsonb,
      'agua_ml',              0,
      'checkin',              jsonb_build_object(
                                'energia',     NULL,
                                'saciedad',    NULL,
                                'digestion',   NULL,
                                'sueno_horas', NULL,
                                'ejercicio',   false,
                                'nota',        ''
                              ),
      'fotos_comidas',        '[]'::jsonb,
      'feedback_profesional', NULL,
      'feedback_no_leidos',   v_no_leidos,
      'updated_at',           NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'fecha',                v_row.fecha,
    'comidas',              COALESCE(v_row.comidas, '[]'::jsonb),
    'agua_ml',              COALESCE(v_row.agua_ml, 0),
    'checkin',              COALESCE(v_row.checkin, '{}'::jsonb),
    'fotos_comidas',        COALESCE(v_row.fotos_comidas, '[]'::jsonb),
    'feedback_profesional', v_row.feedback_profesional,
    'feedback_no_leidos',   v_no_leidos,
    'updated_at',           v_row.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_obtener_diario_paciente(TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_obtener_diario_paciente(TEXT, DATE, TEXT) TO anon, authenticated;

-- 4. RPC: MARCAR FEEDBACK COMO VISTO POR EL PACIENTE --------------------------
CREATE OR REPLACE FUNCTION public.fn_marcar_feedback_visto(
  p_token TEXT,
  p_fecha DATE,
  p_pin   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc public.portal_accesos_paciente%ROWTYPE;
BEGIN
  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RETURN jsonb_build_object('error', 'enlace_invalido');
  END IF;

  SELECT * INTO v_acc
  FROM public.portal_accesos_paciente
  WHERE token = trim(p_token) AND activo = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'enlace_invalido');
  END IF;

  IF v_acc.pin_acceso IS NOT NULL AND v_acc.pin_acceso <> ''
     AND COALESCE(p_pin, '') <> v_acc.pin_acceso THEN
    RETURN jsonb_build_object('requires_pin', true);
  END IF;

  UPDATE public.portal_diario_paciente
  SET feedback_profesional = jsonb_set(
        feedback_profesional,
        '{visto_paciente}',
        'true'::jsonb,
        true
      )
  WHERE paciente_id = v_acc.paciente_id
    AND fecha = p_fecha
    AND feedback_profesional IS NOT NULL;

  RETURN jsonb_build_object('ok', true, 'fecha', p_fecha);
END;
$$;

REVOKE ALL ON FUNCTION public.fn_marcar_feedback_visto(TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_marcar_feedback_visto(TEXT, DATE, TEXT) TO anon, authenticated;

-- 5. RECARGAR ESQUEMA DE POSTGREST --------------------------------------------
NOTIFY pgrst, 'reload schema';
