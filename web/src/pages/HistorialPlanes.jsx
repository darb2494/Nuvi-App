import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { supabase } from '../lib/supabaseClient'
import {
  Loader2, ClipboardList, Flame, Beef, Droplets, Wheat, Sprout, X, Calendar,
  CopyPlus, Trash2, Bookmark, Package, ShoppingCart, FileText
} from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
import ModalListaCompras from '../components/ModalListaCompras'
import DossierIntegralPrint from '../components/DossierIntegralPrint'
import ExportDashboardModal from '../components/ExportDashboardModal'
import { normalizeGenero } from '../lib/genero'
import { fetchPerfilProfesionalActual } from '../lib/pdfBranding'

// ── Mapeo de bloques a etiquetas legibles ──────────────────────────────────────
const MEAL_LABELS = {
  desayuno:       { label: 'Desayuno',          color: 'bg-amber-100 text-amber-700'     },
  media_manana:   { label: 'Media Mañana',      color: 'bg-orange-100 text-orange-700'   },
  almuerzo:       { label: 'Almuerzo',          color: 'bg-teal-100 text-teal-700'       },
  merienda_1:     { label: 'Merienda Tarde 1',  color: 'bg-emerald-100 text-emerald-700' },
  merienda_2:     { label: 'Merienda Tarde 2',  color: 'bg-emerald-100 text-emerald-700' },
  merienda:       { label: 'Merienda',          color: 'bg-emerald-100 text-emerald-700' },
  cena:           { label: 'Cena',              color: 'bg-indigo-100 text-indigo-700'   },
  merienda_noche: { label: 'Merienda Nocturna', color: 'bg-indigo-100 text-indigo-700'   },
}

const FORMULA_LABELS = {
  mifflin:      'Mifflin-St Jeor',
  harris:       'Harris-Benedict',
  calorimetria: 'Calorimetría Directa',
}

function formatFecha(iso) {
  return new Date(iso).toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric'
  })
}

// ── Recalcula macros de un ingrediente en base a cantidad/porción ──────────────
function calcIngMacros(ing) {
  const ratio = (parseFloat(ing.cantidad) || 0) / (parseFloat(ing.porcion_base) || 100)
  // Acepta tanto formato 'calorias' (Supabase/historial) como '_calorias' (estado local)
  return {
    calorias:      Math.round(((ing._calorias ?? ing.calorias) || 0) * ratio * 10) / 10,
    proteinas:     Math.round(((ing._proteinas ?? ing.proteinas) || 0) * ratio * 10) / 10,
    grasas:        Math.round(((ing._grasas ?? ing.grasas) || 0) * ratio * 10) / 10,
    carbohidratos: Math.round(((ing._carbohidratos ?? ing.carbohidratos) || 0) * ratio * 10) / 10,
    fibra:         Math.round(((ing._fibra ?? ing.fibra) || 0) * ratio * 10) / 10,
  }
}

function sumMacros(list) {
  return list.reduce((acc, m) => ({
    calorias:      acc.calorias      + (m.calorias      || 0),
    proteinas:     acc.proteinas     + (m.proteinas     || 0),
    grasas:        acc.grasas        + (m.grasas        || 0),
    carbohidratos: acc.carbohidratos + (m.carbohidratos || 0),
    fibra:         acc.fibra         + (m.fibra         || 0),
  }), { calorias: 0, proteinas: 0, grasas: 0, carbohidratos: 0, fibra: 0 })
}

// Devuelve los macros de una entrada (receta o alimento suelto) guardada en Supabase
function getMacrosEntry(entry) {
  if (entry.tipo === 'receta') {
    const ings = entry.ingredientes || []
    return sumMacros(ings.map(ing => ing.macros ?? calcIngMacros(ing)))
  }
  // Alimento suelto: usa los macros pre-calculados guardados, o recalcula
  return entry.macros ?? calcIngMacros(entry)
}

// ── Macros en chips ────────────────────────────────────────────────────────────
function MacroChips({ m, size = 'sm' }) {
  const base = size === 'xs' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-0.5'
  return (
    <div className="flex items-center gap-1 flex-wrap">
      <span className={`${base} font-bold bg-orange-100 text-orange-700 rounded`}>
        {Math.round(m.calorias)} kcal
      </span>
      <span className={`${base} font-bold bg-red-50 text-red-600 rounded`}>
        {Math.round(m.proteinas)}P
      </span>
      <span className={`${base} font-bold bg-amber-50 text-amber-600 rounded`}>
        {Math.round(m.grasas)}G
      </span>
      <span className={`${base} font-bold bg-lime-50 text-lime-700 rounded`}>
        {Math.round(m.carbohidratos)}C
      </span>
      <span className={`${base} font-bold bg-emerald-50 text-emerald-700 rounded`}>
        {Math.round(m.fibra || 0)}F
      </span>
    </div>
  )
}

// ── Sub-componente: renderiza un bloque (ej. Desayuno) con sus entries ──────────
function BloqueDetalle({ entries, meta }) {
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden mb-3">
      {/* Cabecera del bloque */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-100">
        <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider ${meta.color}`}>
          {meta.label}
        </span>
        {entries.length > 0 && (
          <MacroChips m={sumMacros(entries.map(getMacrosEntry))} size="xs" />
        )}
      </div>

      {entries.length === 0 ? (
        <p className="px-4 py-3 text-sm text-slate-400 italic">Sin entradas registradas.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {entries.map((entry, idx) => {
            const entryMacros = getMacrosEntry(entry)
            const isReceta = entry.tipo === 'receta'

            return (
              <div key={idx} className={isReceta ? 'bg-indigo-50/30' : ''}>
                {/* Fila principal: Receta o Alimento suelto */}
                <div className={`flex items-center justify-between px-4 py-2.5 ${isReceta ? 'border-b border-indigo-100/60' : ''}`}>
                  <div className="flex items-center gap-2 min-w-0">
                    {isReceta ? (
                      <div className="bg-indigo-100 text-indigo-600 p-1 rounded flex-shrink-0">
                        <Bookmark className="w-3 h-3" />
                      </div>
                    ) : (
                      <div className="bg-slate-100 text-slate-500 p-1 rounded flex-shrink-0">
                        <Package className="w-3 h-3" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className={`text-sm font-bold truncate ${isReceta ? 'text-indigo-900' : 'text-slate-800'}`}>
                        {entry.nombre}
                      </p>
                      {!isReceta && entry.cantidad && (
                        <p className="text-[10px] text-slate-400">{entry.cantidad}g</p>
                      )}
                      {isReceta && (
                        <p className="text-[10px] text-indigo-400 font-semibold">
                          {(entry.ingredientes || []).length} ingredientes
                        </p>
                      )}
                    </div>
                  </div>
                  <MacroChips m={entryMacros} size="xs" />
                </div>

                {/* Sub-lista de ingredientes (solo para recetas) */}
                {isReceta && (entry.ingredientes || []).length > 0 && (
                  <table className="w-full text-xs border-collapse">
                    <tbody>
                      {(entry.ingredientes || []).map((ing, iIdx) => {
                        const ingM = ing.macros ?? calcIngMacros(ing)
                        return (
                          <tr key={iIdx} className="hover:bg-indigo-50/50 border-b border-indigo-50 last:border-0">
                            <td className="pl-10 pr-3 py-1.5 text-slate-600 font-medium max-w-[180px]">
                              <span className="truncate block" title={ing.nombre}>↳ {ing.nombre}</span>
                            </td>
                            <td className="px-3 py-1.5 text-slate-400 whitespace-nowrap">
                              {ing.cantidad}g
                            </td>
                            <td className="px-2 py-1.5 text-orange-600 font-bold text-right whitespace-nowrap">
                              {Math.round(ingM.calorias)} kcal
                            </td>
                            <td className="px-2 py-1.5 text-red-600 font-bold text-right whitespace-nowrap">
                              {Math.round(ingM.proteinas)}g P
                            </td>
                            <td className="px-2 py-1.5 text-amber-600 font-bold text-right whitespace-nowrap">
                              {Math.round(ingM.grasas)}g G
                            </td>
                            <td className="px-2 py-1.5 text-lime-700 font-bold text-right whitespace-nowrap">
                              {Math.round(ingM.carbohidratos)}g C
                            </td>
                            <td className="pr-4 py-1.5 text-emerald-700 font-bold text-right whitespace-nowrap">
                              {Math.round(ingM.fibra || 0)}g F
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── Normaliza plan.menu al formato {bloque: [entries]} independientemente de si
// viene como objeto plano (formato antiguo) o como array de menús (formato nuevo).
// Si es multi-menú, fusiona todos los menús mostrando cada uno con su nombre.
function normalizePlanMenu(rawMenu) {
  if (!rawMenu) return { mergedMeals: {}, multiMenus: [] }

  // Formato nuevo: array de { id, nombre, meals: { bloque: [...] } }
  if (Array.isArray(rawMenu)) {
    const multiMenus = rawMenu
    // Para el cálculo de totales y los bloques_activos usamos el primer menú como referencia
    // pero mostramos cada menú por separado en el render
    return { mergedMeals: rawMenu[0]?.meals || {}, multiMenus }
  }

  // Formato antiguo: { bloque: [...entries] }
  return { mergedMeals: rawMenu, multiMenus: [] }
}

// ── Modal de Detalle de Plan (Lectura Jerárquica) ──────────────────────────────
function DetalleModal({ plan, onClose }) {
  const [comprasOpen, setComprasOpen] = useState(false)

  const { mergedMeals, multiMenus } = useMemo(
    () => (plan ? normalizePlanMenu(plan.menu) : { mergedMeals: {}, multiMenus: [] }),
    [plan]
  )
  const isMultiMenu = multiMenus.length > 0
  const menusForCompras = useMemo(
    () => (isMultiMenu ? multiMenus : [{ id: 'unico', nombre: 'Menú', meals: mergedMeals }]),
    [isMultiMenu, multiMenus, mergedMeals]
  )

  if (!plan) return null

  const req  = plan.requerimientos || {}
  const activeBlocks = (Array.isArray(plan.bloques_activos) && plan.bloques_activos.length > 0)
    ? plan.bloques_activos
    : Object.keys(mergedMeals)

  // Calcula el total real del menú sumando TODOS los menús y todos sus bloques activos
  const totalMenu = isMultiMenu
    ? sumMacros(
        multiMenus.flatMap(m =>
          activeBlocks.flatMap(bloque =>
            ((m.meals || {})[bloque] || []).map(getMacrosEntry)
          )
        )
      )
    : sumMacros(
        activeBlocks.flatMap(bloque =>
          (mergedMeals[bloque] || []).map(getMacrosEntry)
        )
      )

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-6 pb-6 px-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl animate-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white rounded-t-2xl z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-teal-600" />
              Plan del {formatFecha(plan.fecha_creacion)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Fórmula: <span className="font-semibold">{FORMULA_LABELS[req.formula] || req.formula || '—'}</span>
              {' · '}Objetivo: <span className="font-semibold text-indigo-600">{req.calorias} kcal</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setComprasOpen(true)}
              className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
              title="Lista de compras"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              Lista de Compras
            </button>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Resumen de requerimientos vs. real del menú */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-4 relative">
            {/* Objetivo */}
            <div className="space-y-2 relative">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Objetivo Calculado</p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[
                  { label: 'Calorías', value: req.calorias,              unit: 'kcal' },
                  { label: 'Prot',     value: req.macros_g?.proteinas,   unit: 'g'    },
                  { label: 'Grasas',   value: req.macros_g?.grasas,      unit: 'g'    },
                  { label: 'Carbos',   value: req.macros_g?.carbohidratos, unit: 'g'  },
                  { label: 'Fibra',    value: req.macros_g?.fibra ?? (req.calorias ? Math.round((req.calorias / 1000) * 14) : 0), unit: 'g' },
                  { label: 'Agua',     value: req.agua_ml ? (req.agua_ml / 1000).toFixed(1) : 0, unit: 'L' },
                ].map(({ label, value, unit }) => (
                  <div key={label} className="flex flex-col items-center p-2 rounded-xl bg-slate-100/50 border border-dashed border-slate-300">
                    <p className="text-[10px] font-semibold text-slate-400">{label}</p>
                    <p className="text-sm font-bold text-slate-500 leading-none mt-1">{value}</p>
                    <p className="text-[9px] text-slate-400">{unit}</p>
                  </div>
                ))}
              </div>
              {/* Divisor vertical (solo visible en pantallas grandes) */}
              <div className="hidden sm:block absolute -right-2 top-0 bottom-0 w-px bg-slate-200" />
            </div>
            {/* Real del menú */}
            <div className="space-y-2 sm:pl-4">
              <p className="text-[10px] font-bold text-slate-900 uppercase tracking-wider">Total Real del Menú</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {[
                  { label: 'Calorías', value: totalMenu.calorias,      unit: 'kcal', icon: Flame,    color: 'bg-orange-50 text-orange-700 border-orange-100' },
                  { label: 'Prot',     value: totalMenu.proteinas,     unit: 'g',    icon: Beef,     color: 'bg-red-50 text-red-700 border-red-100'       },
                  { label: 'Grasas',   value: totalMenu.grasas,        unit: 'g',    icon: Droplets, color: 'bg-amber-50 text-amber-700 border-amber-100'   },
                  { label: 'Carbos',   value: totalMenu.carbohidratos, unit: 'g',    icon: Wheat,    color: 'bg-lime-50 text-lime-700 border-lime-100'     },
                  { label: 'Fibra',    value: totalMenu.fibra || 0,    unit: 'g',    icon: Sprout,   color: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
                ].map(({ label, value, unit, icon: Icon, color }) => (
                  <div key={label} className={`flex flex-col items-center p-2 rounded-xl border shadow-sm ${color}`}>
                    <Icon className="w-3.5 h-3.5 mb-0.5 opacity-80" />
                    <p className="text-[10px] font-bold opacity-80">{label}</p>
                    <p className="text-sm font-black leading-none mt-0.5">{Math.round(value ?? 0)}</p>
                    <p className="text-[9px] font-semibold opacity-70">{unit}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bloques del menú — renderizado jerárquico, soporta multi-menú y formato antiguo */}
        <div className="p-6 space-y-5">
          {isMultiMenu ? (
            /* ── Formato NUEVO: array de menús ────────────────────────── */
            multiMenus.map((menuItem, menuIdx) => (
              <div key={menuItem.id || menuIdx}>
                {/* Título del sub-menú */}
                {multiMenus.length > 1 && (
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider px-2">
                      {menuItem.nombre || `Menú ${menuIdx + 1}`}
                    </span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>
                )}
                {activeBlocks.map((bloque) => {
                  const entries = (menuItem.meals || {})[bloque] || []
                  const meta = MEAL_LABELS[bloque] || { label: bloque, color: 'bg-slate-100 text-slate-600' }
                  return (
                    <BloqueDetalle
                      key={bloque}
                      bloque={bloque}
                      entries={entries}
                      meta={meta}
                    />
                  )
                })}
              </div>
            ))
          ) : (
            /* ── Formato ANTIGUO: objeto plano {bloque: [entries]} ────── */
            activeBlocks.map((bloque) => {
              const entries = mergedMeals[bloque] || []
              const meta = MEAL_LABELS[bloque] || { label: bloque, color: 'bg-slate-100 text-slate-600' }
              return (
                <BloqueDetalle
                  key={bloque}
                  bloque={bloque}
                  entries={entries}
                  meta={meta}
                />
              )
            })
          )}
        </div>

      </div>

      <ModalListaCompras
        isOpen={comprasOpen}
        onClose={() => setComprasOpen(false)}
        menus={menusForCompras}
        activeBlocks={activeBlocks}
      />
    </div>
  )
}

// ── Componente Principal: HistorialPlanes ─────────────────────────────────────
export default function HistorialPlanes({ pacienteId, paciente, pacienteData, onCargarPlan }) {
  const [planes, setPlanes]                     = useState([])
  const [loading, setLoading]                   = useState(true)
  const [planDetalle, setPlanDetalle]           = useState(null)
  const [deletingId, setDeletingId]             = useState(null)
  const [planParaExportar, setPlanParaExportar] = useState(null)
  const [showExportModal, setShowExportModal]   = useState(false)
  const [printConfig, setPrintConfig]           = useState(null)
  const [listaDietocalculos, setListaDietocalculos] = useState([])
  const [loadingDietocalculos, setLoadingDietocalculos] = useState(false)
  const [dietocalculoParaDossier, setDietocalculoParaDossier] = useState(null)
  const [perfilProfesional, setPerfilProfesional] = useState(null)
  const [medidasHistorial, setMedidasHistorial] = useState([])

  const dossierRef = useRef(null)

  const fetchPerfilPro = useCallback(async () => {
    const p = await fetchPerfilProfesionalActual()
    if (p) setPerfilProfesional(p)
  }, [])

  const fetchDietocalculosPaciente = useCallback(async () => {
    if (!pacienteId) return
    setLoadingDietocalculos(true)
    try {
      const { data, error } = await supabase
        .from('dietocalculos_smae')
        .select('*')
        .eq('paciente_id', pacienteId)
        .order('fecha_creacion', { ascending: false })
      if (!error) {
        setListaDietocalculos(data || [])
      }
    } catch (e) {
      console.warn('No se pudieron cargar dietocálculos SMAE:', e)
    } finally {
      setLoadingDietocalculos(false)
    }
  }, [pacienteId])

  const fechaDocParsed = planParaExportar?.fecha_creacion ? new Date(planParaExportar.fecha_creacion) : null
  const fechaDocValida = fechaDocParsed && !Number.isNaN(fechaDocParsed.getTime())
    ? fechaDocParsed.toISOString().split('T')[0]
    : 'Nutricional'

  const handlePrintAction = useReactToPrint({
    contentRef: dossierRef,
    documentTitle: `Dossier_Plan_${fechaDocValida}`,
  })

  const handleAbrirExport = (plan) => {
    setPlanParaExportar(plan)
    setShowExportModal(true)
    fetchDietocalculosPaciente()
    fetchPerfilPro()
  }

  const handleGenerarPDF = (configuracion) => {
    const selectedDieto = configuracion?.dietocalculoSeleccionado
      || listaDietocalculos.find(d => d.id === configuracion?.dietocalculoId)
      || null
    setDietocalculoParaDossier(configuracion?.incluirDietocalculo ? selectedDieto : null)
    setPrintConfig(configuracion)
    setShowExportModal(false)
    setTimeout(() => {
      handlePrintAction()
    }, 150)
  }

  useEffect(() => {
    if (!pacienteId) return
    const fetchPlanes = async () => {
      setLoading(true)
      try {
        const [planesRes, anamnesisRes] = await Promise.allSettled([
          supabase
            .from('planes_nutricionales')
            .select('id, fecha_creacion, bloques_activos, requerimientos, menu')
            .eq('paciente_id', pacienteId)
            .order('fecha_creacion', { ascending: false }),
          supabase
            .from('anamnesis')
            .select('id')
            .eq('paciente_id', pacienteId)
            .maybeSingle()
        ])

        if (planesRes.status === 'fulfilled') {
          if (planesRes.value.error) throw planesRes.value.error
          const sorted = (planesRes.value.data || []).sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion))
          setPlanes(sorted)
        }

        const anamnesisId = anamnesisRes.status === 'fulfilled' ? anamnesisRes.value.data?.id : null
        if (anamnesisId) {
          const { data: medidasData, error: medidasError } = await supabase
            .from('medidas_antropometricas')
            .select('fecha_medicion, peso_kg, talla_cm, masa_grasa_pct, masa_muscular_kg, indice_cintura_cadera, datos_isak')
            .eq('anamnesis_id', anamnesisId)
            .order('fecha_medicion', { ascending: true })
          if (!medidasError && Array.isArray(medidasData)) {
            const formattedMedidas = medidasData.map(m => {
              const dateObj = new Date(m.fecha_medicion)
              if (!Number.isNaN(dateObj.getTime())) {
                dateObj.setMinutes(dateObj.getMinutes() + dateObj.getTimezoneOffset())
              }
              const pesoVal = m.peso_kg != null && m.peso_kg !== '' ? Number(m.peso_kg) : null
              const tallaVal = m.talla_cm != null && m.talla_cm !== '' ? Number(m.talla_cm) : null
              const imcVal = pesoVal && tallaVal && tallaVal > 0
                ? Number((pesoVal / Math.pow(tallaVal / 100, 2)).toFixed(1))
                : null
              return {
                fecha: !Number.isNaN(dateObj.getTime())
                  ? dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
                  : '--',
                peso: pesoVal,
                talla: tallaVal,
                imc: imcVal,
                porcentajeGrasa: m.masa_grasa_pct != null && m.masa_grasa_pct !== '' ? Number(m.masa_grasa_pct) : null,
                masaMuscular: m.masa_muscular_kg != null && m.masa_muscular_kg !== '' ? Number(m.masa_muscular_kg) : null,
                icc: m.indice_cintura_cadera != null && m.indice_cintura_cadera !== '' ? Number(m.indice_cintura_cadera) : null,
                datosIsak: m.datos_isak || null
              }
            })
            setMedidasHistorial(formattedMedidas)
          }
        } else {
          setMedidasHistorial([])
        }
      } catch (err) {
        console.error('Error al cargar historial:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchPlanes()
    fetchPerfilPro()
  }, [pacienteId, fetchPerfilPro])

  const handleEliminar = async (plan) => {
    const ok = window.confirm(
      `¿Eliminar el plan del ${formatFecha(plan.fecha_creacion)}?\nEsta acción no se puede deshacer.`
    )
    if (!ok) return
    setDeletingId(plan.id)
    try {
      const { error } = await supabase
        .from('planes_nutricionales')
        .delete()
        .eq('id', plan.id)
      if (error) throw error
      setPlanes(prev => prev.filter(p => p.id !== plan.id))
      if (planDetalle?.id === plan.id) setPlanDetalle(null)
      if (planParaExportar?.id === plan.id) setPlanParaExportar(null)
    } catch (err) {
      console.error('Error al eliminar plan:', err)
      alert(`Error al eliminar: ${err.message}`)
    } finally {
      setDeletingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    )
  }

  if (planes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4 text-slate-300">
          <ClipboardList className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-1">Sin planes registrados</h3>
        <p className="text-sm text-slate-500 max-w-xs">
          Aún no se ha guardado ningún plan nutricional para este paciente. Ve a la pestaña "Plan Nutricional" para crear uno.
        </p>
      </div>
    )
  }

  const planesOrdenados = [...planes].sort((a, b) => new Date(b.fecha_creacion) - new Date(a.fecha_creacion))

  const pacienteNombre = paciente 
    ? `${paciente.first_name || ''} ${paciente.last_name || ''}`.trim() 
    : (pacienteData?.nombre || 'Paciente')

  const ultimaMedida = medidasHistorial.length > 0 ? medidasHistorial[medidasHistorial.length - 1] : null

  const datosParaImprimir = planParaExportar ? {
    pacienteId,
    nombre: pacienteNombre,
    edad: pacienteData?.edad ?? null,
    sexo: normalizeGenero(pacienteData?.sexo),
    peso: ultimaMedida?.peso ?? pacienteData?.peso ?? null,
    talla: ultimaMedida?.talla ?? pacienteData?.altura ?? null,
    imc: ultimaMedida?.imc ?? pacienteData?.imc ?? null,
    porcentajeGrasa: ultimaMedida?.porcentajeGrasa ?? pacienteData?.porcentajeGrasa ?? null,
    masaMuscular: ultimaMedida?.masaMuscular ?? pacienteData?.masaMuscular ?? null,
    icc: ultimaMedida?.icc ?? pacienteData?.icc ?? null,
    datosIsak: ultimaMedida?.datosIsak || null,
    historial: medidasHistorial,
    fecha: formatFecha(planParaExportar.fecha_creacion),
    plan: planParaExportar,
    requerimientos: planParaExportar.requerimientos,
    menu: planParaExportar.menu,
    paciente,
    pacienteData,
  } : null

  return (
    <div className="space-y-4 animate-in slide-in-from-bottom-2 fade-in duration-300 pb-10">

      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Historial de Planes</h2>
          <p className="text-sm text-slate-500">{planesOrdenados.length} plan{planesOrdenados.length > 1 ? 'es' : ''} guardado{planesOrdenados.length > 1 ? 's' : ''}</p>
        </div>
      </div>

      {/* Timeline */}
      <div className="relative">
        <div className="absolute left-5 top-0 bottom-0 w-0.5 bg-slate-200" />

        <div className="space-y-4">
          {planesOrdenados.map((plan, idx) => {
            const req    = plan.requerimientos || {}
            const { mergedMeals } = normalizePlanMenu(plan.menu)
            const bloques = (Array.isArray(plan.bloques_activos) && plan.bloques_activos.length > 0)
              ? plan.bloques_activos
              : Object.keys(mergedMeals)
            const isDeleting = deletingId === plan.id

            return (
              <div key={plan.id} className="relative flex gap-4 pl-12">
                {/* Dot */}
                <div className={`absolute left-3.5 top-5 w-3 h-3 rounded-full border-2 border-white shadow-sm ${idx === 0 ? 'bg-teal-500' : 'bg-slate-300'}`} />

                {/* Tarjeta */}
                <div className={`flex-1 bg-white rounded-2xl border shadow-sm overflow-hidden transition-shadow hover:shadow-md ${idx === 0 ? 'border-teal-200' : 'border-slate-200'} ${isDeleting ? 'opacity-50 pointer-events-none' : ''}`}>

                  {/* Cabecera */}
                  <div className={`flex items-center justify-between px-5 py-3 ${idx === 0 ? 'bg-teal-50/60' : 'bg-slate-50/60'}`}>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <span className="font-semibold text-slate-800">{formatFecha(plan.fecha_creacion)}</span>
                      {idx === 0 && (
                        <span className="text-[10px] font-bold bg-teal-600 text-white px-2 py-0.5 rounded-full">ÚLTIMO</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 font-medium">
                        {FORMULA_LABELS[req.formula] || req.formula || '—'}
                      </span>
                      {/* Botón Eliminar */}
                      <button
                        onClick={() => handleEliminar(plan)}
                        disabled={isDeleting}
                        title="Eliminar plan"
                        className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      >
                        {isDeleting
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Trash2 className="w-3.5 h-3.5" />
                        }
                      </button>
                    </div>
                  </div>

                  {/* Macros del objetivo */}
                  <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="grid grid-cols-4 gap-3">
                      {[
                        { label: 'kcal',   value: req.calorias,                icon: Flame,    color: 'text-orange-600' },
                        { label: 'Prot',   value: req.macros_g?.proteinas,     icon: Beef,     color: 'text-red-600'    },
                        { label: 'Grasas', value: req.macros_g?.grasas,        icon: Droplets, color: 'text-amber-600'  },
                        { label: 'Carbos', value: req.macros_g?.carbohidratos, icon: Wheat,    color: 'text-lime-700'   },
                      ].map(({ label, value, icon: Icon, color }) => (
                        <div key={label} className="flex flex-col items-center">
                          <Icon className={`w-4 h-4 mb-0.5 ${color}`} />
                          <p className={`text-base font-black leading-none ${color}`}>{Math.round(value ?? 0)}</p>
                          <p className="text-[10px] text-slate-400 font-semibold">{label}</p>
                        </div>
                      ))}
                    </div>

                    {/* Chips de bloques activos + botones de acción */}
                    <div className="flex flex-col sm:items-end gap-2">
                      <div className="flex flex-wrap gap-1.5 justify-end">
                        {bloques.map(b => {
                          const meta = MEAL_LABELS[b]
                          if (!meta) return null
                          return (
                            <span key={b} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.color}`}>
                              {meta.label}
                            </span>
                          )
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {/* Exportar Dossier de este plan */}
                        <button
                          onClick={() => handleAbrirExport(plan)}
                          className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:border-teal-500 hover:text-teal-600 bg-white text-slate-700 text-xs font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
                          title="Exportar dossier de este plan específico"
                        >
                          <FileText className="w-3.5 h-3.5 text-teal-600" />
                          📄 Exportar Dossier
                        </button>
                        {/* Ver Menú */}
                        <button
                          onClick={() => setPlanDetalle(plan)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          Ver Menú
                        </button>
                        {/* Cargar como base */}
                        <button
                          onClick={() => onCargarPlan?.(plan)}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <CopyPlus className="w-3.5 h-3.5" />
                          Usar como base
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Modal de Detalle */}
      {planDetalle && (
        <DetalleModal plan={planDetalle} onClose={() => setPlanDetalle(null)} />
      )}

      {/* Modal de Configuración de Exportación */}
      {showExportModal && (
        <ExportDashboardModal
          isOpen={showExportModal}
          onClose={() => {
            setShowExportModal(false)
            setPlanParaExportar(null)
          }}
          onExport={handleGenerarPDF}
          pacienteId={pacienteId}
          tenantId={paciente?.tenant_id}
          pacienteNombre={pacienteNombre}
          listaDietocalculos={listaDietocalculos}
          loadingDietocalculos={loadingDietocalculos}
          perfilProfesional={perfilProfesional}
        />
      )}

      {/* Plantilla Maestra Oculta para Impresión (Off-Screen absoluto para Recharts) */}
      {planParaExportar && (
        <div className="absolute -left-[10000px] top-0 w-full pointer-events-none" aria-hidden="true">
          <DossierIntegralPrint
            ref={dossierRef}
            config={printConfig}
            themeConfig={printConfig?.themeConfig}
            perfilProfesional={perfilProfesional}
            dietocalculo={dietocalculoParaDossier}
            dossierAnexos={printConfig?.dossierAnexos}
            datos={datosParaImprimir}
            data={datosParaImprimir}
          />
        </div>
      )}
    </div>
  )
}
