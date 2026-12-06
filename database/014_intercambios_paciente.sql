-- =============================================================================
-- MIGRACIÓN 014 — Tabla aislada public.intercambios_paciente
-- Descripción: Almacena alimentos excluidos y notas clínicas por grupo de la
--              Lista de Intercambios de Alimentos para cada paciente.
-- Nota de esquema: En Nuvi los pacientes residen en public.profiles(id) (UUID).
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.intercambios_paciente (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  paciente_id     UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  excluidos       JSONB       NOT NULL DEFAULT '[]'::jsonb,
  notas_por_grupo JSONB       NOT NULL DEFAULT '{}'::jsonb,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT intercambios_paciente_paciente_unique UNIQUE (paciente_id)
);

COMMENT ON TABLE public.intercambios_paciente IS 'Personalización por paciente (exclusiones y notas por grupo) de la Lista de Intercambios de Alimentos.';

CREATE INDEX IF NOT EXISTS idx_intercambios_paciente_paciente
  ON public.intercambios_paciente(paciente_id);

CREATE INDEX IF NOT EXISTS idx_intercambios_paciente_tenant
  ON public.intercambios_paciente(tenant_id);

CREATE OR REPLACE FUNCTION public.fn_intercambios_paciente_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_intercambios_paciente_updated_at ON public.intercambios_paciente;
CREATE TRIGGER trg_intercambios_paciente_updated_at
  BEFORE UPDATE ON public.intercambios_paciente
  FOR EACH ROW EXECUTE FUNCTION public.fn_intercambios_paciente_updated_at();

ALTER TABLE public.intercambios_paciente ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.intercambios_paciente TO authenticated;

DROP POLICY IF EXISTS "intercambios_paciente_select_policy" ON public.intercambios_paciente;
CREATE POLICY "intercambios_paciente_select_policy" ON public.intercambios_paciente
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "intercambios_paciente_insert_policy" ON public.intercambios_paciente;
CREATE POLICY "intercambios_paciente_insert_policy" ON public.intercambios_paciente
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "intercambios_paciente_update_policy" ON public.intercambios_paciente;
CREATE POLICY "intercambios_paciente_update_policy" ON public.intercambios_paciente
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

DROP POLICY IF EXISTS "intercambios_paciente_delete_policy" ON public.intercambios_paciente;
CREATE POLICY "intercambios_paciente_delete_policy" ON public.intercambios_paciente
  FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );
