import { useState, useMemo, useEffect } from 'react'
import { X, RefreshCw, Check, ClipboardCopy, Plus, ChevronDown, ChevronUp, Trash2, Search, Loader2, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

// ── Base rápida curada (incluye porciones por unidad y referencias frecuentes) ─
const ALIMENTOS_DEFAULT = {
  proteinas: [
    { id: 'p1', nombre: 'Pechuga de pollo',          emoji: '🍗', aporte: 23,  unidad: 'g',      porcion_base: 100, calorias: 110, proteinas: 23,  grasas: 1.5, carbohidratos: 0,   fibra: 0 },
    { id: 'p2', nombre: 'Carne de res magra',         emoji: '🥩', aporte: 26,  unidad: 'g',      porcion_base: 100, calorias: 158, proteinas: 26,  grasas: 5.5, carbohidratos: 0,   fibra: 0 },
    { id: 'p3', nombre: 'Atún en agua',               emoji: '🐟', aporte: 25,  unidad: 'g',      porcion_base: 100, calorias: 116, proteinas: 25,  grasas: 1.0, carbohidratos: 0,   fibra: 0 },
    { id: 'p4', nombre: 'Salmón',                     emoji: '🐠', aporte: 20,  unidad: 'g',      porcion_base: 100, calorias: 208, proteinas: 20,  grasas: 13,  carbohidratos: 0,   fibra: 0 },
    { id: 'p5', nombre: 'Huevo entero',               emoji: '🥚', aporte: 6,   unidad: 'unidad', porcion_base: 1,   calorias: 72,  proteinas: 6,   grasas: 5.0, carbohidratos: 0.4, fibra: 0 },
    { id: 'p6', nombre: 'Claras de huevo',            emoji: '🥚', aporte: 3.6, unidad: 'unidad', porcion_base: 1,   calorias: 17,  proteinas: 3.6, grasas: 0.1, carbohidratos: 0.2, fibra: 0 },
    { id: 'p7', nombre: 'Queso blanco bajo en grasa', emoji: '🧀', aporte: 14,  unidad: 'g',      porcion_base: 100, calorias: 175, proteinas: 14,  grasas: 11,  carbohidratos: 4,   fibra: 0 },
    { id: 'p8', nombre: 'Yogurt griego natural',      emoji: '🥛', aporte: 10,  unidad: 'g',      porcion_base: 100, calorias: 59,  proteinas: 10,  grasas: 0.4, carbohidratos: 3.6, fibra: 0 },
    { id: 'p9', nombre: 'Sardinas en agua',           emoji: '🐟', aporte: 21,  unidad: 'g',      porcion_base: 100, calorias: 185, proteinas: 21,  grasas: 10.5,carbohidratos: 0,   fibra: 0 },
  ],
  carbohidratos: [
    { id: 'c1', nombre: 'Arroz cocido',               emoji: '🍚', aporte: 28, unidad: 'g', porcion_base: 100, calorias: 130, proteinas: 2.7, grasas: 0.3, carbohidratos: 28, fibra: 0.4 },
    { id: 'c2', nombre: 'Pasta cocida',               emoji: '🍝', aporte: 25, unidad: 'g', porcion_base: 100, calorias: 131, proteinas: 5.0, grasas: 1.1, carbohidratos: 25, fibra: 1.8 },
    { id: 'c3', nombre: 'Avena en hojuelas',          emoji: '🌾', aporte: 60, unidad: 'g', porcion_base: 100, calorias: 379, proteinas: 13,  grasas: 6.5, carbohidratos: 60, fibra: 10.1 },
    { id: 'c4', nombre: 'Papa hervida',               emoji: '🥔', aporte: 20, unidad: 'g', porcion_base: 100, calorias: 87,  proteinas: 1.9, grasas: 0.1, carbohidratos: 20, fibra: 1.8 },
    { id: 'c5', nombre: 'Harina PAN / Arepa',         emoji: '🫓', aporte: 80, unidad: 'g', porcion_base: 100, calorias: 363, proteinas: 8.0, grasas: 1.5, carbohidratos: 80, fibra: 4.5 },
    { id: 'c6', nombre: 'Plátano maduro',             emoji: '🍌', aporte: 32, unidad: 'g', porcion_base: 100, calorias: 122, proteinas: 1.3, grasas: 0.4, carbohidratos: 32, fibra: 2.3 },
    { id: 'c7', nombre: 'Pan integral de molde',      emoji: '🍞', aporte: 42, unidad: 'g', porcion_base: 100, calorias: 247, proteinas: 10,  grasas: 3.4, carbohidratos: 42, fibra: 6.8 },
    { id: 'c8', nombre: 'Yuca hervida',               emoji: '🌿', aporte: 38, unidad: 'g', porcion_base: 100, calorias: 160, proteinas: 1.4, grasas: 0.3, carbohidratos: 38, fibra: 1.8 },
    { id: 'c9', nombre: 'Batata / Camote',            emoji: '🍠', aporte: 20, unidad: 'g', porcion_base: 100, calorias: 86,  proteinas: 1.6, grasas: 0.1, carbohidratos: 20, fibra: 3.0 },
  ],
  grasas: [
    { id: 'g1', nombre: 'Aguacate',                   emoji: '🥑', aporte: 15,  unidad: 'g', porcion_base: 100, calorias: 160, proteinas: 2,  grasas: 15,  carbohidratos: 8.5, fibra: 6.7 },
    { id: 'g2', nombre: 'Aceite de oliva',            emoji: '🫒', aporte: 100, unidad: 'g', porcion_base: 100, calorias: 884, proteinas: 0,  grasas: 100, carbohidratos: 0,   fibra: 0 },
    { id: 'g3', nombre: 'Almendras',                  emoji: '🌰', aporte: 50,  unidad: 'g', porcion_base: 100, calorias: 579, proteinas: 21, grasas: 50,  carbohidratos: 22,  fibra: 12.5 },
    { id: 'g4', nombre: 'Maníes / Cacahuates',        emoji: '🥜', aporte: 48,  unidad: 'g', porcion_base: 100, calorias: 567, proteinas: 25, grasas: 48,  carbohidratos: 16,  fibra: 8.5 },
    { id: 'g5', nombre: 'Mantequilla de maní',        emoji: '🥜', aporte: 50,  unidad: 'g', porcion_base: 100, calorias: 588, proteinas: 25, grasas: 50,  carbohidratos: 20,  fibra: 6.0 },
    { id: 'g6', nombre: 'Semillas de chía',           emoji: '🌱', aporte: 31,  unidad: 'g', porcion_base: 100, calorias: 486, proteinas: 17, grasas: 31,  carbohidratos: 42,  fibra: 34.4 },
    { id: 'g7', nombre: 'Aceite de coco',             emoji: '🥥', aporte: 100, unidad: 'g', porcion_base: 100, calorias: 862, proteinas: 0,  grasas: 100, carbohidratos: 0,   fibra: 0 },
  ],
}

const CATEGORIAS = [
  { key: 'proteinas',     label: 'Proteínas'     },
  { key: 'carbohidratos', label: 'Carbohidratos' },
  { key: 'grasas',        label: 'Grasas'        },
]

const META_MACRO = {
  proteinas:     { label: 'Proteínas',     emoji: '🥩', short: 'P', bg: 'bg-red-50',    border: 'border-red-200',    badge: 'bg-red-100 text-red-700',    heading: 'text-red-700'   },
  carbohidratos: { label: 'Carbohidratos', emoji: '🍚', short: 'C', bg: 'bg-amber-50',  border: 'border-amber-200',  badge: 'bg-amber-100 text-amber-700', heading: 'text-amber-700' },
  grasas:        { label: 'Grasas',        emoji: '🥑', short: 'G', bg: 'bg-teal-50',   border: 'border-teal-200',   badge: 'bg-teal-100 text-teal-700',   heading: 'text-teal-700'  },
}

const STORAGE_KEY = 'nuvi_sustitutos_base'

// ── Reglas nutricionales: clasificación por aporte calórico dominante (4/4/9) ──
function clasificarAlimentoCatalogo(row) {
  const nombre = String(row?.nombre || '').trim()
  if (!nombre) return null
  const pb = parseFloat(row?.porcion_base)
  if (!Number.isFinite(pb) || pb <= 0) return null
  const prot100  = ((parseFloat(row.proteinas)     || 0) / pb) * 100
  const carb100  = ((parseFloat(row.carbohidratos) || 0) / pb) * 100
  const gras100  = ((parseFloat(row.grasas)        || 0) / pb) * 100
  const fibra100 = ((parseFloat(row.fibra)         || 0) / pb) * 100
  const kcal100  = ((parseFloat(row.calorias)      || 0) / pb) * 100

  const kcalProt = prot100 * 4
  const kcalCarb = carb100 * 4
  const kcalGras = gras100 * 9
  const maxKcal  = Math.max(kcalProt, kcalCarb, kcalGras)
  if (maxKcal <= 0) return null

  let categoria = 'carbohidratos'
  let aporte    = carb100
  let emoji     = '🍽️'

  if (kcalProt >= kcalCarb && kcalProt >= kcalGras) {
    if (prot100 < 1) return null
    categoria = 'proteinas'
    aporte    = prot100
    emoji     = '🥩'
  } else if (kcalGras > kcalProt && kcalGras >= kcalCarb) {
    if (gras100 < 1) return null
    categoria = 'grasas'
    aporte    = gras100
    emoji     = '🥑'
  } else {
    if (carb100 < 1) return null
    categoria = 'carbohidratos'
    aporte    = carb100
    emoji     = '🌾'
  }

  return {
    id:               `db_${row.id}`,
    dbId:             row.id,
    nombre:           row.nombre,
    emoji,
    aporte:           Math.round(aporte * 10) / 10,
    unidad:           'g',
    porcion_base:     100,
    calorias:         Math.round(kcal100 * 10) / 10,
    proteinas:        Math.round(prot100 * 10) / 10,
    grasas:           Math.round(gras100 * 10) / 10,
    carbohidratos:    Math.round(carb100 * 10) / 10,
    fibra:            Math.round(fibra100 * 10) / 10,
    es_personalizado: !!row.es_personalizado,
    fuente:           'catalogo',
    categoria,
  }
}

// ── Carga base rápida + ítems custom locales ─────────────────────────────────
function cargarDesdeStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return ALIMENTOS_DEFAULT
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.proteinas)) {
      const defaultsMap = new Map(
        Object.values(ALIMENTOS_DEFAULT).flat().map(a => [a.id, a])
      )
      const enrich = (arr, fallback) => (Array.isArray(arr) ? arr : fallback).map(item => {
        const def = defaultsMap.get(item?.id)
        return def ? { ...def, ...item, calorias: item.calorias ?? def.calorias, proteinas: item.proteinas ?? def.proteinas, grasas: item.grasas ?? def.grasas, carbohidratos: item.carbohidratos ?? def.carbohidratos, fibra: item.fibra ?? def.fibra } : item
      })
      return {
        proteinas:     enrich(parsed.proteinas, ALIMENTOS_DEFAULT.proteinas),
        carbohidratos: enrich(parsed.carbohidratos, ALIMENTOS_DEFAULT.carbohidratos),
        grasas:        enrich(parsed.grasas, ALIMENTOS_DEFAULT.grasas),
      }
    }
    return ALIMENTOS_DEFAULT
  } catch {
    return ALIMENTOS_DEFAULT
  }
}

function calcSustituto(alimento, macroObjetivo) {
  const meta   = typeof macroObjetivo === 'number' && !isNaN(macroObjetivo) ? macroObjetivo : 0
  const aporte = parseFloat(alimento?.aporte)
  if (meta <= 0 || isNaN(aporte) || aporte <= 0) {
    return { cantidad: '--', unidad: '', num: 0, kcal: null, fibra: null, porcionAlta: false }
  }

  let num = 0
  let cantidad = '--'
  let unidad = ''
  let ratio = 0

  if (alimento?.unidad === 'unidad') {
    num = Math.round((meta / aporte) * 10) / 10
    cantidad = String(num)
    unidad = num === 1 ? 'unidad' : 'unidades'
    ratio = num
  } else {
    num = Math.round((meta * 100) / aporte)
    cantidad = String(num)
    unidad = 'g'
    ratio = num / (parseFloat(alimento?.porcion_base) || 100)
  }

  const kcal  = alimento?.calorias != null ? Math.round(alimento.calorias * ratio) : null
  const fibra = alimento?.fibra    != null ? Math.round(alimento.fibra * ratio * 10) / 10 : null
  const porcionAlta = alimento?.unidad !== 'unidad' && num > 400

  return { cantidad, unidad, num, kcal, fibra, porcionAlta }
}

// ── Componente principal ──────────────────────────────────────────────────────
export default function ModalSustitutos({ isOpen, onClose, macroTargets = {}, activeBlocks = [], distribution = {} }) {

  // ── TODOS LOS HOOKS PRIMERO — antes de cualquier return condicional ──────────
  const [baseAlimentos, setBaseAlimentos]     = useState(() => cargarDesdeStorage())
  const [catalogoFoods, setCatalogoFoods]     = useState({ proteinas: [], carbohidratos: [], grasas: [] })
  const [loadingCatalog, setLoadingCatalog]   = useState(false)
  const [catalogLoaded, setCatalogLoaded]     = useState(false)
  const [catalogError, setCatalogError]       = useState(null)
  const [searchQuery, setSearchQuery]         = useState('')
  const [filtroFuente, setFiltroFuente]       = useState('todos') // 'todos' | 'rapidos' | 'personalizados'

  const [seleccionados, setSeleccionados]     = useState([])
  const [selectedMeal, setSelectedMeal]       = useState('desayuno')
  const [gestionOpen, setGestionOpen]         = useState(false)
  const [form, setForm]                       = useState({ nombre: '', aporte: '', unidad: 'g', categoria: 'proteinas' })
  const [formError, setFormError]             = useState('')
  const [copiado, setCopiado]                 = useState(false)
  const [copyError, setCopyError]             = useState(false)

  // Persistir base rápida/custom local en localStorage
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(baseAlimentos)) } catch {}
  }, [baseAlimentos])

  // Cargar TODOS los alimentos disponibles del catálogo en Supabase (paginando de 1000 en 1000)
  useEffect(() => {
    if (!isOpen || catalogLoaded) return
    let cancelled = false
    const cargarCatalogoCompleto = async () => {
      setLoadingCatalog(true)
      setCatalogError(null)
      try {
        const allRows = []
        const BATCH = 1000
        let from = 0
        while (true) {
          const { data, error } = await supabase
            .from('alimentos')
            .select('id, nombre, porcion_base, calorias, proteinas, grasas, carbohidratos, fibra, es_personalizado')
            .order('nombre', { ascending: true })
            .range(from, from + BATCH - 1)
          if (error) throw error
          if (!data || data.length === 0) break
          allRows.push(...data)
          if (data.length < BATCH) break
          from += BATCH
        }

        if (cancelled) return
        const grouped = { proteinas: [], carbohidratos: [], grasas: [] }
        for (const row of allRows) {
          const classified = clasificarAlimentoCatalogo(row)
          if (classified) grouped[classified.categoria].push(classified)
        }
        setCatalogoFoods(grouped)
        setCatalogLoaded(true)
      } catch (err) {
        if (!cancelled) {
          console.error('Error cargando catálogo completo de alimentos:', err)
          setCatalogError('No se pudieron cargar todos los alimentos del catálogo.')
        }
      } finally {
        if (!cancelled) setLoadingCatalog(false)
      }
    }
    cargarCatalogoCompleto()
    return () => { cancelled = true }
  }, [isOpen, catalogLoaded])

  // Distribución respetando los % configurados en PlanNutricional o los estándares por defecto
  const distribucion = useMemo(() => {
    const safeBlocks = Array.isArray(activeBlocks) && activeBlocks.length > 0
      ? activeBlocks
      : ['desayuno', 'almuerzo', 'cena']

    const mapa = {
      desayuno:       { label: 'Desayuno',          pct: 25 },
      media_manana:   { label: 'Media Mañana',      pct: 10 },
      almuerzo:       { label: 'Almuerzo',          pct: 35 },
      merienda_1:     { label: 'Merienda Tarde 1',  pct: 10 },
      merienda_2:     { label: 'Merienda Tarde 2',  pct: 5  },
      merienda:       { label: 'Merienda',          pct: 10 },
      cena:           { label: 'Cena',              pct: 20 },
      merienda_noche: { label: 'Merienda Nocturna', pct: 5  },
    }

    const customSum = safeBlocks.reduce((s, k) => s + (parseFloat(distribution?.[k]) || 0), 0)
    const usarCustom = customSum > 0

    const activos = safeBlocks.map(k => ({
      key:   k,
      label: mapa[k]?.label || k,
      pct:   usarCustom ? (parseFloat(distribution?.[k]) || 0) : (mapa[k]?.pct ?? 10),
    }))
    if (activos.length === 0) return {}

    const totalPct = activos.reduce((s, b) => s + b.pct, 0)
    return activos.reduce((acc, b) => {
      acc[b.key] = {
        key:   b.key,
        label: b.label,
        pct:   totalPct > 0 ? Math.round((b.pct / totalPct) * 100) : Math.round(100 / activos.length),
      }
      return acc
    }, {})
  }, [activeBlocks, distribution])

  // Asegurar que selectedMeal exista dentro de los bloques activos
  useEffect(() => {
    const keys = Object.keys(distribucion)
    if (keys.length > 0 && !distribucion[selectedMeal]) {
      setSelectedMeal(keys[0])
    }
  }, [distribucion, selectedMeal])

  // Fusiona base rápida/custom local + todo el catálogo de Supabase por categoría
  const combinedAlimentos = useMemo(() => {
    const result = { proteinas: [], carbohidratos: [], grasas: [] }
    for (const key of ['proteinas', 'carbohidratos', 'grasas']) {
      const baseList = (baseAlimentos?.[key] || []).filter(b => Number(b?.porcion_base ?? 100) > 0)
      const baseNames = new Set(baseList.map(a => String(a?.nombre || '').trim().toLowerCase()).filter(Boolean))
      const catList = (catalogoFoods?.[key] || []).filter(c => {
        const cleanName = String(c?.nombre || '').trim().toLowerCase()
        return Boolean(cleanName) && !baseNames.has(cleanName) && Number(c?.porcion_base) > 0
      })
      result[key] = [
        ...baseList.map(b => ({
          ...b,
          fuente: String(b.id).startsWith('custom_') ? 'custom_local' : 'rapida',
        })),
        ...catList,
      ]
    }
    return result
  }, [baseAlimentos, catalogoFoods])

  const totalCatalogoCount = useMemo(
    () => combinedAlimentos.proteinas.length + combinedAlimentos.carbohidratos.length + combinedAlimentos.grasas.length,
    [combinedAlimentos]
  )

  // ── Early return condicional ───────────────────────────────────────────────
  if (!isOpen) return null

  // ── Macros seguros ────────────────────────────────────────────────────────
  const totalProteinas     = Number(macroTargets?.proteinas)     || 0
  const totalGrasas        = Number(macroTargets?.grasas)        || 0
  const totalCarbohidratos = Number(macroTargets?.carbohidratos) || 0
  const totalFibra         = Number(macroTargets?.fibra)         || 0

  const pctBloque = (distribucion[selectedMeal]?.pct || 0) / 100
  const objetivos = {
    proteinas:     Math.round(totalProteinas     * pctBloque * 10) / 10,
    carbohidratos: Math.round(totalCarbohidratos * pctBloque * 10) / 10,
    grasas:        Math.round(totalGrasas        * pctBloque * 10) / 10,
    fibra:         Math.round(totalFibra         * pctBloque * 10) / 10,
  }

  const mealOptions = Object.entries(distribucion)
  const totalSeleccionados = seleccionados.length
  const qNorm = searchQuery.trim().toLowerCase()

  const filterItems = (items) => items.filter(a => {
    if (!a?.id) return false
    if (filtroFuente === 'rapidos' && a.fuente === 'catalogo') return false
    if (filtroFuente === 'personalizados' && !a.es_personalizado && a.fuente !== 'custom_local') return false
    if (qNorm && !String(a.nombre || '').toLowerCase().includes(qNorm)) return false
    return true
  })

  // ── Handlers ─────────────────────────────────────────────────────────────
  const toggleSeleccion = (id) => {
    if (!id) return
    setSeleccionados(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id])
  }

  const toggleTodoGrupo = (macroKey, itemsFiltrados) => {
    const ids = itemsFiltrados.map(a => a?.id).filter(Boolean)
    if (ids.length === 0) return
    const todosSeleccionados = ids.every(id => seleccionados.includes(id))
    setSeleccionados(prev =>
      todosSeleccionados
        ? prev.filter(id => !ids.includes(id))
        : [...new Set([...prev, ...ids])]
    )
  }

  const handleAddAlimento = () => {
    setFormError('')
    if (!form.nombre.trim()) { setFormError('El nombre es obligatorio.'); return }
    const aporte = parseFloat(form.aporte)
    if (isNaN(aporte) || aporte <= 0) { setFormError('El aporte debe ser un número positivo.'); return }

    const nuevoAlimento = {
      id:     `custom_${Date.now()}`,
      nombre: form.nombre.trim(),
      emoji:  '⭐',
      aporte,
      unidad: form.unidad,
    }
    setBaseAlimentos(prev => ({
      ...prev,
      [form.categoria]: [nuevoAlimento, ...(prev[form.categoria] || [])],
    }))
    setForm({ nombre: '', aporte: '', unidad: 'g', categoria: 'proteinas' })
    setGestionOpen(false)
  }

  const handleRemoveAlimento = (macroKey, id) => {
    setBaseAlimentos(prev => ({
      ...prev,
      [macroKey]: (prev[macroKey] || []).filter(a => a?.id !== id),
    }))
    setSeleccionados(prev => prev.filter(s => s !== id))
  }

  const handleCopiar = async () => {
    const mealLabel = distribucion[selectedMeal]?.label || String(selectedMeal)
    const mealPct   = String(distribucion[selectedMeal]?.pct || 0)
    let texto = `\uD83D\uDD04 *Opciones de Sustitutos para ${mealLabel}*\n`
    texto += `_(${mealPct}% del plan diario)_\n\n`

    for (const [macroKey, meta] of Object.entries(META_MACRO)) {
      const itemsGrupo = (combinedAlimentos?.[macroKey] || []).filter(a => a?.id && seleccionados.includes(a.id))
      if (itemsGrupo.length === 0) continue
      const metaGramos = String(objetivos[macroKey] || 0)
      texto += `${meta.emoji} *${meta.label} (Meta: ${metaGramos}g):*\n`
      itemsGrupo.forEach(a => {
        const { cantidad, unidad, kcal, fibra } = calcSustituto(a, objetivos[macroKey])
        const extra = [
          kcal != null ? `${kcal} kcal` : null,
          fibra != null && fibra > 0 ? `${fibra}g fib` : null,
        ].filter(Boolean).join(' · ')
        texto += `  \u2022 ${a.nombre}: ${cantidad} ${unidad}${extra ? ` (${extra})` : ''}\n`
      })
      texto += '\n'
    }

    if (seleccionados.length === 0) {
      texto += '_(Selecciona alimentos con el checkbox para exportar.)_'
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Portapapeles no disponible')
      }
      await navigator.clipboard.writeText(texto)
      setCopyError(false)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch (err) {
      console.warn('No se pudo copiar al portapapeles:', err)
      setCopiado(false)
      setCopyError(true)
      setTimeout(() => setCopyError(false), 3000)
    }
  }

  // ── JSX ───────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-violet-100 p-2 rounded-lg text-violet-600">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">Motor de Sustitutos por Macro</h2>
                <span className="text-[11px] font-bold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">
                  {loadingCatalog ? 'Cargando catálogo…' : `${totalCatalogoCount} alimentos`}
                </span>
              </div>
              <p className="text-sm text-slate-500">Clasificados por macronutriente dominante (4/4/9 kcal) · Selecciona con ✓ y exporta.</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector de comida + metas del bloque */}
        <div className="px-6 py-3 border-b border-slate-100 bg-slate-50 shrink-0 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="text-sm font-semibold text-slate-700 shrink-0">Tiempo de Comida:</label>
            <select
              value={selectedMeal}
              onChange={e => setSelectedMeal(e.target.value)}
              className="max-w-xs px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500 cursor-pointer"
            >
              {mealOptions.map(([key, info]) => (
                <option key={key} value={key}>
                  {String(info.label)} — {String(info.pct)}%
                </option>
              ))}
            </select>

            {totalProteinas > 0 || totalCarbohidratos > 0 ? (
              <div className="flex flex-wrap items-center gap-2 ml-auto">
                <span className="text-xs font-bold text-slate-400 uppercase">Meta bloque:</span>
                <span className="px-2.5 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">🥩 {String(objetivos.proteinas)}g</span>
                <span className="px-2.5 py-1 bg-amber-100 text-amber-700 rounded-full text-xs font-bold">🍚 {String(objetivos.carbohidratos)}g</span>
                <span className="px-2.5 py-1 bg-teal-100 text-teal-700 rounded-full text-xs font-bold">🥑 {String(objetivos.grasas)}g</span>
                {objetivos.fibra > 0 && (
                  <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-full text-xs font-bold">🌾 {String(objetivos.fibra)}g fib</span>
                )}
              </div>
            ) : (
              <span className="ml-auto px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold rounded-lg">
                ⚠️ Calcula los requerimientos primero
              </span>
            )}
          </div>

          {/* Buscador y filtros del catálogo completo */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar entre todos los alimentos del catálogo INN y personalizados…"
                className="w-full pl-9 pr-8 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 text-xs font-semibold">
              {[
                { key: 'todos',          label: 'Todos'          },
                { key: 'rapidos',        label: 'Base rápida'    },
                { key: 'personalizados', label: 'Personalizados' },
              ].map(tab => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFiltroFuente(tab.key)}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    filtroFuente === tab.key
                      ? 'bg-violet-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setCatalogLoaded(false)}
              disabled={loadingCatalog}
              title="Recargar catálogo desde Supabase"
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {loadingCatalog ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Actualizar
            </button>
          </div>
          {catalogError && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">{catalogError}</p>
          )}
        </div>

        {/* Acordeón: Gestión de Alimentos */}
        <div className="px-6 pt-3 pb-0 shrink-0">
          <button
            type="button"
            onClick={() => setGestionOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-2 bg-violet-50 hover:bg-violet-100 border border-violet-200 rounded-xl transition-colors cursor-pointer"
          >
            <span className="text-xs sm:text-sm font-semibold text-violet-700 flex items-center gap-2">
              <Plus className="w-4 h-4" /> Añadir alimento rápido personalizado a la lista
            </span>
            {gestionOpen ? <ChevronUp className="w-4 h-4 text-violet-500" /> : <ChevronDown className="w-4 h-4 text-violet-500" />}
          </button>

          {gestionOpen && (
            <div className="mt-2 mb-3 p-4 bg-violet-50/60 border border-violet-200 rounded-xl space-y-3 animate-in slide-in-from-top-2 duration-200">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nombre *</label>
                  <input
                    type="text"
                    placeholder="Ej. Pavo molido"
                    value={form.nombre}
                    onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Aporte (macro g) *</label>
                  <input
                    type="number"
                    placeholder="Ej. 22"
                    min="0.1"
                    step="0.1"
                    value={form.aporte}
                    onChange={e => setForm(f => ({ ...f, aporte: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Unidad de medida</label>
                  <select
                    value={form.unidad}
                    onChange={e => setForm(f => ({ ...f, unidad: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500 bg-white cursor-pointer"
                  >
                    <option value="g">Por cada 100g</option>
                    <option value="unidad">Por unidad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Categoría</label>
                  <select
                    value={form.categoria}
                    onChange={e => setForm(f => ({ ...f, categoria: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-violet-500 bg-white cursor-pointer"
                  >
                    {CATEGORIAS.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                  </select>
                </div>
              </div>

              {formError && <p className="text-xs text-red-600 font-medium">{formError}</p>}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleAddAlimento}
                  className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 text-white text-sm font-semibold rounded-lg hover:bg-violet-700 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Añadir a la base
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Cuerpo — 3 columnas */}
        <div className="flex-1 overflow-y-auto px-6 pt-3 pb-6 bg-slate-50">
          {loadingCatalog && totalCatalogoCount <= 25 && (
            <div className="flex items-center justify-center gap-2 py-3 text-xs text-violet-700 font-medium">
              <Loader2 className="w-4 h-4 animate-spin" /> Cargando todos los alimentos del catálogo…
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {Object.entries(META_MACRO).map(([macroKey, meta]) => {
              const items      = filterItems(combinedAlimentos?.[macroKey] || [])
              const idsGrupo   = items.map(a => a?.id).filter(Boolean)
              const todosMarca = idsGrupo.length > 0 && idsGrupo.every(id => seleccionados.includes(id))

              return (
                <div key={macroKey} className={`rounded-xl border ${meta.border} overflow-hidden shadow-sm flex flex-col bg-white`}>

                  {/* Cabecera columna */}
                  <div className={`${meta.bg} px-4 py-3 border-b ${meta.border} shrink-0`}>
                    <div className="flex items-center justify-between">
                      <h3 className={`font-bold text-sm uppercase tracking-wide flex items-center gap-1.5 ${meta.heading}`}>
                        <span>{meta.emoji}</span>
                        <span>{meta.label}</span>
                        <span className="text-[11px] font-bold opacity-75">({items.length})</span>
                      </h3>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={todosMarca}
                          onChange={() => toggleTodoGrupo(macroKey, items)}
                          className="w-3.5 h-3.5 cursor-pointer"
                        />
                        Todos
                      </label>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Meta bloque: <span className="font-bold">{String(objetivos[macroKey] ?? '--')}g</span>
                    </p>
                  </div>

                  {/* Filas con scroll independiente */}
                  <div className="bg-white divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                    {items.length === 0 && (
                      <p className="px-4 py-6 text-xs text-slate-400 text-center">
                        {searchQuery ? 'Sin coincidencias en este grupo.' : 'Sin alimentos. Añade uno arriba.'}
                      </p>
                    )}
                    {items.map(alimento => {
                      const { cantidad, unidad, kcal, fibra, porcionAlta } = calcSustituto(alimento, objetivos[macroKey])
                      const checked      = seleccionados.includes(alimento.id)
                      const esCustomLoc  = alimento.fuente === 'custom_local'
                      const esCustomDb   = alimento.es_personalizado
                      const esRapida     = alimento.fuente === 'rapida'

                      return (
                        <div
                          key={alimento.id}
                          onClick={() => toggleSeleccion(alimento.id)}
                          className={`flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-colors ${checked ? meta.bg : 'hover:bg-slate-50'}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSeleccion(alimento.id)}
                            onClick={e => e.stopPropagation()}
                            className="w-4 h-4 shrink-0 cursor-pointer rounded"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="shrink-0 text-sm">{alimento.emoji}</span>
                              <span className="text-sm font-medium text-slate-800 truncate leading-tight" title={alimento.nombre}>
                                {String(alimento.nombre)}
                              </span>
                              {(esCustomLoc || esCustomDb) && (
                                <span className="text-[9px] bg-violet-100 text-violet-700 px-1 py-0.5 rounded font-bold shrink-0">
                                  CUSTOM
                                </span>
                              )}
                              {esRapida && (
                                <Sparkles className="w-3 h-3 text-amber-500 shrink-0" title="Referencia rápida de intercambio" />
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-400 mt-0.5">
                              <span>{alimento.aporte}g {meta.short}/{alimento.unidad === 'unidad' ? 'u' : '100g'}</span>
                              {kcal != null && <span className="text-orange-600 font-semibold">· {kcal} kcal</span>}
                              {fibra != null && fibra > 0 && <span className="text-emerald-600 font-semibold">· {fibra}g fib</span>}
                              {porcionAlta && <span className="text-amber-600 font-semibold">· porción alta</span>}
                            </div>
                          </div>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${checked ? meta.badge : 'bg-slate-100 text-slate-600'}`}>
                            {cantidad !== '--' ? `${cantidad} ${unidad}` : '--'}
                          </span>
                          {esCustomLoc && (
                            <button
                              type="button"
                              onClick={e => { e.stopPropagation(); handleRemoveAlimento(macroKey, alimento.id) }}
                              className="shrink-0 p-1 text-slate-300 hover:text-red-500 transition-colors"
                              title="Eliminar alimento"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>

          <p className="mt-4 text-xs text-slate-400 text-center">
            * Regla nutricional: clasificación por macronutriente calórico dominante (Atwater 4/4/9 kcal/g). Las cantidades cubren el 100% del macro del bloque; combina alimentos para balancear calorías y fibra.
          </p>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <p className="text-sm text-slate-500">
            {totalSeleccionados > 0
              ? <span className="font-semibold text-violet-700">{totalSeleccionados} seleccionado{totalSeleccionados > 1 ? 's' : ''}</span>
              : <span className="text-slate-400">Marca los checkboxes para exportar.</span>
            }
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleCopiar}
              disabled={totalSeleccionados === 0}
              className={`flex items-center gap-2 text-white px-5 py-2.5 rounded-xl font-semibold text-sm shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                copyError
                  ? 'bg-red-600 hover:bg-red-700 shadow-red-200'
                  : 'bg-violet-600 hover:bg-violet-700 shadow-violet-200'
              }`}
            >
              {copiado ? <Check className="w-4 h-4" /> : <ClipboardCopy className="w-4 h-4" />}
              {copyError ? 'Error al copiar' : copiado ? '¡Copiado!' : 'Copiar Sustitutos'}
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
