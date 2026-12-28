-- =============================================================================
-- MIGRACIÓN 020 — Productividad en Consulta: Plantillas Reutilizables
-- Tablas nuevas e independientes (NO modifica tablas existentes):
--   1. public.plantillas_planes
--   2. public.plantillas_recomendaciones
-- Nota de esquema:
--   - tenant_id es UUID -> public.tenants(id)
--   - RLS multi-tenant usando public.profiles(id = auth.uid()).tenant_id
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

-- 1. PLANTILLAS DE PLANES NUTRICIONALES ---------------------------------------
CREATE TABLE IF NOT EXISTS public.plantillas_planes (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  nombre          TEXT        NOT NULL,
  descripcion     TEXT        NULL,
  kcal_referencia NUMERIC     DEFAULT 0,
  bloques_activos JSONB       NULL,
  macros_config   JSONB       NULL,
  menus           JSONB       NOT NULL DEFAULT '[]'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.plantillas_planes IS 'Plantillas reutilizables de planes nutricionales por consultorio (sin datos personales de pacientes).';

CREATE INDEX IF NOT EXISTS idx_plantillas_planes_tenant
  ON public.plantillas_planes(tenant_id);

ALTER TABLE public.plantillas_planes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.plantillas_planes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plantillas_planes TO authenticated;

DROP POLICY IF EXISTS "plantillas_planes_select_policy" ON public.plantillas_planes;
CREATE POLICY "plantillas_planes_select_policy" ON public.plantillas_planes
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "plantillas_planes_insert_policy" ON public.plantillas_planes;
CREATE POLICY "plantillas_planes_insert_policy" ON public.plantillas_planes
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "plantillas_planes_update_policy" ON public.plantillas_planes;
CREATE POLICY "plantillas_planes_update_policy" ON public.plantillas_planes
  FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "plantillas_planes_delete_policy" ON public.plantillas_planes;
CREATE POLICY "plantillas_planes_delete_policy" ON public.plantillas_planes
  FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- 2. PLANTILLAS DE RECOMENDACIONES GENERALES ----------------------------------
CREATE TABLE IF NOT EXISTS public.plantillas_recomendaciones (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  titulo         TEXT        NOT NULL,
  categoria      TEXT        NULL,
  contenido_html TEXT        NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.plantillas_recomendaciones IS 'Plantillas reutilizables de recomendaciones generales (HTML sanitizado) por consultorio.';

CREATE INDEX IF NOT EXISTS idx_plantillas_recomendaciones_tenant
  ON public.plantillas_recomendaciones(tenant_id);

ALTER TABLE public.plantillas_recomendaciones ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.plantillas_recomendaciones FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plantillas_recomendaciones TO authenticated;

DROP POLICY IF EXISTS "plantillas_recomendaciones_select_policy" ON public.plantillas_recomendaciones;
CREATE POLICY "plantillas_recomendaciones_select_policy" ON public.plantillas_recomendaciones
  FOR SELECT TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "plantillas_recomendaciones_insert_policy" ON public.plantillas_recomendaciones;
CREATE POLICY "plantillas_recomendaciones_insert_policy" ON public.plantillas_recomendaciones
  FOR INSERT TO authenticated
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "plantillas_recomendaciones_update_policy" ON public.plantillas_recomendaciones;
CREATE POLICY "plantillas_recomendaciones_update_policy" ON public.plantillas_recomendaciones
  FOR UPDATE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()))
  WITH CHECK (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "plantillas_recomendaciones_delete_policy" ON public.plantillas_recomendaciones;
CREATE POLICY "plantillas_recomendaciones_delete_policy" ON public.plantillas_recomendaciones
  FOR DELETE TO authenticated
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));
