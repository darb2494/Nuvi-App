// ── Fuente única de la verdad para el género del paciente ──────────────────────
// El valor canónico vive en `datos_personales.genero` (enum `genero_tipo` en Supabase).
// Todo el frontend debe usar SIEMPRE estos valores canónicos y estos helpers, para
// evitar choques entre 'M', 'Masculino', 'masculino', etc.

export const GENERO_OPTIONS = [
  { value: 'masculino',         label: 'Masculino' },
  { value: 'femenino',          label: 'Femenino' },
  { value: 'no_binario',        label: 'No binario' },
  { value: 'otro',              label: 'Otro' },
  { value: 'prefiero_no_decir', label: 'Prefiero no decir' },
]

export const GENERO_DEFAULT = 'prefiero_no_decir'

/**
 * Convierte cualquier variante ('M', 'm', 'Masculino', 'hombre', 'F', 'Femenino', etc.)
 * al valor canónico del enum. Valores desconocidos o vacíos → 'prefiero_no_decir'.
 */
export function normalizeGenero(raw) {
  if (raw === null || raw === undefined) return GENERO_DEFAULT
  const v = String(raw)
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // quita acentos
    .replace(/\s+/g, '_')

  if (['m', 'masculino', 'hombre', 'male', 'varon'].includes(v)) return 'masculino'
  if (['f', 'femenino', 'mujer', 'female'].includes(v)) return 'femenino'
  if (v === 'no_binario') return 'no_binario'
  if (v === 'otro' || v === 'other') return 'otro'
  return GENERO_DEFAULT
}

/** Etiqueta legible en español para mostrar en la UI. */
export function generoLabel(raw) {
  const g = normalizeGenero(raw)
  if (g === 'no_binario') return 'No binario'
  return GENERO_OPTIONS.find(o => o.value === g)?.label ?? 'Prefiero no decir'
}

/** True si el paciente es masculino (usado en fórmulas de TMB, ISAK, etc.). */
export function esMasculino(raw) {
  return normalizeGenero(raw) === 'masculino'
}
