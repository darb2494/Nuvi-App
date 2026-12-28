// Utilidades compartidas para la pestaña "Hoy" del Portal del Paciente

export const PORTAL_BRAND = '#0d9488'

export const EMPTY_CHECKIN = {
  energia: null,
  saciedad: null,
  digestion: null,
  sueno_horas: null,
  ejercicio: false,
  nota: '',
}

export const BLOQUES_HOY = [
  { key: 'desayuno',     label: 'Desayuno' },
  { key: 'media_manana', label: 'Media Mañana' },
  { key: 'almuerzo',     label: 'Almuerzo' },
  { key: 'merienda',     label: 'Merienda' },
  { key: 'cena',         label: 'Cena' },
]

// Macros estándar por 1 porción de intercambio según las 6 listas
export const EXCHANGE_MACROS_BY_LIST = {
  'lista-1-leche':      { calorias: 123, proteina: 8,   grasa: 4.8, carbohidratos: 12, fibra: 0 },
  'lista-2-hortalizas': { calorias: 25,  proteina: 2,   grasa: 0,   carbohidratos: 5,  fibra: 2 },
  'lista-3-frutas':     { calorias: 60,  proteina: 0,   grasa: 0,   carbohidratos: 15, fibra: 2 },
  'lista-4-almidones':  { calorias: 80,  proteina: 2.5, grasa: 0.5, carbohidratos: 15, fibra: 2 },
  'lista-5-carnes':     { calorias: 75,  proteina: 7,   grasa: 5,   carbohidratos: 0,  fibra: 0 },
  'lista-6-grasas':     { calorias: 45,  proteina: 0,   grasa: 5,   carbohidratos: 0,  fibra: 0 },
}

export function round1(val) {
  const n = Number(val)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * 10) / 10
}

export function getTodayLocalISO() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function shiftDateISO(iso, deltaDays) {
  const [y, m, d] = String(iso).split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

export function formatDateLabelEs(iso) {
  const today = getTodayLocalISO()
  if (iso === today) return 'Hoy'
  if (iso === shiftDateISO(today, -1)) return 'Ayer'
  const [y, m, d] = String(iso).split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function getMenusFromPlan(plan) {
  const raw = plan?.menu
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((m, i) => ({
      id: m?.id || `menu-${i}`,
      nombre: m?.nombre || `Menú ${i + 1}`,
      meals: (m?.meals && typeof m.meals === 'object') ? m.meals : {},
    }))
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const meals = (raw.meals && typeof raw.meals === 'object') ? raw.meals : raw
    return [{ id: 'unico', nombre: raw.nombre || 'Pauta Alimentaria', meals }]
  }
  return []
}

function readIngredientMacros(ing) {
  const cant = Number(ing?.cantidad) || 0
  const base = Number(ing?.porcion_base) || 100
  const ratio = base > 0 ? cant / base : 0

  if (ing?.macros && typeof ing.macros === 'object') {
    return {
      gramos: round1(cant),
      calorias: round1(ing.macros.calorias),
      proteina: round1(ing.macros.proteinas ?? ing.macros.proteina),
      grasa: round1(ing.macros.grasas ?? ing.macros.grasa),
      carbohidratos: round1(ing.macros.carbohidratos),
      fibra: round1(ing.macros.fibra),
    }
  }

  return {
    gramos: round1(cant),
    calorias: round1((Number(ing?._calorias ?? ing?.calorias) || 0) * ratio),
    proteina: round1((Number(ing?._proteinas ?? ing?.proteinas ?? ing?.proteina) || 0) * ratio),
    grasa: round1((Number(ing?._grasas ?? ing?.grasas ?? ing?.grasa) || 0) * ratio),
    carbohidratos: round1((Number(ing?._carbohidratos ?? ing?.carbohidratos) || 0) * ratio),
    fibra: round1((Number(ing?._fibra ?? ing?.fibra) || 0) * ratio),
  }
}

function mapBloqueToPlanKeys(bloqueKey) {
  if (bloqueKey === 'merienda') {
    return ['merienda', 'merienda_1', 'merienda_2', 'merienda_noche']
  }
  return [bloqueKey]
}

export function extractPlanBlockItems(activeMenu, bloqueKey) {
  if (!activeMenu?.meals) return []
  const keys = mapBloqueToPlanKeys(bloqueKey)
  const items = []

  for (const k of keys) {
    const entries = activeMenu.meals[k]
    if (!Array.isArray(entries) || entries.length === 0) continue

    for (const entry of entries) {
      if (entry?.tipo === 'receta') {
        const ings = Array.isArray(entry.ingredientes) ? entry.ingredientes : []
        const sum = ings.reduce(
          (acc, ing) => {
            const m = readIngredientMacros(ing)
            return {
              gramos: round1(acc.gramos + m.gramos),
              calorias: round1(acc.calorias + m.calorias),
              proteina: round1(acc.proteina + m.proteina),
              grasa: round1(acc.grasa + m.grasa),
              carbohidratos: round1(acc.carbohidratos + m.carbohidratos),
              fibra: round1(acc.fibra + m.fibra),
            }
          },
          { gramos: 0, calorias: 0, proteina: 0, grasa: 0, carbohidratos: 0, fibra: 0 }
        )
        items.push({
          id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          bloque: bloqueKey,
          nombre: entry.nombre || 'Receta del plan',
          gramos: sum.gramos || 100,
          porciones: 1,
          origen: 'plan',
          ...sum,
          cumplido: true,
        })
      } else if (entry?.nombre) {
        const m = readIngredientMacros(entry)
        items.push({
          id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          bloque: bloqueKey,
          nombre: entry.nombre,
          gramos: m.gramos || 100,
          porciones: 1,
          origen: 'plan',
          calorias: m.calorias,
          proteina: m.proteina,
          grasa: m.grasa,
          carbohidratos: m.carbohidratos,
          fibra: m.fibra,
          cumplido: true,
        })
      }
    }
  }

  return items
}

export function getProgressTone(pct) {
  if (pct > 110) return { bar: 'bg-rose-500', text: 'text-rose-600' }
  if (pct > 105) return { bar: 'bg-amber-500', text: 'text-amber-600' }
  if (pct >= 90) return { bar: 'bg-emerald-500', text: 'text-emerald-600' }
  return { bar: 'bg-teal-600', text: 'text-teal-700' }
}
