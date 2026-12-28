-- =============================================================================
-- MIGRACIÓN 018 — Diario Interactivo del Portal del Paciente (FASE 2)
-- Tabla: public.portal_diario_paciente
-- RPCs públicas (SECURITY DEFINER, sin abrir RLS al rol anon):
--   - fn_obtener_diario_paciente(p_token, p_fecha, p_pin)
--   - fn_guardar_diario_paciente(p_token, p_fecha, p_comidas, p_agua_ml, p_checkin, p_pin)
--   - fn_buscar_alimentos_portal(p_token, p_query, p_pin)
-- Nota de esquema:
--   - pacientes residen en public.profiles(id) (UUID)
--   - tenant_id es UUID -> public.tenants(id)
--   - public.alimentos usa columnas: id, nombre, porcion_base, calorias,
--     proteinas, grasas, carbohidratos, fibra, tenant_id
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

-- 1. TABLA DEL DIARIO DIARIO --------------------------------------------------
CREATE TABLE IF NOT EXISTS public.portal_diario_paciente (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  paciente_id UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  fecha       DATE        NOT NULL,
  comidas     JSONB       NOT NULL DEFAULT '[]'::jsonb,
  agua_ml     INTEGER     NOT NULL DEFAULT 0 CHECK (agua_ml >= 0),
  checkin     JSONB       NOT NULL DEFAULT '{}'::jsonb,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT portal_diario_paciente_unique UNIQUE (paciente_id, fecha)
);

COMMENT ON TABLE public.portal_diario_paciente IS 'Registro diario del Portal del Paciente: comidas consumidas, agua y check-in de bienestar.';

CREATE INDEX IF NOT EXISTS idx_portal_diario_paciente_fecha
  ON public.portal_diario_paciente(paciente_id, fecha DESC);

CREATE INDEX IF NOT EXISTS idx_portal_diario_paciente_tenant
  ON public.portal_diario_paciente(tenant_id);

CREATE OR REPLACE FUNCTION public.fn_portal_diario_paciente_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_portal_diario_paciente_updated_at ON public.portal_diario_paciente;
CREATE TRIGGER trg_portal_diario_paciente_updated_at
  BEFORE UPDATE ON public.portal_diario_paciente
  FOR EACH ROW EXECUTE FUNCTION public.fn_portal_diario_paciente_updated_at();

ALTER TABLE public.portal_diario_paciente ENABLE ROW LEVEL SECURITY;

-- Ningún acceso directo para anon. Solo profesionales autenticados de su tenant leen (Fase 3).
REVOKE ALL ON public.portal_diario_paciente FROM anon;
GRANT SELECT ON public.portal_diario_paciente TO authenticated;

DROP POLICY IF EXISTS "portal_diario_select_policy" ON public.portal_diario_paciente;
CREATE POLICY "portal_diario_select_policy" ON public.portal_diario_paciente
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- 2. RPC: OBTENER DIARIO POR FECHA -------------------------------------------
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
      'fecha',      COALESCE(p_fecha, CURRENT_DATE),
      'comidas',    '[]'::jsonb,
      'agua_ml',    0,
      'checkin',    jsonb_build_object(
                      'energia',     NULL,
                      'saciedad',    NULL,
                      'digestion',   NULL,
                      'sueno_horas', NULL,
                      'ejercicio',   false,
                      'nota',        ''
                    ),
      'updated_at', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'fecha',      v_row.fecha,
    'comidas',    COALESCE(v_row.comidas, '[]'::jsonb),
    'agua_ml',    COALESCE(v_row.agua_ml, 0),
    'checkin',    COALESCE(v_row.checkin, '{}'::jsonb),
    'updated_at', v_row.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_obtener_diario_paciente(TEXT, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_obtener_diario_paciente(TEXT, DATE, TEXT) TO anon, authenticated;

-- 3. RPC: GUARDAR / ACTUALIZAR DIARIO ----------------------------------------
CREATE OR REPLACE FUNCTION public.fn_guardar_diario_paciente(
  p_token   TEXT,
  p_fecha   DATE,
  p_comidas JSONB,
  p_agua_ml INTEGER,
  p_checkin JSONB,
  p_pin     TEXT DEFAULT NULL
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
    tenant_id, paciente_id, fecha, comidas, agua_ml, checkin, updated_at
  )
  VALUES (
    v_acc.tenant_id,
    v_acc.paciente_id,
    v_fecha,
    COALESCE(p_comidas, '[]'::jsonb),
    GREATEST(COALESCE(p_agua_ml, 0), 0),
    COALESCE(p_checkin, '{}'::jsonb),
    now()
  )
  ON CONFLICT (paciente_id, fecha)
  DO UPDATE SET
    comidas    = EXCLUDED.comidas,
    agua_ml    = EXCLUDED.agua_ml,
    checkin    = EXCLUDED.checkin,
    updated_at = now()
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

REVOKE ALL ON FUNCTION public.fn_guardar_diario_paciente(TEXT, DATE, JSONB, INTEGER, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_guardar_diario_paciente(TEXT, DATE, JSONB, INTEGER, JSONB, TEXT) TO anon, authenticated;

-- 4. RPC: BUSCAR ALIMENTOS (BASE + TENANT DEL PACIENTE) ----------------------
CREATE OR REPLACE FUNCTION public.fn_buscar_alimentos_portal(
  p_token TEXT,
  p_query TEXT,
  p_pin   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc   public.portal_accesos_paciente%ROWTYPE;
  v_query TEXT := trim(COALESCE(p_query, ''));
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

  IF length(v_query) < 2 THEN
    RETURN jsonb_build_object('items', '[]'::jsonb);
  END IF;

  SELECT COALESCE(jsonb_agg(t), '[]'::jsonb) INTO v_items
  FROM (
    SELECT
      a.id,
      a.nombre,
      round((COALESCE(a.calorias, 0)      * (100.0 / COALESCE(NULLIF(a.porcion_base, 0), 100.0)))::numeric, 1) AS calorias,
      round((COALESCE(a.proteinas, 0)     * (100.0 / COALESCE(NULLIF(a.porcion_base, 0), 100.0)))::numeric, 1) AS proteina,
      round((COALESCE(a.grasas, 0)        * (100.0 / COALESCE(NULLIF(a.porcion_base, 0), 100.0)))::numeric, 1) AS grasa,
      round((COALESCE(a.carbohidratos, 0) * (100.0 / COALESCE(NULLIF(a.porcion_base, 0), 100.0)))::numeric, 1) AS carbohidratos,
      round((COALESCE(a.fibra, 0)         * (100.0 / COALESCE(NULLIF(a.porcion_base, 0), 100.0)))::numeric, 1) AS fibra
    FROM public.alimentos a
    WHERE (a.tenant_id IS NULL OR a.tenant_id = v_acc.tenant_id)
      AND a.nombre ILIKE ('%' || v_query || '%')
    ORDER BY
      CASE WHEN a.nombre ILIKE (v_query || '%') THEN 0 ELSE 1 END,
      length(a.nombre) ASC,
      a.nombre ASC
    LIMIT 20
  ) t;

  RETURN jsonb_build_object('items', v_items);
END;
$$;

REVOKE ALL ON FUNCTION public.fn_buscar_alimentos_portal(TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_buscar_alimentos_portal(TEXT, TEXT, TEXT) TO anon, authenticated;
