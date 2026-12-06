-- =============================================================================
-- MIGRACIÓN 009 — Ampliar precisión numérica en medidas_antropometricas
-- Soluciona: Error al guardar: numeric field overflow
--
-- Causas principales en el esquema original (database/schema.sql):
--   - imc estaba limitado a NUMERIC(4,2) (máximo 99.99) → falla si talla_cm
--     se digita baja (ej. 70 en lugar de 170, o 1.70 en metros).
--   - indice_cintura_cadera estaba limitado a NUMERIC(4,3) (máximo 9.999).
--   - masa_osea_kg estaba limitado a NUMERIC(4,2) (máximo 99.99) → falla si un
--     diámetro óseo se ingresa en mm (ej. 65 en lugar de 6.5 cm).
--   - Resto de columnas NUMERIC(4,1) / NUMERIC(5,1) / NUMERIC(5,2) / NUMERIC(6,1).
-- =============================================================================

-- 1. Eliminar temporalmente las columnas generadas dependientes (PostgreSQL exige
--    quitarlas antes de alterar el tipo de peso_kg, talla_cm, cintura y cadera)
ALTER TABLE public.medidas_antropometricas
  DROP COLUMN IF EXISTS imc,
  DROP COLUMN IF EXISTS indice_cintura_cadera;

-- 2. Ampliar todas las columnas numéricas a NUMERIC sin tope de dígitos
ALTER TABLE public.medidas_antropometricas
  ALTER COLUMN peso_kg                    TYPE NUMERIC,
  ALTER COLUMN talla_cm                   TYPE NUMERIC,
  ALTER COLUMN circunferencia_cintura_cm  TYPE NUMERIC,
  ALTER COLUMN circunferencia_cadera_cm   TYPE NUMERIC,
  ALTER COLUMN circunferencia_cuello_cm   TYPE NUMERIC,
  ALTER COLUMN circunferencia_brazo_cm    TYPE NUMERIC,
  ALTER COLUMN masa_muscular_kg           TYPE NUMERIC,
  ALTER COLUMN masa_grasa_kg              TYPE NUMERIC,
  ALTER COLUMN masa_grasa_pct             TYPE NUMERIC,
  ALTER COLUMN masa_osea_kg               TYPE NUMERIC,
  ALTER COLUMN agua_corporal_pct          TYPE NUMERIC,
  ALTER COLUMN pliegue_tricipital_mm      TYPE NUMERIC,
  ALTER COLUMN pliegue_bicipital_mm       TYPE NUMERIC,
  ALTER COLUMN pliegue_subescapular_mm    TYPE NUMERIC,
  ALTER COLUMN pliegue_suprailiaco_mm     TYPE NUMERIC,
  ALTER COLUMN tmb_kcal                   TYPE NUMERIC;

-- 3. Recrear las columnas calculadas como NUMERIC sin límite de precisión
ALTER TABLE public.medidas_antropometricas
  ADD COLUMN imc NUMERIC GENERATED ALWAYS AS (
    CASE WHEN talla_cm > 0
      THEN ROUND((peso_kg / POWER(talla_cm / 100.0, 2))::numeric, 2)
      ELSE NULL
    END
  ) STORED,
  ADD COLUMN indice_cintura_cadera NUMERIC GENERATED ALWAYS AS (
    CASE WHEN circunferencia_cadera_cm > 0
      THEN ROUND((circunferencia_cintura_cm / circunferencia_cadera_cm)::numeric, 3)
      ELSE NULL
    END
  ) STORED;

-- 4. Verificación: todas las columnas numéricas deben mostrar numeric_precision = NULL
SELECT column_name, data_type, numeric_precision, numeric_scale
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'medidas_antropometricas'
  AND data_type = 'numeric'
ORDER BY ordinal_position;
