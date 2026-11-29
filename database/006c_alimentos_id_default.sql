-- =============================================================================
-- CORRECCIÓN: DEFAULT automático para alimentos.id
-- Error: null value in column "id" of relation "alimentos" violates not-null constraint
--
-- La columna id es INTEGER (Código INN) sin secuencia. Los alimentos base INN
-- conservan su código; los personalizados reciben un ID desde 1.000.000 en
-- adelante para no chocar con códigos INN actuales o futuros.
-- =============================================================================

-- 1. Crear la secuencia ligada a la columna
CREATE SEQUENCE IF NOT EXISTS public.alimentos_id_seq
  AS INTEGER
  START WITH 1000000
  OWNED BY public.alimentos.id;

-- 2. Posicionar la secuencia por encima del máximo existente (mínimo 1.000.000)
SELECT setval(
  'public.alimentos_id_seq',
  GREATEST((SELECT COALESCE(MAX(id), 0) FROM public.alimentos), 999999)
);

-- 3. Asignar el DEFAULT a la columna
ALTER TABLE public.alimentos
  ALTER COLUMN id SET DEFAULT nextval('public.alimentos_id_seq');

-- 4. Permitir que el frontend (rol authenticated) consuma la secuencia
GRANT USAGE, SELECT ON SEQUENCE public.alimentos_id_seq TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.alimentos_id_seq TO service_role;

-- 5. Verificación
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'alimentos' AND column_name = 'id';
