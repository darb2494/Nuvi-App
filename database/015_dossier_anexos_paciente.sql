-- =============================================================================
-- MIGRACIÓN 015 — Tabla aislada public.dossier_anexos_paciente + Storage
-- Descripción: Almacena las URLs del Informe Antropométrico externo (imágenes)
--              y el texto de Recomendaciones Generales por paciente para el
--              Dossier Integral PDF.
-- Nota de esquema: En Nuvi los pacientes residen en public.profiles(id) (UUID),
--                  igual que en dietocalculos_smae e intercambios_paciente.
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.dossier_anexos_paciente (
  id                           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                    UUID        NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  paciente_id                  UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  informe_antropometrico_urls  JSONB       NOT NULL DEFAULT '[]'::jsonb,
  recomendaciones_generales    TEXT        NOT NULL DEFAULT '',
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT dossier_anexos_paciente_paciente_unique UNIQUE (paciente_id)
);

COMMENT ON TABLE public.dossier_anexos_paciente IS 'Anexos opcionales del Dossier PDF por paciente: imágenes de informe antropométrico externo y recomendaciones generales.';

CREATE INDEX IF NOT EXISTS idx_dossier_anexos_paciente_paciente
  ON public.dossier_anexos_paciente(paciente_id);

CREATE INDEX IF NOT EXISTS idx_dossier_anexos_paciente_tenant
  ON public.dossier_anexos_paciente(tenant_id);

CREATE OR REPLACE FUNCTION public.fn_dossier_anexos_paciente_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dossier_anexos_paciente_updated_at ON public.dossier_anexos_paciente;
CREATE TRIGGER trg_dossier_anexos_paciente_updated_at
  BEFORE UPDATE ON public.dossier_anexos_paciente
  FOR EACH ROW EXECUTE FUNCTION public.fn_dossier_anexos_paciente_updated_at();

ALTER TABLE public.dossier_anexos_paciente ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.dossier_anexos_paciente TO authenticated;

DROP POLICY IF EXISTS "dossier_anexos_paciente_select_policy" ON public.dossier_anexos_paciente;
CREATE POLICY "dossier_anexos_paciente_select_policy" ON public.dossier_anexos_paciente
  FOR SELECT TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "dossier_anexos_paciente_insert_policy" ON public.dossier_anexos_paciente;
CREATE POLICY "dossier_anexos_paciente_insert_policy" ON public.dossier_anexos_paciente
  FOR INSERT TO authenticated
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "dossier_anexos_paciente_update_policy" ON public.dossier_anexos_paciente;
CREATE POLICY "dossier_anexos_paciente_update_policy" ON public.dossier_anexos_paciente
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

DROP POLICY IF EXISTS "dossier_anexos_paciente_delete_policy" ON public.dossier_anexos_paciente;
CREATE POLICY "dossier_anexos_paciente_delete_policy" ON public.dossier_anexos_paciente
  FOR DELETE TO authenticated
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- =============================================================================
-- STORAGE: Carpeta informes-antropometricos/ dentro del bucket existente
-- 'recursos_profesionales' (ya utilizado por Configuracion.jsx).
-- Envuelto en bloque seguro para evitar fallo si el rol del SQL Editor no posee
-- privilegios sobre storage.objects.
-- =============================================================================
DO $$
BEGIN
  DROP POLICY IF EXISTS "recursos_informes_antropo_select" ON storage.objects;
  CREATE POLICY "recursos_informes_antropo_select" ON storage.objects
    FOR SELECT TO public
    USING (
      bucket_id = 'recursos_profesionales'
      AND (storage.foldername(name))[1] = 'informes-antropometricos'
    );

  DROP POLICY IF EXISTS "recursos_informes_antropo_insert" ON storage.objects;
  CREATE POLICY "recursos_informes_antropo_insert" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id = 'recursos_profesionales'
      AND (storage.foldername(name))[1] = 'informes-antropometricos'
    );

  DROP POLICY IF EXISTS "recursos_informes_antropo_update" ON storage.objects;
  CREATE POLICY "recursos_informes_antropo_update" ON storage.objects
    FOR UPDATE TO authenticated
    USING (
      bucket_id = 'recursos_profesionales'
      AND (storage.foldername(name))[1] = 'informes-antropometricos'
    )
    WITH CHECK (
      bucket_id = 'recursos_profesionales'
      AND (storage.foldername(name))[1] = 'informes-antropometricos'
    );

  DROP POLICY IF EXISTS "recursos_informes_antropo_delete" ON storage.objects;
  CREATE POLICY "recursos_informes_antropo_delete" ON storage.objects
    FOR DELETE TO authenticated
    USING (
      bucket_id = 'recursos_profesionales'
      AND (storage.foldername(name))[1] = 'informes-antropometricos'
    );
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Sin privilegios para crear políticas en storage.objects desde SQL Editor; si falla la subida, habilita INSERT/SELECT/DELETE para la carpeta informes-antropometricos en Storage -> Policies del bucket recursos_profesionales.';
END
$$;
