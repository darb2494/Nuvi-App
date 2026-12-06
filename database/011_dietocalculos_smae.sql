-- =============================================================================
-- MIGRACIÓN 011 — Tabla aislada dietocalculos_smae (Dietocálculo SMAE)
-- Descripción: Almacena los cuadros dietosintéticos, equivalentes SMAE y
--              distribución por tiempos de comida ligados a cada paciente.
-- Nota de esquema: En Nuvi los pacientes residen en public.profiles(id) (UUID),
-- igual que en public.planes_nutricionales y public.anamnesis.
-- =============================================================================

-- 1. Crear tabla independiente
CREATE TABLE IF NOT EXISTS public.dietocalculos_smae (
  id                      UUID        PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Relación con el paciente (public.profiles.id es UUID)
  paciente_id             UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

  -- Aislamiento multi-tenant (mismo patrón que planes_nutricionales)
  tenant_id               UUID        NOT NULL,

  -- Metadatos del control
  nombre                  TEXT        NOT NULL DEFAULT 'Control SMAE',
  fecha_creacion          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Snapshots estructurados en JSONB
  datos_paciente_snapshot JSONB       NOT NULL DEFAULT '{}'::jsonb,
  dietosintetico          JSONB       NOT NULL DEFAULT '{}'::jsonb,
  equivalentes            JSONB       NOT NULL DEFAULT '{}'::jsonb,
  distribucion            JSONB       NOT NULL DEFAULT '{}'::jsonb
);

COMMENT ON TABLE public.dietocalculos_smae IS 'Controles históricos de Dietocálculo y Cuadro de Equivalentes SMAE por paciente.';

-- 2. Índices por paciente_id, fecha_creacion y tenant_id
CREATE INDEX IF NOT EXISTS idx_dietocalculos_smae_paciente
  ON public.dietocalculos_smae(paciente_id);

CREATE INDEX IF NOT EXISTS idx_dietocalculos_smae_paciente_fecha
  ON public.dietocalculos_smae(paciente_id, fecha_creacion DESC);

CREATE INDEX IF NOT EXISTS idx_dietocalculos_smae_tenant
  ON public.dietocalculos_smae(tenant_id);

-- 3. Trigger automático para updated_at (autónomo, no depende de otras migraciones)
CREATE OR REPLACE FUNCTION public.fn_dietocalculos_smae_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dietocalculos_smae_updated_at ON public.dietocalculos_smae;
CREATE TRIGGER trg_dietocalculos_smae_updated_at
  BEFORE UPDATE ON public.dietocalculos_smae
  FOR EACH ROW EXECUTE FUNCTION public.fn_dietocalculos_smae_updated_at();

-- 4. Habilitar RLS y otorgar permisos al rol autenticado
ALTER TABLE public.dietocalculos_smae ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.dietocalculos_smae TO authenticated;

-- 5. Políticas RLS (patrón exacto de planes_nutricionales)
DROP POLICY IF EXISTS "dietocalculos_smae_select_policy" ON public.dietocalculos_smae;
CREATE POLICY "dietocalculos_smae_select_policy" ON public.dietocalculos_smae
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "dietocalculos_smae_insert_policy" ON public.dietocalculos_smae;
CREATE POLICY "dietocalculos_smae_insert_policy" ON public.dietocalculos_smae
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "dietocalculos_smae_update_policy" ON public.dietocalculos_smae;
CREATE POLICY "dietocalculos_smae_update_policy" ON public.dietocalculos_smae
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

DROP POLICY IF EXISTS "dietocalculos_smae_delete_policy" ON public.dietocalculos_smae;
CREATE POLICY "dietocalculos_smae_delete_policy" ON public.dietocalculos_smae
  FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );
