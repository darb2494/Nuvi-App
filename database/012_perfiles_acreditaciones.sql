-- Agregar columnas opcionales de acreditación profesional a perfiles_profesionales
-- Script idempotente y seguro: no afecta registros existentes ni políticas RLS.

ALTER TABLE public.perfiles_profesionales
  ADD COLUMN IF NOT EXISTS cedula TEXT,
  ADD COLUMN IF NOT EXISTS mpps   TEXT,
  ADD COLUMN IF NOT EXISTS cndv   TEXT;
