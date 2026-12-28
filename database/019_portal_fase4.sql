-- =============================================================================
-- MIGRACIÓN 019 — Portal del Paciente · FASE 4
--   1. Columna fotos_comidas en public.portal_diario_paciente
--   2. Tabla public.portal_peso_casa (auto-registro de peso en casa)
--   3. RPCs SECURITY DEFINER actualizadas/nuevas (sin abrir RLS al rol anon):
--      - fn_obtener_diario_paciente (devuelve fotos_comidas)
--      - fn_guardar_diario_paciente (acepta p_fotos_comidas opcional)
--      - fn_obtener_pesos_casa
--      - fn_guardar_peso_casa
-- Nota de esquema:
--   - Los pacientes residen en public.profiles(id) (UUID)
--   - tenant_id es UUID -> public.tenants(id)
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

-- 1. COLUMNA fotos_comidas EN portal_diario_paciente --------------------------
ALTER TABLE public.portal_diario_paciente
  ADD COLUMN IF NOT EXISTS fotos_comidas JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 2. TABLA DE AUTO-REGISTRO DE PESO EN CASA -----------------------------------
CREATE TABLE IF NOT EXISTS public.portal_peso_casa (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  paciente_id UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  fecha       DATE        NOT NULL,
  peso_kg     NUMERIC     NOT NULL CHECK (peso_kg > 0 AND peso_kg < 500),
  nota        TEXT        NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT portal_peso_casa_unique UNIQUE (paciente_id, fecha)
);

COMMENT ON TABLE public.portal_peso_casa IS 'Auto-registros de peso en casa desde el Portal del Paciente (separados de mediciones oficiales ISAK).';

CREATE INDEX IF NOT EXISTS idx_portal_peso_casa_paciente_fecha
  ON public.portal_peso_casa(paciente_id, fecha DESC);

CREATE INDEX IF NOT EXISTS idx_portal_peso_casa_tenant
  ON public.portal_peso_casa(tenant_id);

ALTER TABLE public.portal_peso_casa ENABLE ROW LEVEL SECURITY;

-- Ningún acceso directo para anon. Solo profesionales autenticados de su tenant leen.
REVOKE ALL ON public.portal_peso_casa FROM anon;
GRANT SELECT ON public.portal_peso_casa TO authenticated;

DROP POLICY IF EXISTS "portal_peso_casa_select_policy" ON public.portal_peso_casa;
CREATE POLICY "portal_peso_casa_select_policy" ON public.portal_peso_casa
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- 3. RPC: OBTENER DIARIO (ACTUALIZADA CON fotos_comidas) ----------------------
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
  v_acc public.portal_accesos_paciente%ROWTYPE;
  v_row public.portal_diario_paciente%ROWTYPE;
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

  SELECT * INTO v_row
  FROM public.portal_diario_paciente
  WHERE paciente_id = v_acc.paciente_id
    AND fecha = COALESCE(p_fecha, CURRENT_DATE)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'fecha',         COALESCE(p_fecha, CURRENT_DATE),
      'comidas',       '[]'::jsonb,
      'agua_ml',       0,
      'checkin',       jsonb_build_object(
                         'energia',     NULL,
                         'saciedad',    NULL,
                         'digestion',   NULL,
                         'sueno_horas', NULL,
                         'ejercicio',   false,
                         'nota',        ''
                       ),
      'fotos_comidas', '[]'::jsonb,
      'updated_at',    NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'fecha',         v_row.fecha,
    'comidas',       COALESCE(v_row.comidas, '[]'::jsonb),
    'agua_ml',       COALESCE(v_row.agua_ml, 0),
    'checkin',       COALESCE(v_row.checkin, '{}'::jsonb),
    'fotos_comidas', COALESCE(v_row.fotos_comidas, '[]'::jsonb),
    'updated_at',    v_row.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_obtener_diario_paciente(TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_obtener_diario_paciente(TEXT, DATE, TEXT) TO anon, authenticated;

-- 4. RPC: GUARDAR DIARIO (ACTUALIZADA CON p_fotos_comidas OPCIONAL) -----------
-- Eliminamos la firma anterior de 6 parámetros para evitar sobrecargas ambiguas en PostgREST.
DROP FUNCTION IF EXISTS public.fn_guardar_diario_paciente(TEXT, DATE, JSONB, INTEGER, JSONB, TEXT);

CREATE OR REPLACE FUNCTION public.fn_guardar_diario_paciente(
  p_token         TEXT,
  p_fecha         DATE,
  p_comidas       JSONB,
  p_agua_ml       INTEGER,
  p_checkin       JSONB,
  p_pin           TEXT  DEFAULT NULL,
  p_fotos_comidas JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc     public.portal_accesos_paciente%ROWTYPE;
  v_updated TIMESTAMPTZ;
  v_fecha   DATE := COALESCE(p_fecha, CURRENT_DATE);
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

  INSERT INTO public.portal_diario_paciente (
    tenant_id, paciente_id, fecha, comidas, agua_ml, checkin, fotos_comidas, updated_at
  )
  VALUES (
    v_acc.tenant_id,
    v_acc.paciente_id,
    v_fecha,
    COALESCE(p_comidas, '[]'::jsonb),
    GREATEST(COALESCE(p_agua_ml, 0), 0),
    COALESCE(p_checkin, '{}'::jsonb),
    COALESCE(p_fotos_comidas, '[]'::jsonb),
    now()
  )
  ON CONFLICT (paciente_id, fecha)
  DO UPDATE SET
    comidas       = EXCLUDED.comidas,
    agua_ml       = EXCLUDED.agua_ml,
    checkin       = EXCLUDED.checkin,
    fotos_comidas = CASE
                      WHEN p_fotos_comidas IS NULL THEN public.portal_diario_paciente.fotos_comidas
                      ELSE COALESCE(p_fotos_comidas, '[]'::jsonb)
                    END,
    updated_at    = now()
  RETURNING updated_at INTO v_updated;

  UPDATE public.portal_accesos_paciente
  SET ultimo_acceso = now()
  WHERE id = v_acc.id;

  RETURN jsonb_build_object(
    'ok',         true,
    'fecha',      v_fecha,
    'updated_at', v_updated
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_guardar_diario_paciente(TEXT, DATE, JSONB, INTEGER, JSONB, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_guardar_diario_paciente(TEXT, DATE, JSONB, INTEGER, JSONB, TEXT, JSONB) TO anon, authenticated;

-- 5. RPC: OBTENER PESOS EN CASA -----------------------------------------------
CREATE OR REPLACE FUNCTION public.fn_obtener_pesos_casa(
  p_token TEXT,
  p_pin   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc   public.portal_accesos_paciente%ROWTYPE;
  v_items JSONB;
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

  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) INTO v_items
  FROM (
    SELECT id, fecha, peso_kg, nota, created_at
    FROM public.portal_peso_casa
    WHERE paciente_id = v_acc.paciente_id
    ORDER BY fecha DESC
    LIMIT 60
  ) t;

  RETURN jsonb_build_object('items', v_items);
END;
$$;

REVOKE ALL ON FUNCTION public.fn_obtener_pesos_casa(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_obtener_pesos_casa(TEXT, TEXT) TO anon, authenticated;

-- 6. RPC: GUARDAR PESO EN CASA (UPSERT POR FECHA) -----------------------------
CREATE OR REPLACE FUNCTION public.fn_guardar_peso_casa(
  p_token   TEXT,
  p_fecha   DATE,
  p_peso_kg NUMERIC,
  p_nota    TEXT DEFAULT NULL,
  p_pin     TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc   public.portal_accesos_paciente%ROWTYPE;
  v_fecha DATE := COALESCE(p_fecha, CURRENT_DATE);
  v_row   public.portal_peso_casa%ROWTYPE;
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

  IF p_peso_kg IS NULL OR p_peso_kg <= 0 OR p_peso_kg >= 500 THEN
    RETURN jsonb_build_object('error', 'peso_invalido');
  END IF;

  INSERT INTO public.portal_peso_casa (tenant_id, paciente_id, fecha, peso_kg, nota)
  VALUES (
    v_acc.tenant_id,
    v_acc.paciente_id,
    v_fecha,
    round(p_peso_kg::numeric, 2),
    NULLIF(trim(COALESCE(p_nota, '')), '')
  )
  ON CONFLICT (paciente_id, fecha)
  DO UPDATE SET
    peso_kg = EXCLUDED.peso_kg,
    nota    = EXCLUDED.nota
  RETURNING * INTO v_row;

  UPDATE public.portal_accesos_paciente
  SET ultimo_acceso = now()
  WHERE id = v_acc.id;

  RETURN jsonb_build_object(
    'ok',   true,
    'item', jsonb_build_object(
      'id',         v_row.id,
      'fecha',      v_row.fecha,
      'peso_kg',    v_row.peso_kg,
      'nota',       v_row.nota,
      'created_at', v_row.created_at
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_guardar_peso_casa(TEXT, DATE, NUMERIC, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_guardar_peso_casa(TEXT, DATE, NUMERIC, TEXT, TEXT) TO anon, authenticated;
