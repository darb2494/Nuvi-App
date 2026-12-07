-- =============================================================================
-- MIGRACIÓN 016 — Columnas dinámicas de Clínica en perfiles_profesionales
-- Descripción: Agrega clinica_nombre y clinica_direccion (nullable) para que
--              cada nutricionista configure el nombre y dirección de su
--              consultorio/clínica en encabezado, pie de PDF y barra superior.
-- Script 100% idempotente para ejecutar en el SQL Editor de Supabase.
-- =============================================================================

ALTER TABLE public.perfiles_profesionales
  ADD COLUMN IF NOT EXISTS clinica_nombre    TEXT,
  ADD COLUMN IF NOT EXISTS clinica_direccion TEXT;

COMMENT ON COLUMN public.perfiles_profesionales.clinica_nombre IS 'Nombre visible del consultorio o clínica del profesional para UI y PDFs.';
COMMENT ON COLUMN public.perfiles_profesionales.clinica_direccion IS 'Dirección física de la clínica o consultorio del profesional.';
