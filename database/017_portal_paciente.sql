-- =============================================================================
-- MIGRACIÓN 017 — Portal Web Móvil del Paciente (Nuvi Paciente) · FASE 1
-- Nota de esquema: en Nuvi los pacientes residen en public.profiles(id) (UUID);
--   tenant_id es UUID -> public.tenants(id). perfiles_profesionales.id = auth.uid().
--   medidas_antropometricas se enlaza al paciente vía anamnesis(paciente_id).
-- SEGURIDAD: NO se abre ninguna política RLS al rol anon. El portal público lee
--   exclusivamente mediante la función SECURITY DEFINER fn_obtener_portal_paciente.
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

-- 1. TABLA DE ACCESOS --------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.portal_accesos_paciente (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  paciente_id    UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  profesional_id UUID        DEFAULT auth.uid(),
  token          TEXT        NOT NULL UNIQUE
                 DEFAULT (replace(gen_random_uuid()::text, '-', '')),
  pin_acceso     TEXT        NULL,
  activo         BOOLEAN     NOT NULL DEFAULT true,
  ultimo_acceso  TIMESTAMPTZ NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT portal_accesos_paciente_paciente_unique UNIQUE (paciente_id),
  CONSTRAINT portal_accesos_paciente_pin_formato CHECK (pin_acceso IS NULL OR pin_acceso ~ '^[0-9]{4}$')
);

COMMENT ON TABLE public.portal_accesos_paciente IS 'Enlaces únicos (token) y PIN opcional para el Portal Web Móvil del Paciente.';

ALTER TABLE public.portal_accesos_paciente
  ADD COLUMN IF NOT EXISTS profesional_id UUID DEFAULT auth.uid();

CREATE INDEX IF NOT EXISTS idx_portal_accesos_paciente_paciente ON public.portal_accesos_paciente(paciente_id);
CREATE INDEX IF NOT EXISTS idx_portal_accesos_paciente_tenant   ON public.portal_accesos_paciente(tenant_id);

CREATE OR REPLACE FUNCTION public.fn_portal_accesos_paciente_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_portal_accesos_paciente_updated_at ON public.portal_accesos_paciente;
CREATE TRIGGER trg_portal_accesos_paciente_updated_at
  BEFORE UPDATE ON public.portal_accesos_paciente
  FOR EACH ROW EXECUTE FUNCTION public.fn_portal_accesos_paciente_updated_at();

ALTER TABLE public.portal_accesos_paciente ENABLE ROW LEVEL SECURITY;

-- Solo usuarios autenticados (profesionales). El rol anon NO tiene acceso a la tabla.
REVOKE ALL ON public.portal_accesos_paciente FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.portal_accesos_paciente TO authenticated;

DROP POLICY IF EXISTS "portal_accesos_select_policy" ON public.portal_accesos_paciente;
CREATE POLICY "portal_accesos_select_policy" ON public.portal_accesos_paciente
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "portal_accesos_insert_policy" ON public.portal_accesos_paciente;
CREATE POLICY "portal_accesos_insert_policy" ON public.portal_accesos_paciente
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "portal_accesos_update_policy" ON public.portal_accesos_paciente;
CREATE POLICY "portal_accesos_update_policy" ON public.portal_accesos_paciente
  FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "portal_accesos_delete_policy" ON public.portal_accesos_paciente;
CREATE POLICY "portal_accesos_delete_policy" ON public.portal_accesos_paciente
  FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- 2. FUNCIÓN RPC PÚBLICA (SECURITY DEFINER) ----------------------------------
CREATE OR REPLACE FUNCTION public.fn_obtener_portal_paciente(
  p_token TEXT,
  p_pin   TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acc        public.portal_accesos_paciente%ROWTYPE;
  v_prof_id    UUID;
  v_pp         JSONB;
  v_tenant     TEXT;
  v_clinica    TEXT;
  v_direccion  TEXT;
  v_prof_name  TEXT;
  v_pac        public.profiles%ROWTYPE;
  v_genero     TEXT;
  v_fnac       DATE;
  v_edad       INT;
  v_plan       JSONB;
  v_dieto      JSONB;
  v_interc     JSONB;
  v_anexos     JSONB;
  v_evol       JSONB;
  v_cita       JSONB;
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

  SELECT * INTO v_pac FROM public.profiles WHERE id = v_acc.paciente_id;
  SELECT name INTO v_tenant FROM public.tenants WHERE id = v_acc.tenant_id;

  -- Profesional: quien generó el enlace; si no existe, primer perfil profesional del tenant
  v_prof_id := v_acc.profesional_id;
  IF v_prof_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.perfiles_profesionales WHERE id = v_prof_id) THEN
    SELECT pp.id INTO v_prof_id
    FROM public.perfiles_profesionales pp
    JOIN public.profiles pr ON pr.id = pp.id
    WHERE pr.tenant_id = v_acc.tenant_id
    ORDER BY pp.updated_at NULLS LAST
    LIMIT 1;
  END IF;

  SELECT to_jsonb(pp) INTO v_pp FROM public.perfiles_profesionales pp WHERE pp.id = v_prof_id;
  v_pp := COALESCE(v_pp, '{}'::jsonb);

  v_clinica   := COALESCE(NULLIF(trim(v_pp->>'clinica_nombre'), ''), v_tenant, 'Mi Consultorio');
  v_direccion := NULLIF(trim(COALESCE(v_pp->>'clinica_direccion', '')), '');
  v_prof_name := NULLIF(trim(COALESCE(v_pp->>'nombre_completo', '')), '');

  -- Validación de PIN (si está activo): no se expone ningún dato clínico
  IF v_acc.pin_acceso IS NOT NULL AND v_acc.pin_acceso <> ''
     AND COALESCE(p_pin, '') <> v_acc.pin_acceso THEN
    RETURN jsonb_build_object(
      'requires_pin', true,
      'pin_incorrecto', (p_pin IS NOT NULL AND p_pin <> ''),
      'clinica_nombre', v_clinica,
      'profesional_nombre', v_prof_name
    );
  END IF;

  UPDATE public.portal_accesos_paciente SET ultimo_acceso = now() WHERE id = v_acc.id;

  -- Datos básicos del paciente (edad / sexo desde la anamnesis)
  SELECT dp.fecha_nacimiento, dp.genero::text
    INTO v_fnac, v_genero
  FROM public.anamnesis a
  JOIN public.datos_personales dp ON dp.anamnesis_id = a.id
  WHERE a.paciente_id = v_acc.paciente_id
  ORDER BY a.created_at DESC NULLS LAST
  LIMIT 1;

  IF v_fnac IS NOT NULL THEN
    v_edad := EXTRACT(YEAR FROM age(CURRENT_DATE, v_fnac))::int;
  END IF;

  -- Plan nutricional más reciente
  SELECT to_jsonb(p) - 'tenant_id' - 'paciente_id' INTO v_plan
  FROM public.planes_nutricionales p
  WHERE p.paciente_id = v_acc.paciente_id
  ORDER BY p.fecha_creacion DESC
  LIMIT 1;

  -- Dietocálculo más reciente
  SELECT to_jsonb(d) - 'tenant_id' - 'paciente_id' - 'datos_paciente_snapshot' INTO v_dieto
  FROM public.dietocalculos_smae d
  WHERE d.paciente_id = v_acc.paciente_id
  ORDER BY d.fecha_creacion DESC
  LIMIT 1;

  -- Intercambios personalizados
  SELECT jsonb_build_object('excluidos', i.excluidos, 'notas_por_grupo', i.notas_por_grupo) INTO v_interc
  FROM public.intercambios_paciente i
  WHERE i.paciente_id = v_acc.paciente_id
  LIMIT 1;

  -- Anexos (informe antropométrico + recomendaciones)
  SELECT jsonb_build_object(
           'informe_antropometrico_urls', x.informe_antropometrico_urls,
           'recomendaciones_generales',   x.recomendaciones_generales
         ) INTO v_anexos
  FROM public.dossier_anexos_paciente x
  WHERE x.paciente_id = v_acc.paciente_id
  LIMIT 1;

  -- Evolución antropométrica (solo datos básicos)
  SELECT COALESCE(jsonb_agg(
           jsonb_build_object(
             'fecha',             m.fecha_medicion,
             'peso_kg',           m.peso_kg,
             'masa_grasa_pct',    m.masa_grasa_pct,
             'masa_muscular_kg',  m.masa_muscular_kg
           ) ORDER BY m.fecha_medicion ASC
         ), '[]'::jsonb) INTO v_evol
  FROM public.medidas_antropometricas m
  JOIN public.anamnesis a ON a.id = m.anamnesis_id
  WHERE a.paciente_id = v_acc.paciente_id;

  -- Próxima cita agendada
  SELECT jsonb_build_object('fecha', c.fecha, 'hora', c.hora, 'estado', c.estado) INTO v_cita
  FROM public.citas c
  WHERE c.paciente_id = v_acc.paciente_id
    AND c.fecha >= CURRENT_DATE
    AND c.estado = 'Agendada'
  ORDER BY c.fecha ASC, c.hora ASC
  LIMIT 1;

  RETURN jsonb_build_object(
    'profesional', jsonb_build_object(
      'nombre_completo',   v_prof_name,
      'especialidad',      NULLIF(trim(COALESCE(v_pp->>'especialidad', '')), ''),
      'clinica_nombre',    v_clinica,
      'clinica_direccion', v_direccion,
      'telefono_contacto', NULLIF(trim(COALESCE(v_pp->>'telefono_contacto', '')), ''),
      'instagram_url',     NULLIF(trim(COALESCE(v_pp->>'instagram_url', '')), ''),
      'avatar_url',        NULLIF(trim(COALESCE(v_pp->>'avatar_url', '')), '')
    ),
    'paciente', jsonb_build_object(
      'primer_nombre',   split_part(trim(v_pac.first_name), ' ', 1),
      'nombre_completo', trim(COALESCE(v_pac.first_name, '') || ' ' || COALESCE(v_pac.last_name, '')),
      'edad',            v_edad,
      'sexo',            v_genero
    ),
    'plan_nutricional', v_plan,
    'dietocalculo',     v_dieto,
    'intercambios',     COALESCE(v_interc, jsonb_build_object('excluidos', '[]'::jsonb, 'notas_por_grupo', '{}'::jsonb)),
    'anexos',           COALESCE(v_anexos, jsonb_build_object('informe_antropometrico_urls', '[]'::jsonb, 'recomendaciones_generales', '')),
    'evolucion',        v_evol,
    'proxima_cita',     v_cita
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_obtener_portal_paciente(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_obtener_portal_paciente(TEXT, TEXT) TO anon, authenticated;
