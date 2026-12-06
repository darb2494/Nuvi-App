import { useState, useEffect, useMemo, useRef } from 'react'
import {
  X, FileDown, User, BarChart2, Utensils, TrendingUp, Ruler, Compass,
  Calculator, Sparkles, ShieldCheck, Layers, CheckCircle2, AlertCircle,
  Loader2, FileText
} from 'lucide-react'

// ── Configuración por defecto del Dossier ────────────────────────────────────
const BASE_DEFAULT_CONFIG = {
  datosGenerales:      true,
  graficaCompCorp:     true,
  planNutricional:     true,
  incluirDietocalculo: false,
  graficaProgreso:     true,
  tablasISAK:          false,
  somatocarta:         false,
}

// ── Mapa hacia las claves que usa DossierIntegralPrint ───────────────────────
export function buildDossierConfig(exportConfig, dietocalculoSeleccionado = null) {
  const hasSelectedDieto = Boolean(exportConfig.incluirDietocalculo && dietocalculoSeleccionado)
  return {
    // Claves legado que ya consume DossierIntegralPrint
    basicos:       Boolean(exportConfig.datosGenerales),
    plan:          Boolean(exportConfig.planNutricional),
    antropometria: Boolean(exportConfig.datosGenerales || exportConfig.graficaCompCorp),
    indices:       Boolean(exportConfig.tablasISAK || exportConfig.somatocarta),
    // Claves granulares + Dietocálculo SMAE
    ...exportConfig,
    incluirDietocalculo:      hasSelectedDieto,
    dietocalculoId:           hasSelectedDieto ? (dietocalculoSeleccionado?.id || null) : null,
    dietocalculoSeleccionado: hasSelectedDieto ? dietocalculoSeleccionado : null,
  }
}

function formatShortDate(iso) {
  if (!iso) return 'Sin fecha'
  try {
    return new Date(iso).toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  } catch {
    return 'Sin fecha'
  }
}

// ── Switch accesible ─────────────────────────────────────────────────────────
function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        if (!disabled) onChange(!checked)
      }}
      className={`relative inline-flex h-5.5 w-10 flex-shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
        disabled
          ? 'bg-slate-200 cursor-not-allowed opacity-60'
          : checked
            ? 'bg-teal-600 cursor-pointer'
            : 'bg-slate-300 cursor-pointer hover:bg-slate-400/70'
      }`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none inline-block h-4.5 w-4.5 rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
          checked ? 'translate-x-4.5' : 'translate-x-0'
        }`}
      />
    </button>
  )
}

// ── Tarjeta seleccionable estándar ───────────────────────────────────────────
function SectionCard({ icon: Icon, title, description, checked, onChange, accent = 'teal', badge = null, disabled = false, children }) {
  const activeStyles = accent === 'indigo'
    ? 'bg-indigo-50/70 border-indigo-200 shadow-xs'
    : 'bg-teal-50/60 border-teal-200 shadow-xs'

  const activeIconStyles = accent === 'indigo'
    ? 'bg-indigo-100 text-indigo-700'
    : 'bg-teal-100 text-teal-700'

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      onClick={() => { if (!disabled) onChange(!checked) }}
      onKeyDown={(e) => {
        if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          onChange(!checked)
        }
      }}
      className={`rounded-xl border p-3 transition-all select-none ${
        disabled
          ? 'bg-slate-50/80 border-slate-200/80 opacity-80 cursor-not-allowed'
          : checked
            ? `${activeStyles} cursor-pointer`
            : 'bg-white border-slate-200/80 hover:border-slate-300 cursor-pointer'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
            disabled
              ? 'bg-slate-100 text-slate-400'
              : checked
                ? activeIconStyles
                : 'bg-slate-100 text-slate-400'
          }`}>
            <Icon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className={`text-xs font-bold truncate ${checked && !disabled ? 'text-slate-900' : 'text-slate-600'}`}>
                {title}
              </p>
              {badge}
            </div>
            <p className="text-[11px] text-slate-400 leading-snug mt-0.5 line-clamp-1">
              {description}
            </p>
          </div>
        </div>
        <Toggle checked={checked} onChange={onChange} disabled={disabled} />
      </div>
      {children}
    </div>
  )
}

// ── Mini-hoja wireframe para el Mapa Gráfico en Vivo ─────────────────────────
function MiniSheet({ pageNumber, title, tag, accentColor = 'bg-teal-600', children }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200/90 shadow-xs overflow-hidden transition-all duration-200 animate-in fade-in slide-in-from-right-2">
      {/* Mini membrete superior */}
      <div className="px-3 py-1.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${accentColor}`} />
          <span className="text-[10px] font-extrabold text-slate-800 truncate">{title}</span>
        </div>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 shrink-0">
          Hoja {pageNumber}{tag ? ` · ${tag}` : ''}
        </span>
      </div>
      {/* Cuerpo gráfico wireframe */}
      <div className="p-2.5 space-y-2">
        {children}
      </div>
      {/* Mini pie de firma/sello */}
      <div className="px-3 py-1 border-t border-slate-100 flex items-center justify-between text-[8px] text-slate-400 bg-slate-50/40">
        <span>Nuvi · Membrete clínico</span>
        <span>Firma &amp; Sello</span>
      </div>
    </div>
  )
}

// ── Componente Principal ─────────────────────────────────────────────────────
export default function ExportDashboardModal({
  isOpen,
  onClose,
  onExport,
  pacienteNombre,
  listaDietocalculos = [],
  loadingDietocalculos = false,
}) {
  const safeListaDieto = useMemo(
    () => (Array.isArray(listaDietocalculos) ? listaDietocalculos : []),
    [listaDietocalculos]
  )
  const hasDietocalculo = safeListaDieto.length > 0

  const [config, setConfig] = useState(BASE_DEFAULT_CONFIG)
  const [selectedDietoId, setSelectedDietoId] = useState('')
  const userTouchedDietoRef = useRef(false)

  // Reiniciar estado limpio cuando el modal se abre
  useEffect(() => {
    if (!isOpen) return
    userTouchedDietoRef.current = false
    setConfig({
      ...BASE_DEFAULT_CONFIG,
      incluirDietocalculo: safeListaDieto.length > 0,
    })
    setSelectedDietoId(safeListaDieto[0]?.id || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  // Sincronización defensiva si listaDietocalculos llega asíncronamente después de abrir
  useEffect(() => {
    if (!isOpen) return
    if (safeListaDieto.length === 0) {
      setSelectedDietoId('')
      setConfig(prev => (prev.incluirDietocalculo ? { ...prev, incluirDietocalculo: false } : prev))
      return
    }
    setSelectedDietoId(prevId => (
      prevId && safeListaDieto.some(d => d.id === prevId) ? prevId : safeListaDieto[0].id
    ))
    if (!userTouchedDietoRef.current) {
      setConfig(prev => (prev.incluirDietocalculo ? prev : { ...prev, incluirDietocalculo: true }))
    }
  }, [isOpen, safeListaDieto])

  const selectedDietocalculo = useMemo(
    () => safeListaDieto.find(d => d.id === selectedDietoId) || safeListaDieto[0] || null,
    [safeListaDieto, selectedDietoId]
  )

  if (!isOpen) return null

  const setKey = (key) => (val) => {
    if (key === 'incluirDietocalculo') {
      userTouchedDietoRef.current = true
    }
    setConfig(prev => ({ ...prev, [key]: val }))
  }

  // Presets de 1 clic
  const applyPreset = (presetId) => {
    userTouchedDietoRef.current = true
    if (presetId === 'paciente') {
      setConfig({
        datosGenerales:      true,
        graficaCompCorp:     true,
        planNutricional:     true,
        incluirDietocalculo: hasDietocalculo,
        graficaProgreso:     true,
        tablasISAK:          false,
        somatocarta:         false,
      })
    } else if (presetId === 'alimentacion') {
      setConfig({
        datosGenerales:      true,
        graficaCompCorp:     false,
        planNutricional:     true,
        incluirDietocalculo: hasDietocalculo,
        graficaProgreso:     false,
        tablasISAK:          false,
        somatocarta:         false,
      })
    } else if (presetId === 'completo') {
      setConfig({
        datosGenerales:      true,
        graficaCompCorp:     true,
        planNutricional:     true,
        incluirDietocalculo: hasDietocalculo,
        graficaProgreso:     true,
        tablasISAK:          true,
        somatocarta:         true,
      })
    }
  }

  // Detectar qué preset coincide actualmente
  const activePreset = (() => {
    const isPaciente =
      config.datosGenerales &&
      config.graficaCompCorp &&
      config.planNutricional &&
      config.incluirDietocalculo === hasDietocalculo &&
      config.graficaProgreso &&
      !config.tablasISAK &&
      !config.somatocarta
    if (isPaciente) return 'paciente'

    const isAlimentacion =
      config.datosGenerales &&
      !config.graficaCompCorp &&
      config.planNutricional &&
      config.incluirDietocalculo === hasDietocalculo &&
      !config.graficaProgreso &&
      !config.tablasISAK &&
      !config.somatocarta
    if (isAlimentacion) return 'alimentacion'

    const isCompleto =
      config.datosGenerales &&
      config.graficaCompCorp &&
      config.planNutricional &&
      config.incluirDietocalculo === hasDietocalculo &&
      config.graficaProgreso &&
      config.tablasISAK &&
      config.somatocarta
    if (isCompleto) return 'completo'

    return 'custom'
  })()

  const activeSectionsCount = [
    config.datosGenerales,
    config.graficaCompCorp,
    config.planNutricional,
    config.incluirDietocalculo && Boolean(selectedDietocalculo),
    config.graficaProgreso,
    config.tablasISAK,
    config.somatocarta,
  ].filter(Boolean).length

  // Construir hojas activas para la Vista Previa Gráfica en el orden exacto del PDF
  const previewPages = []
  if (config.datosGenerales || config.graficaCompCorp) {
    previewPages.push({
      key: 'portada',
      title: config.datosGenerales && config.graficaCompCorp
        ? 'Portada + Composición Corporal'
        : config.datosGenerales
          ? 'Datos Generales & Biométricos'
          : 'Composición Corporal',
      tag: 'Inicio',
      accentColor: 'bg-teal-600',
      render: () => (
        <div className="space-y-1.5">
          {config.datosGenerales && (
            <div className="grid grid-cols-4 gap-1">
              {['Peso', '% Grasa', 'Músculo', 'IMC'].map(lbl => (
                <div key={lbl} className="bg-slate-50 border border-slate-200/70 rounded p-1 text-center">
                  <div className="text-[7px] font-bold text-slate-400 uppercase">{lbl}</div>
                  <div className="h-2 w-6 mx-auto mt-0.5 rounded bg-teal-500/30" />
                </div>
              ))}
            </div>
          )}
          {config.graficaCompCorp && (
            <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-100 rounded p-1.5">
              <div className="flex items-end gap-1.5 h-7 px-1">
                <div className="w-3 h-6 bg-teal-500 rounded-t-xs" />
                <div className="w-3 h-4 bg-rose-400 rounded-t-xs" />
                <div className="w-3 h-3 bg-blue-400 rounded-t-xs" />
              </div>
              <div className="flex-1 space-y-1">
                <div className="h-1.5 w-4/5 bg-slate-200 rounded" />
                <div className="h-1.5 w-3/5 bg-slate-200 rounded" />
                <div className="h-1.5 w-2/3 bg-slate-200 rounded" />
              </div>
            </div>
          )}
        </div>
      ),
    })
  }

  if (config.planNutricional) {
    previewPages.push({
      key: 'plan',
      title: 'Plan Nutricional & Menú',
      tag: 'Menú',
      accentColor: 'bg-amber-500',
      render: () => (
        <div className="space-y-1.5">
          <div className="grid grid-cols-4 gap-1">
            {['bg-amber-100', 'bg-rose-100', 'bg-amber-100', 'bg-teal-100'].map((c, idx) => (
              <div key={idx} className={`${c} rounded h-4`} />
            ))}
          </div>
          <div className="space-y-1">
            <div className="border border-slate-200/80 rounded p-1 bg-slate-50/70">
              <div className="h-1.5 w-16 bg-slate-400/50 rounded mb-1" />
              <div className="h-1.5 w-full bg-slate-200 rounded" />
            </div>
            <div className="border border-slate-200/80 rounded p-1 bg-slate-50/70">
              <div className="h-1.5 w-20 bg-slate-400/50 rounded mb-1" />
              <div className="h-1.5 w-5/6 bg-slate-200 rounded" />
            </div>
          </div>
        </div>
      ),
    })
  }

  if (config.incluirDietocalculo && selectedDietocalculo) {
    previewPages.push({
      key: 'smae',
      title: 'Dietocálculo & Equivalentes SMAE',
      tag: `${selectedDietocalculo?.dietosintetico?.kcalMeta || '--'} kcal`,
      accentColor: 'bg-emerald-600',
      render: () => (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[8px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/80 rounded px-1.5 py-0.5">
            <span className="truncate">{selectedDietocalculo?.nombre || 'Control SMAE'}</span>
            <span className="shrink-0 ml-1">{formatShortDate(selectedDietocalculo?.fecha_creacion)}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-3.5 bg-teal-50 border border-teal-200/60 rounded" />
            <div className="h-3.5 bg-amber-50 border border-amber-200/60 rounded" />
            <div className="h-3.5 bg-rose-50 border border-rose-200/60 rounded" />
          </div>
          <div className="border border-slate-200/80 rounded p-1 space-y-1">
            <div className="grid grid-cols-5 gap-1">
              <div className="col-span-2 h-1.5 bg-slate-300 rounded" />
              <div className="h-1.5 bg-teal-300 rounded" />
              <div className="h-1.5 bg-slate-200 rounded" />
              <div className="h-1.5 bg-slate-200 rounded" />
            </div>
            <div className="grid grid-cols-5 gap-1">
              <div className="col-span-2 h-1.5 bg-slate-200 rounded" />
              <div className="h-1.5 bg-teal-200 rounded" />
              <div className="h-1.5 bg-slate-200 rounded" />
              <div className="h-1.5 bg-slate-200 rounded" />
            </div>
          </div>
        </div>
      ),
    })
  }

  if (config.graficaProgreso) {
    previewPages.push({
      key: 'progreso',
      title: 'Evolución y Progreso Histórico',
      tag: 'Curva',
      accentColor: 'bg-sky-600',
      render: () => (
        <div className="space-y-1.5">
          <div className="h-8 bg-slate-50 border border-slate-200/70 rounded flex items-center justify-center px-2">
            <svg viewBox="0 0 120 26" className="w-full h-6">
              <polyline
                fill="none"
                stroke="#0d9488"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="4,20 35,16 68,11 114,5"
              />
              <polyline
                fill="none"
                stroke="#f43f5e"
                strokeWidth="1.6"
                strokeDasharray="3 2"
                points="4,8 35,11 68,14 114,18"
              />
            </svg>
          </div>
          <div className="grid grid-cols-4 gap-1">
            <div className="h-1.5 bg-slate-200 rounded" />
            <div className="h-1.5 bg-teal-200 rounded" />
            <div className="h-1.5 bg-rose-200 rounded" />
            <div className="h-1.5 bg-blue-200 rounded" />
          </div>
        </div>
      ),
    })
  }

  if (config.tablasISAK || config.somatocarta) {
    previewPages.push({
      key: 'especialista',
      title: config.tablasISAK && config.somatocarta
        ? 'Tablas ISAK + Somatocarta'
        : config.tablasISAK
          ? 'Cineantropometría ISAK'
          : 'Somatocarta & Índices Clínicos',
      tag: 'Especialista',
      accentColor: 'bg-indigo-600',
      render: () => (
        <div className="space-y-1.5">
          {config.tablasISAK && (
            <div className="grid grid-cols-2 gap-1.5">
              <div className="border border-indigo-100 bg-indigo-50/40 rounded p-1 space-y-1">
                <div className="h-1.5 w-10 bg-indigo-300 rounded" />
                <div className="h-1 w-full bg-slate-200 rounded" />
                <div className="h-1 w-4/5 bg-slate-200 rounded" />
              </div>
              <div className="border border-indigo-100 bg-indigo-50/40 rounded p-1 space-y-1">
                <div className="h-1.5 w-10 bg-indigo-300 rounded" />
                <div className="h-1 w-full bg-slate-200 rounded" />
                <div className="h-1 w-4/5 bg-slate-200 rounded" />
              </div>
            </div>
          )}
          {config.somatocarta && (
            <div className="grid grid-cols-3 gap-1">
              <div className="h-4 bg-indigo-50 border border-indigo-200/70 rounded" />
              <div className="h-4 bg-indigo-50 border border-indigo-200/70 rounded" />
              <div className="h-4 bg-indigo-50 border border-indigo-200/70 rounded" />
            </div>
          )}
        </div>
      ),
    })
  }

  const estimatedPages = previewPages.length

  const handleExport = () => {
    if (activeSectionsCount === 0) return
    onExport(buildDossierConfig(config, selectedDietocalculo))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200/80">

        {/* ── ENCABEZADO FIJO ────────────────────────────────────────────── */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 bg-gradient-to-br from-teal-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-md shadow-teal-200/70 shrink-0">
              <FileDown className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight truncate">
                Generar Dossier del Paciente
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">
                {pacienteNombre
                  ? <>Personaliza el PDF clínico de <span className="font-bold text-slate-700">{pacienteNombre}</span></>
                  : 'Selecciona las secciones y previsualiza la estructura del documento'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors shrink-0 cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── CUERPO DE 2 COLUMNAS EN DESKTOP ────────────────────────────── */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">

          {/* ── COLUMNA IZQUIERDA (60%): PRESETS Y CATEGORÍAS ─────────── */}
          <div className="lg:w-[60%] lg:overflow-y-auto p-5 sm:p-6 space-y-5 lg:border-r border-slate-100">

            {/* Barra de Plantillas Rápidas (Presets de 1 clic) */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-slate-600 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  Plantillas Rápidas (1 clic)
                </span>
                {activePreset === 'custom' && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                    Selección personalizada
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => applyPreset('paciente')}
                  className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    activePreset === 'paciente'
                      ? 'bg-teal-600 text-white border-teal-600 shadow-sm shadow-teal-200'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span className="text-xs font-extrabold">Para el Paciente</span>
                    <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                      activePreset === 'paciente' ? 'bg-white/20 text-white' : 'bg-teal-100 text-teal-700'
                    }`}>
                      Recomendado
                    </span>
                  </div>
                  <span className={`text-[10px] mt-1 leading-tight ${
                    activePreset === 'paciente' ? 'text-teal-50' : 'text-slate-400'
                  }`}>
                    Visual, menú, SMAE y progreso
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('alimentacion')}
                  className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    activePreset === 'alimentacion'
                      ? 'bg-teal-600 text-white border-teal-600 shadow-sm shadow-teal-200'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-teal-300 hover:bg-teal-50/40'
                  }`}
                >
                  <span className="text-xs font-extrabold">Solo Alimentación</span>
                  <span className={`text-[10px] mt-1 leading-tight ${
                    activePreset === 'alimentacion' ? 'text-teal-50' : 'text-slate-400'
                  }`}>
                    Datos base, menú y SMAE
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => applyPreset('completo')}
                  className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    activePreset === 'completo'
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 hover:bg-slate-100/60'
                  }`}
                >
                  <span className="text-xs font-extrabold">Expediente Completo</span>
                  <span className={`text-[10px] mt-1 leading-tight ${
                    activePreset === 'completo' ? 'text-slate-300' : 'text-slate-400'
                  }`}>
                    Todo incluyendo tablas ISAK
                  </span>
                </button>
              </div>
            </div>

            {/* Categoría 1: PERFIL Y PROGRESO */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  1. Perfil y Progreso
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                  Paciente
                </span>
              </div>
              <div className="space-y-2">
                <SectionCard
                  icon={User}
                  title="Datos Generales"
                  description="Portada clínica, edad, sexo, peso, talla e IMC actual"
                  checked={config.datosGenerales}
                  onChange={setKey('datosGenerales')}
                  badge={
                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      Base
                    </span>
                  }
                />
                <SectionCard
                  icon={BarChart2}
                  title="Resumen Visual de Composición Corporal"
                  description="Gráfica comparativa de % Grasa vs. Masa Muscular y residual"
                  checked={config.graficaCompCorp}
                  onChange={setKey('graficaCompCorp')}
                />
                <SectionCard
                  icon={TrendingUp}
                  title="Gráfica de Progreso Histórico"
                  description="Curva evolutiva de peso, grasa y músculo entre consultas"
                  checked={config.graficaProgreso}
                  onChange={setKey('graficaProgreso')}
                />
              </div>
            </div>

            {/* Categoría 2: ALIMENTACIÓN */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  2. Alimentación
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100">
                  Menú y SMAE
                </span>
              </div>
              <div className="space-y-2">
                <SectionCard
                  icon={Utensils}
                  title="Plan Nutricional"
                  description="Requerimientos diarios, menú por tiempos de comida, recetas e ingredientes"
                  checked={config.planNutricional}
                  onChange={setKey('planNutricional')}
                />

                {/* Tarjeta inteligente de Dietocálculo SMAE */}
                <SectionCard
                  icon={Calculator}
                  title="Dietocálculo y Equivalentes (SMAE)"
                  description="Cuadro dietosintético, grupos equivalentes y distribución por comidas"
                  checked={hasDietocalculo && config.incluirDietocalculo}
                  onChange={setKey('incluirDietocalculo')}
                  disabled={!hasDietocalculo}
                  badge={
                    loadingDietocalculos ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        Verificando…
                      </span>
                    ) : hasDietocalculo ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Disponible ({safeListaDieto.length})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                        <AlertCircle className="w-2.5 h-2.5" />
                        Sin registro guardado
                      </span>
                    )
                  }
                >
                  {hasDietocalculo && config.incluirDietocalculo && (
                    <div
                      className="mt-2.5 pt-2.5 border-t border-teal-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[11px] font-bold text-teal-800 flex items-center gap-1.5 shrink-0">
                        <Layers className="w-3.5 h-3.5 text-teal-600" />
                        Control SMAE a incluir:
                      </span>
                      <select
                        value={selectedDietocalculo?.id || ''}
                        onChange={(e) => setSelectedDietoId(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full sm:w-auto flex-1 max-w-xs px-2.5 py-1.5 bg-white border border-teal-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 cursor-pointer"
                      >
                        {safeListaDieto.map((reg, idx) => {
                          const kcalStr = reg?.dietosintetico?.kcalMeta ?? reg?.dietosintetico?.metas?.kcal
                          return (
                            <option key={reg.id} value={reg.id}>
                              {reg.nombre || 'Control SMAE'} · {formatShortDate(reg.fecha_creacion)}
                              {kcalStr ? ` (${kcalStr} kcal)` : ''}
                              {idx === 0 ? ' ★ Más reciente' : ''}
                            </option>
                          )
                        })}
                      </select>
                    </div>
                  )}
                </SectionCard>
              </div>
            </div>

            {/* Categoría 3: ANÁLISIS CLÍNICO AVANZADO */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  3. Análisis Clínico Avanzado
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  Especialista
                </span>
              </div>
              <div className="space-y-2">
                <SectionCard
                  icon={Ruler}
                  accent="indigo"
                  title="Tablas ISAK, Pliegues y Puntuaciones Z"
                  description="Perímetros corporales y pliegues cutáneos completos con referencia"
                  checked={config.tablasISAK}
                  onChange={setKey('tablasISAK')}
                />
                <SectionCard
                  icon={Compass}
                  accent="indigo"
                  title="Somatocarta y Somatotipo"
                  description="Clasificación del somatotipo, riesgo cardiovascular (ICC) e índice músculo/grasa"
                  checked={config.somatocarta}
                  onChange={setKey('somatocarta')}
                />
              </div>
            </div>

          </div>

          {/* ── COLUMNA DERECHA (40%): MAPA GRÁFICO EN VIVO ───────────── */}
          <div className="lg:w-[40%] bg-slate-50 p-5 flex flex-col justify-between gap-4 lg:overflow-y-auto">
            <div className="space-y-3">
              {/* Cabecera del mapa en vivo */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                <div>
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-teal-600" />
                    Vista Previa del Dossier
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Orden real de páginas del documento PDF
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-extrabold text-slate-700 shadow-2xs shrink-0">
                  {activeSectionsCount} {activeSectionsCount === 1 ? 'sección' : 'secciones'} · ~{estimatedPages} {estimatedPages === 1 ? 'página' : 'páginas'}
                </span>
              </div>

              {/* Secuencia visual de mini-hojas */}
              {previewPages.length === 0 ? (
                <div className="bg-white/70 border border-dashed border-slate-300 rounded-xl p-6 text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-500">Sin secciones activas</p>
                  <p className="text-[11px] text-slate-400">
                    Activa al menos una tarjeta a la izquierda o elige una plantilla rápida.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {previewPages.map((page, index) => (
                    <MiniSheet
                      key={page.key}
                      pageNumber={index + 1}
                      title={page.title}
                      tag={page.tag}
                      accentColor={page.accentColor}
                    >
                      {page.render()}
                    </MiniSheet>
                  ))}
                </div>
              )}
            </div>

            {/* Sello visual informativo inferior */}
            <div className="bg-white border border-teal-200/80 rounded-xl p-3 flex items-start gap-2.5 shadow-2xs">
              <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <p className="text-[11px] text-slate-600 font-medium leading-snug">
                Incluye membrete, datos del especialista, firma y sello en cada página
              </p>
            </div>
          </div>

        </div>

        {/* ── PIE FIJO DEL MODAL ─────────────────────────────────────────── */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {activeSectionsCount > 0 ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 font-bold">
                  <span className="w-2 h-2 rounded-full bg-teal-500" />
                  {activeSectionsCount} {activeSectionsCount === 1 ? 'sección incluida' : 'secciones incluidas'}
                </span>
                {config.incluirDietocalculo && selectedDietocalculo && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold truncate max-w-[260px]">
                    <Calculator className="w-3 h-3 shrink-0" />
                    <span className="truncate">SMAE: {selectedDietocalculo.nombre || 'Control SMAE'}</span>
                  </span>
                )}
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                Selecciona al menos una sección para generar el PDF
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={activeSectionsCount === 0}
              className="flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold rounded-xl transition-colors shadow-md shadow-teal-200/70 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              Generar Dossier del Paciente
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
