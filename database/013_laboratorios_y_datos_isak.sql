-- =============================================================================
-- MIGRACIÓN 013 — Tabla public.laboratorios y columna datos_isak en medidas_antropometricas
-- Script 100% idempotente y seguro para ejecutar en Supabase SQL Editor.
-- =============================================================================

-- 1. Crear tabla public.laboratorios (usada por SeguimientoClinico.jsx)
CREATE TABLE IF NOT EXISTS public.laboratorios (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  paciente_id      UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id        UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  fecha_examen     DATE        NOT NULL DEFAULT CURRENT_DATE,
  glucosa          NUMERIC,
  colesterol_total NUMERIC,
  hdl              NUMERIC,
  ldl              NUMERIC,
  trigliceridos    NUMERIC,
  insulina         NUMERIC,
  notas            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.laboratorios IS 'Exámenes bioquímicos de laboratorio por paciente (aislamiento multi-tenant).';

CREATE INDEX IF NOT EXISTS idx_laboratorios_paciente
  ON public.laboratorios(paciente_id);

CREATE INDEX IF NOT EXISTS idx_laboratorios_paciente_fecha
  ON public.laboratorios(paciente_id, fecha_examen DESC);

CREATE INDEX IF NOT EXISTS idx_laboratorios_tenant
  ON public.laboratorios(tenant_id);

ALTER TABLE public.laboratorios ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.laboratorios TO authenticated;

DROP POLICY IF EXISTS "laboratorios_select_policy" ON public.laboratorios;
CREATE POLICY "laboratorios_select_policy" ON public.laboratorios
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "laboratorios_insert_policy" ON public.laboratorios;
CREATE POLICY "laboratorios_insert_policy" ON public.laboratorios
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "laboratorios_update_policy" ON public.laboratorios;
CREATE POLICY "laboratorios_update_policy" ON public.laboratorios
  FOR UPDATE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  )
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "laboratorios_delete_policy" ON public.laboratorios;
CREATE POLICY "laboratorios_delete_policy" ON public.laboratorios
  FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- 2. Agregar columna datos_isak JSONB a medidas_antropometricas sin tocar columnas existentes
ALTER TABLE public.medidas_antropometricas
  ADD COLUMN IF NOT EXISTS datos_isak JSONB;
