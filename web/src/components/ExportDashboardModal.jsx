import { useState, useEffect, useMemo, useRef } from 'react'
import {
  X, FileDown, User, BarChart2, Utensils, TrendingUp, Ruler, Compass,
  Calculator, Sparkles, ShieldCheck, Layers, CheckCircle2, AlertCircle,
  Loader2, FileText, Palette, ChevronDown, ChevronUp, Check, PenTool, Stamp,
  ArrowLeftRight, SlidersHorizontal, Image as ImageIcon
} from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import ModalPersonalizarIntercambios from './ModalPersonalizarIntercambios'
import {
  EMPTY_DOSSIER_ANEXOS,
  fetchDossierAnexosPaciente,
  normalizeDossierAnexos,
} from '../lib/dossierAnexos'
import { hasRichTextContent } from '../lib/richTextSanitizer'
import {
  ALL_ALIMENTOS_INTERCAMBIOS_IDS,
  TOTAL_ALIMENTOS_INTERCAMBIOS,
} from '../data/listaIntercambiosUCV'
import {
  PDF_COLOR_PALETTES,
  DEFAULT_THEME_CONFIG,
  loadPdfThemePrefs,
  savePdfThemePrefs,
  normalizeHexColor,
  hexToRgba,
  getInitials,
  buildCredencialesLinea,
} from '../lib/pdfBranding'

// ── Configuración por defecto del Dossier ────────────────────────────────────
const BASE_DEFAULT_CONFIG = {
  datosGenerales:                  true,
  graficaCompCorp:                 true,
  planNutricional:                 true,
  incluirDietocalculo:             false,
  incluirListaIntercambiosUCV:     false,
  graficaProgreso:                 true,
  tablasISAK:                      false,
  somatocarta:                     false,
  incluirInformeAntropometrico:    false,
  incluirRecomendacionesGenerales: false,
}

// ── Mapa hacia las claves que usa DossierIntegralPrint ───────────────────────
function buildDossierConfig(
  exportConfig,
  dietocalculoSeleccionado = null,
  themeConfig = DEFAULT_THEME_CONFIG,
  intercambiosPaciente = { excluidos: [], notas_por_grupo: {} },
  dossierAnexos = EMPTY_DOSSIER_ANEXOS
) {
  const hasSelectedDieto = Boolean(exportConfig.incluirDietocalculo && dietocalculoSeleccionado)
  const safeAnexos = normalizeDossierAnexos(dossierAnexos)
  const hasInforme = safeAnexos.informe_antropometrico_urls.length > 0
  const hasRecs = hasRichTextContent(safeAnexos.recomendaciones_generales)
  return {
    // Claves legado que ya consume DossierIntegralPrint
    basicos:       Boolean(exportConfig.datosGenerales),
    plan:          Boolean(exportConfig.planNutricional),
    antropometria: Boolean(exportConfig.datosGenerales || exportConfig.graficaCompCorp),
    indices:       Boolean(exportConfig.tablasISAK || exportConfig.somatocarta),
    // Claves granulares + Dietocálculo SMAE + Lista de Intercambios + Anexos + Tema / Marca
    ...exportConfig,
    incluirDietocalculo:         hasSelectedDieto,
    dietocalculoId:              hasSelectedDieto ? (dietocalculoSeleccionado?.id || null) : null,
    dietocalculoSeleccionado:    hasSelectedDieto ? dietocalculoSeleccionado : null,
    incluirListaIntercambiosUCV: Boolean(exportConfig.incluirListaIntercambiosUCV),
    intercambiosPaciente: {
      excluidos: Array.isArray(intercambiosPaciente?.excluidos) ? intercambiosPaciente.excluidos : [],
      notas_por_grupo: (intercambiosPaciente?.notas_por_grupo && typeof intercambiosPaciente.notas_por_grupo === 'object')
        ? intercambiosPaciente.notas_por_grupo
        : {},
    },
    incluirInformeAntropometrico:    Boolean(exportConfig.incluirInformeAntropometrico && hasInforme),
    incluirRecomendacionesGenerales: Boolean(exportConfig.incluirRecomendacionesGenerales && hasRecs),
    dossierAnexos: {
      informe_antropometrico_urls: safeAnexos.informe_antropometrico_urls,
      recomendaciones_generales:   safeAnexos.recomendaciones_generales,
    },
    themeConfig: {
      colorPrimario:      normalizeHexColor(themeConfig?.colorPrimario, DEFAULT_THEME_CONFIG.colorPrimario),
      estiloEncabezado:   themeConfig?.estiloEncabezado === 'banda' ? 'banda' : 'clean',
      mostrarLogo:        Boolean(themeConfig?.mostrarLogo),
      posicionFirmaSello: ['todas', 'final', 'ocultar'].includes(themeConfig?.posicionFirmaSello)
        ? themeConfig.posicionFirmaSello
        : DEFAULT_THEME_CONFIG.posicionFirmaSello,
      mostrarContacto:    themeConfig?.mostrarContacto !== false,
    },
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

// ── Mini-hoja wireframe reactiva al color y estilo de marca ──────────────────
function MiniSheet({
  pageNumber,
  totalPages,
  title,
  tag,
  themeColor,
  headerStyle,
  showLogo,
  avatarUrl,
  specialistName,
  posicionFirmaSello,
  mostrarContacto,
  children,
}) {
  const isBanda = headerStyle === 'banda'
  const isLastPage = pageNumber === totalPages
  const showFooterSig = posicionFirmaSello === 'todas' || (posicionFirmaSello === 'final' && isLastPage)

  return (
    <div
      className="bg-white rounded-xl border shadow-xs overflow-hidden transition-all duration-200 animate-in fade-in slide-in-from-right-2"
      style={{ borderColor: hexToRgba(themeColor, 0.25) }}
    >
      {/* Mini membrete superior */}
      <div
        className="px-3 py-1.5 flex items-center justify-between gap-2 transition-colors"
        style={
          isBanda
            ? { backgroundColor: themeColor, color: '#ffffff' }
            : {
                backgroundColor: '#ffffff',
                borderBottomWidth: '2px',
                borderBottomStyle: 'solid',
                borderBottomColor: themeColor,
              }
        }
      >
        <div className="flex items-center gap-1.5 min-w-0">
          {showLogo && avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              className="w-3.5 h-3.5 rounded-full object-cover shrink-0 border border-white/60"
            />
          ) : (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: isBanda ? '#ffffff' : themeColor }}
            />
          )}
          <span className={`text-[10px] font-extrabold truncate ${isBanda ? 'text-white' : 'text-slate-800'}`}>
            {title}
          </span>
        </div>
        <span
          className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0"
          style={
            isBanda
              ? { backgroundColor: 'rgba(255,255,255,0.2)', color: '#ffffff' }
              : { backgroundColor: hexToRgba(themeColor, 0.12), color: themeColor }
          }
        >
          Hoja {pageNumber}{tag ? ` · ${tag}` : ''}
        </span>
      </div>

      {/* Cuerpo gráfico wireframe */}
      <div className="p-2.5 space-y-2">
        {children}
      </div>

      {/* Mini pie con contacto y firma/sello según preferencia */}
      <div className="px-3 py-1 border-t border-slate-100 flex items-center justify-between text-[8px] text-slate-400 bg-slate-50/50 gap-2">
        <span className="truncate">
          {specialistName || 'Perfil profesional'}
          {mostrarContacto ? ' · Contacto' : ''}
        </span>
        {showFooterSig ? (
          <span className="font-bold shrink-0" style={{ color: themeColor }}>
            {posicionFirmaSello === 'final' ? 'Validación final' : 'Firma & Sello'}
          </span>
        ) : (
          <span className="shrink-0 text-slate-300">Sin firma</span>
        )}
      </div>
    </div>
  )
}

// ── Componente Principal ─────────────────────────────────────────────────────
export default function ExportDashboardModal({
  isOpen,
  onClose,
  onExport,
  pacienteId = null,
  tenantId = null,
  pacienteNombre,
  listaDietocalculos = [],
  loadingDietocalculos = false,
  perfilProfesional = null,
  intercambiosConfig = null,
  onIntercambiosSaved = null,
  dossierAnexos = null,
}) {
  const safeListaDieto = useMemo(
    () => (Array.isArray(listaDietocalculos) ? listaDietocalculos : []),
    [listaDietocalculos]
  )
  const hasDietocalculo = safeListaDieto.length > 0

  const [config, setConfig] = useState(BASE_DEFAULT_CONFIG)
  const [selectedDietoId, setSelectedDietoId] = useState('')
  const [themeOpen, setThemeOpen] = useState(true)
  const [personalizarOpen, setPersonalizarOpen] = useState(false)
  const [loadingIntercambios, setLoadingIntercambios] = useState(false)
  const [intercambiosPaciente, setIntercambiosPaciente] = useState({
    excluidos: [],
    notas_por_grupo: {},
    _loaded: false,
  })
  const [loadingAnexos, setLoadingAnexos] = useState(false)
  const [anexosPaciente, setAnexosPaciente] = useState(EMPTY_DOSSIER_ANEXOS)
  const [themeConfig, setThemeConfig] = useState(() => {
    const saved = loadPdfThemePrefs()
    return {
      colorPrimario:      saved.colorPrimario,
      estiloEncabezado:   saved.estiloEncabezado,
      mostrarLogo:        saved._hasSavedMostrarLogo ? saved.mostrarLogo : Boolean(perfilProfesional?.avatar_url),
      posicionFirmaSello: saved.posicionFirmaSello,
      mostrarContacto:    saved.mostrarContacto,
    }
  })

  const userTouchedDietoRef = useRef(false)
  const userTouchedLogoRef = useRef(false)
  const userTouchedInformeRef = useRef(false)
  const userTouchedRecsRef = useRef(false)

  // Cargar personalización de intercambios del paciente cuando se abre el modal
  useEffect(() => {
    if (!isOpen) {
      setPersonalizarOpen(false)
      return
    }
    if (intercambiosConfig && intercambiosConfig._loaded) {
      setIntercambiosPaciente(intercambiosConfig)
      return
    }
    if (!pacienteId) {
      setIntercambiosPaciente({ excluidos: [], notas_por_grupo: {}, _loaded: true })
      return
    }
    let cancelled = false
    setLoadingIntercambios(true)
    supabase
      .from('intercambios_paciente')
      .select('excluidos, notas_por_grupo')
      .eq('paciente_id', pacienteId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          console.warn('No se pudo cargar intercambios_paciente:', error.message)
          setIntercambiosPaciente({ excluidos: [], notas_por_grupo: {}, _loaded: false })
        } else if (data) {
          setIntercambiosPaciente({
            excluidos: Array.isArray(data.excluidos) ? data.excluidos : [],
            notas_por_grupo: (data.notas_por_grupo && typeof data.notas_por_grupo === 'object') ? data.notas_por_grupo : {},
            _loaded: true,
          })
        } else {
          setIntercambiosPaciente({ excluidos: [], notas_por_grupo: {}, _loaded: true })
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingIntercambios(false)
      })
    return () => { cancelled = true }
  }, [isOpen, pacienteId, intercambiosConfig])

  // Cargar anexos opcionales (Informe Antropométrico y Recomendaciones Generales) al abrir
  useEffect(() => {
    if (!isOpen) return
    if (!pacienteId) {
      setAnexosPaciente(dossierAnexos ? normalizeDossierAnexos(dossierAnexos) : { ...EMPTY_DOSSIER_ANEXOS, _loaded: true })
      return
    }
    let cancelled = false
    setLoadingAnexos(true)
    fetchDossierAnexosPaciente(pacienteId)
      .then((loaded) => {
        if (!cancelled) setAnexosPaciente(loaded)
      })
      .catch((err) => {
        if (cancelled) return
        console.warn('No se pudo cargar dossier_anexos_paciente:', err?.message || err)
        setAnexosPaciente(dossierAnexos ? normalizeDossierAnexos(dossierAnexos) : { ...EMPTY_DOSSIER_ANEXOS, _loaded: false })
      })
      .finally(() => {
        if (!cancelled) setLoadingAnexos(false)
      })
    return () => { cancelled = true }
  }, [isOpen, pacienteId, dossierAnexos])

  const informeUrls = useMemo(
    () => (Array.isArray(anexosPaciente?.informe_antropometrico_urls) ? anexosPaciente.informe_antropometrico_urls : []),
    [anexosPaciente]
  )
  const recomendacionesTexto = typeof anexosPaciente?.recomendaciones_generales === 'string'
    ? anexosPaciente.recomendaciones_generales
    : ''
  const hasInformeAntropometrico = informeUrls.length > 0
  const hasRecomendacionesGenerales = hasRichTextContent(recomendacionesTexto)

  // Reiniciar estado limpio y rehidratar preferencias al abrir
  useEffect(() => {
    if (!isOpen) return
    userTouchedDietoRef.current = false
    userTouchedInformeRef.current = false
    userTouchedRecsRef.current = false
    const saved = loadPdfThemePrefs()
    userTouchedLogoRef.current = Boolean(saved._hasSavedMostrarLogo)
    setThemeConfig({
      colorPrimario:      saved.colorPrimario,
      estiloEncabezado:   saved.estiloEncabezado,
      mostrarLogo:        saved._hasSavedMostrarLogo ? saved.mostrarLogo : Boolean(perfilProfesional?.avatar_url),
      posicionFirmaSello: saved.posicionFirmaSello,
      mostrarContacto:    saved.mostrarContacto,
    })
    setConfig({
      ...BASE_DEFAULT_CONFIG,
      incluirDietocalculo:             safeListaDieto.length > 0,
      incluirInformeAntropometrico:    hasInformeAntropometrico,
      incluirRecomendacionesGenerales: hasRecomendacionesGenerales,
    })
    setSelectedDietoId(safeListaDieto[0]?.id || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  // Si dossier_anexos_paciente llega después de abrir el modal, activar por defecto si hay contenido
  useEffect(() => {
    if (!isOpen) return
    setConfig(prev => {
      const nextInforme = hasInformeAntropometrico
        ? (userTouchedInformeRef.current ? prev.incluirInformeAntropometrico : true)
        : false
      const nextRecs = hasRecomendacionesGenerales
        ? (userTouchedRecsRef.current ? prev.incluirRecomendacionesGenerales : true)
        : false
      if (
        prev.incluirInformeAntropometrico === nextInforme &&
        prev.incluirRecomendacionesGenerales === nextRecs
      ) {
        return prev
      }
      return {
        ...prev,
        incluirInformeAntropometrico: nextInforme,
        incluirRecomendacionesGenerales: nextRecs,
      }
    })
  }, [isOpen, hasInformeAntropometrico, hasRecomendacionesGenerales])

  // Si perfilProfesional llega después de abrir y el usuario aún no tocó el toggle de logo, auto-activar si hay avatar_url
  useEffect(() => {
    if (!isOpen || userTouchedLogoRef.current) return
    if (perfilProfesional?.avatar_url) {
      setThemeConfig(prev => (prev.mostrarLogo ? prev : { ...prev, mostrarLogo: true }))
    }
  }, [isOpen, perfilProfesional])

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

  const updateTheme = (patch) => {
    if (Object.prototype.hasOwnProperty.call(patch, 'mostrarLogo')) {
      userTouchedLogoRef.current = true
    }
    setThemeConfig(prev => {
      const next = { ...prev, ...patch }
      savePdfThemePrefs(next)
      return next
    })
  }

  const selectedDietocalculo = useMemo(
    () => safeListaDieto.find(d => d.id === selectedDietoId) || safeListaDieto[0] || null,
    [safeListaDieto, selectedDietoId]
  )

  const {
    cleanExcluidosIntercambios,
    activosIntercambios,
    notasIntercambiosCount,
    isIntercambiosPersonalizada,
  } = useMemo(() => {
    const validSet = new Set(ALL_ALIMENTOS_INTERCAMBIOS_IDS)
    const rawEx = Array.isArray(intercambiosPaciente?.excluidos) ? intercambiosPaciente.excluidos : []
    const cleanEx = rawEx.filter(id => validSet.has(id))
    const rawNotas = (intercambiosPaciente?.notas_por_grupo && typeof intercambiosPaciente.notas_por_grupo === 'object')
      ? intercambiosPaciente.notas_por_grupo
      : {}
    const notasCount = Object.values(rawNotas).filter(v => typeof v === 'string' && v.trim().length > 0).length
    return {
      cleanExcluidosIntercambios: cleanEx,
      activosIntercambios: TOTAL_ALIMENTOS_INTERCAMBIOS - cleanEx.length,
      notasIntercambiosCount: notasCount,
      isIntercambiosPersonalizada: cleanEx.length > 0,
    }
  }, [intercambiosPaciente])

  if (!isOpen) return null

  const setKey = (key) => (val) => {
    if (key === 'incluirDietocalculo') {
      userTouchedDietoRef.current = true
    } else if (key === 'incluirInformeAntropometrico') {
      userTouchedInformeRef.current = true
    } else if (key === 'incluirRecomendacionesGenerales') {
      userTouchedRecsRef.current = true
    }
    setConfig(prev => ({ ...prev, [key]: val }))
  }

  // Presets de 1 clic
  const applyPreset = (presetId) => {
    userTouchedDietoRef.current = true
    userTouchedInformeRef.current = true
    userTouchedRecsRef.current = true
    if (presetId === 'paciente') {
      setConfig({
        datosGenerales:                  true,
        graficaCompCorp:                 true,
        planNutricional:                 true,
        incluirDietocalculo:             hasDietocalculo,
        incluirListaIntercambiosUCV:     false,
        graficaProgreso:                 true,
        tablasISAK:                      false,
        somatocarta:                     false,
        incluirInformeAntropometrico:    hasInformeAntropometrico,
        incluirRecomendacionesGenerales: hasRecomendacionesGenerales,
      })
    } else if (presetId === 'alimentacion') {
      setConfig({
        datosGenerales:                  true,
        graficaCompCorp:                 false,
        planNutricional:                 true,
        incluirDietocalculo:             hasDietocalculo,
        incluirListaIntercambiosUCV:     true,
        graficaProgreso:                 false,
        tablasISAK:                      false,
        somatocarta:                     false,
        incluirInformeAntropometrico:    false,
        incluirRecomendacionesGenerales: false,
      })
    } else if (presetId === 'completo') {
      setConfig({
        datosGenerales:                  true,
        graficaCompCorp:                 true,
        planNutricional:                 true,
        incluirDietocalculo:             hasDietocalculo,
        incluirListaIntercambiosUCV:     true,
        graficaProgreso:                 true,
        tablasISAK:                      true,
        somatocarta:                     true,
        incluirInformeAntropometrico:    hasInformeAntropometrico,
        incluirRecomendacionesGenerales: hasRecomendacionesGenerales,
      })
    }
  }

  const activePreset = (() => {
    const isPaciente =
      config.datosGenerales &&
      config.graficaCompCorp &&
      config.planNutricional &&
      config.incluirDietocalculo === hasDietocalculo &&
      !config.incluirListaIntercambiosUCV &&
      config.graficaProgreso &&
      !config.tablasISAK &&
      !config.somatocarta &&
      config.incluirInformeAntropometrico === hasInformeAntropometrico &&
      config.incluirRecomendacionesGenerales === hasRecomendacionesGenerales
    if (isPaciente) return 'paciente'

    const isAlimentacion =
      config.datosGenerales &&
      !config.graficaCompCorp &&
      config.planNutricional &&
      config.incluirDietocalculo === hasDietocalculo &&
      config.incluirListaIntercambiosUCV &&
      !config.graficaProgreso &&
      !config.tablasISAK &&
      !config.somatocarta &&
      !config.incluirInformeAntropometrico &&
      !config.incluirRecomendacionesGenerales
    if (isAlimentacion) return 'alimentacion'

    const isCompleto =
      config.datosGenerales &&
      config.graficaCompCorp &&
      config.planNutricional &&
      config.incluirDietocalculo === hasDietocalculo &&
      config.incluirListaIntercambiosUCV &&
      config.graficaProgreso &&
      config.tablasISAK &&
      config.somatocarta &&
      config.incluirInformeAntropometrico === hasInformeAntropometrico &&
      config.incluirRecomendacionesGenerales === hasRecomendacionesGenerales
    if (isCompleto) return 'completo'

    return 'custom'
  })()

  const activeSectionsCount = [
    config.datosGenerales,
    config.graficaCompCorp,
    config.planNutricional,
    config.incluirDietocalculo && Boolean(selectedDietocalculo),
    config.incluirListaIntercambiosUCV,
    config.graficaProgreso,
    config.tablasISAK,
    config.somatocarta,
    config.incluirInformeAntropometrico && hasInformeAntropometrico,
    config.incluirRecomendacionesGenerales && hasRecomendacionesGenerales,
  ].filter(Boolean).length

  const primaryColor = normalizeHexColor(themeConfig.colorPrimario, '#0d9488')
  const softBg = hexToRgba(primaryColor, 0.1)
  const softBorder = hexToRgba(primaryColor, 0.3)

  // Construir hojas activas para la Vista Previa Gráfica en el orden exacto del PDF
  const previewPages = []
  const showInformeOnPage1 = Boolean(config.incluirInformeAntropometrico && hasInformeAntropometrico)
  if (config.datosGenerales || config.graficaCompCorp || showInformeOnPage1) {
    const page1Parts = [
      config.datosGenerales && 'Portada',
      config.graficaCompCorp && 'Comp. Corporal',
      showInformeOnPage1 && 'Informe Antropométrico',
    ].filter(Boolean)
    const page1Title = page1Parts.length === 3
      ? 'Portada + Comp. Corporal + Informe'
      : page1Parts.length === 2
        ? page1Parts.join(' + ')
        : config.datosGenerales
          ? 'Datos Generales & Biométricos'
          : config.graficaCompCorp
            ? 'Composición Corporal'
            : 'Informe Antropométrico'

    previewPages.push({
      key: 'portada',
      title: page1Title,
      tag: 'Página 1',
      render: () => (
        <div className="space-y-1.5">
          {config.datosGenerales && (
            <div className="grid grid-cols-4 gap-1">
              {['Peso', '% Grasa', 'Músculo', 'IMC'].map(lbl => (
                <div key={lbl} className="bg-slate-50 border border-slate-200/70 rounded p-1 text-center">
                  <div className="text-[7px] font-bold text-slate-400 uppercase">{lbl}</div>
                  <div className="h-2 w-6 mx-auto mt-0.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.35) }} />
                </div>
              ))}
            </div>
          )}
          {config.graficaCompCorp && (
            <div className="flex items-center gap-2 bg-slate-50/80 border border-slate-100 rounded p-1.5">
              <div className="flex items-end gap-1.5 h-7 px-1">
                <div className="w-3 h-6 rounded-t-xs" style={{ backgroundColor: primaryColor }} />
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
          {showInformeOnPage1 && (
            <div
              className={`rounded border border-dashed flex items-center justify-center gap-1.5 transition-all ${
                config.datosGenerales || config.graficaCompCorp ? 'h-7' : 'h-14'
              }`}
              style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[8px] font-bold truncate">
                Informe Antropométrico ({informeUrls.length > 2 ? 'hojas 1–2' : informeUrls.length === 1 ? '1 imagen' : '2 imágenes'})
              </span>
            </div>
          )}
        </div>
      ),
    })

    if (showInformeOnPage1 && informeUrls.length > 2) {
      previewPages.push({
        key: 'informe-extra',
        title: 'Informe Antropométrico (Cont.)',
        tag: `+${informeUrls.length - 2} hoja(s)`,
        render: () => (
          <div
            className="h-9 rounded border border-dashed flex items-center justify-center gap-1.5"
            style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[8px] font-bold">
              Hojas adicionales ({informeUrls.length - 2})
            </span>
          </div>
        ),
      })
    }
  }

  if (config.planNutricional) {
    previewPages.push({
      key: 'plan',
      title: 'Plan Nutricional & Menú',
      tag: 'Menú',
      render: () => (
        <div className="space-y-1.5">
          <div className="grid grid-cols-4 gap-1">
            <div className="bg-amber-100 rounded h-4" />
            <div className="bg-rose-100 rounded h-4" />
            <div className="bg-amber-100 rounded h-4" />
            <div className="rounded h-4" style={{ backgroundColor: softBg, border: `1px solid ${softBorder}` }} />
          </div>
          <div className="space-y-1">
            <div className="border border-slate-200/80 rounded p-1 bg-slate-50/70">
              <div className="h-1.5 w-16 rounded mb-1" style={{ backgroundColor: hexToRgba(primaryColor, 0.45) }} />
              <div className="h-1.5 w-full bg-slate-200 rounded" />
            </div>
            <div className="border border-slate-200/80 rounded p-1 bg-slate-50/70">
              <div className="h-1.5 w-20 rounded mb-1" style={{ backgroundColor: hexToRgba(primaryColor, 0.45) }} />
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
      render: () => (
        <div className="space-y-1.5">
          <div
            className="flex items-center justify-between text-[8px] font-bold rounded px-1.5 py-0.5 border"
            style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
          >
            <span className="truncate">{selectedDietocalculo?.nombre || 'Control SMAE'}</span>
            <span className="shrink-0 ml-1">{formatShortDate(selectedDietocalculo?.fecha_creacion)}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <div className="h-3.5 rounded border" style={{ backgroundColor: softBg, borderColor: softBorder }} />
            <div className="h-3.5 bg-amber-50 border border-amber-200/60 rounded" />
            <div className="h-3.5 bg-rose-50 border border-rose-200/60 rounded" />
          </div>
          <div className="border border-slate-200/80 rounded p-1 space-y-1">
            <div className="grid grid-cols-5 gap-1">
              <div className="col-span-2 h-1.5 bg-slate-300 rounded" />
              <div className="h-1.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.45) }} />
              <div className="h-1.5 bg-slate-200 rounded" />
              <div className="h-1.5 bg-slate-200 rounded" />
            </div>
            <div className="grid grid-cols-5 gap-1">
              <div className="col-span-2 h-1.5 bg-slate-200 rounded" />
              <div className="h-1.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.3) }} />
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
      render: () => (
        <div className="space-y-1.5">
          <div className="h-8 bg-slate-50 border border-slate-200/70 rounded flex items-center justify-center px-2">
            <svg viewBox="0 0 120 26" className="w-full h-6">
              <polyline
                fill="none"
                stroke={primaryColor}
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
            <div className="h-1.5 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.35) }} />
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
      render: () => (
        <div className="space-y-1.5">
          {config.tablasISAK && (
            <div className="grid grid-cols-2 gap-1.5">
              <div className="border rounded p-1 space-y-1" style={{ borderColor: softBorder, backgroundColor: softBg }}>
                <div className="h-1.5 w-10 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.5) }} />
                <div className="h-1 w-full bg-slate-200 rounded" />
                <div className="h-1 w-4/5 bg-slate-200 rounded" />
              </div>
              <div className="border rounded p-1 space-y-1" style={{ borderColor: softBorder, backgroundColor: softBg }}>
                <div className="h-1.5 w-10 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.5) }} />
                <div className="h-1 w-full bg-slate-200 rounded" />
                <div className="h-1 w-4/5 bg-slate-200 rounded" />
              </div>
            </div>
          )}
          {config.somatocarta && (
            <div className="grid grid-cols-3 gap-1">
              <div className="h-4 border rounded" style={{ borderColor: softBorder, backgroundColor: softBg }} />
              <div className="h-4 border rounded" style={{ borderColor: softBorder, backgroundColor: softBg }} />
              <div className="h-4 border rounded" style={{ borderColor: softBorder, backgroundColor: softBg }} />
            </div>
          )}
        </div>
      ),
    })
  }

  if (config.incluirListaIntercambiosUCV) {
    previewPages.push({
      key: 'intercambios-ucv',
      title: 'Lista de Intercambios de Alimentos',
      tag: `${activosIntercambios}/${TOTAL_ALIMENTOS_INTERCAMBIOS}`,
      render: () => (
        <div className="space-y-1.5">
          <div className="grid grid-cols-2 gap-1.5">
            {['1. Lácteos / 2. Vegetales', '3. Frutas / 4. Almidones'].map(lbl => (
              <div key={lbl} className="border rounded overflow-hidden" style={{ borderColor: softBorder }}>
                <div className="h-2.5 px-1 flex items-center" style={{ backgroundColor: primaryColor }}>
                  <span className="text-[6px] font-bold text-white truncate">{lbl}</span>
                </div>
                <div className="p-1 space-y-0.5 bg-white">
                  <div className="h-1 w-full bg-slate-200 rounded" />
                  <div className="h-1 w-5/6 bg-slate-100 rounded" />
                  <div className="h-1 w-4/5 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between text-[8px] font-semibold px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200/80 text-slate-500">
            <span>
              {isIntercambiosPersonalizada ? `Personalizada (${activosIntercambios} activos)` : `Lista completa (${TOTAL_ALIMENTOS_INTERCAMBIOS})`}
            </span>
            <span className="font-bold" style={{ color: primaryColor }}>
              {notasIntercambiosCount > 0 ? `${notasIntercambiosCount} nota(s)` : 'Medidas g/cc'}
            </span>
          </div>
        </div>
      ),
    })
  }

  if (config.incluirRecomendacionesGenerales && hasRecomendacionesGenerales) {
    previewPages.push({
      key: 'recomendaciones-generales',
      title: 'Recomendaciones Generales',
      tag: 'Última página',
      render: () => (
        <div className="space-y-1 p-1.5 rounded border bg-slate-50/80" style={{ borderColor: softBorder }}>
          <div className="h-1.5 w-20 rounded" style={{ backgroundColor: hexToRgba(primaryColor, 0.5) }} />
          <div className="h-1.5 w-full bg-slate-200 rounded" />
          <div className="h-1.5 w-11/12 bg-slate-200 rounded" />
          <div className="h-1.5 w-4/5 bg-slate-200 rounded" />
        </div>
      ),
    })
  }

  const estimatedPages = previewPages.length
  const credenciales = buildCredencialesLinea(perfilProfesional)
  const hasFirma = Boolean(perfilProfesional?.firma_url)
  const hasSello = Boolean(perfilProfesional?.sello_url)

  const handleExport = () => {
    if (activeSectionsCount === 0) return
    onExport(
      buildDossierConfig(
        config,
        selectedDietocalculo,
        themeConfig,
        {
          excluidos: cleanExcluidosIntercambios,
          notas_por_grupo: intercambiosPaciente?.notas_por_grupo || {},
        },
        anexosPaciente
      )
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200/80">

        {/* ── ENCABEZADO FIJO ────────────────────────────────────────────── */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md shrink-0 transition-colors"
              style={{ backgroundColor: primaryColor }}
            >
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

          {/* ── COLUMNA IZQUIERDA (60%): PRESETS, SECCIONES Y MARCA ───── */}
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
                    Datos base, menú, SMAE e intercambios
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
                    Todo incluyendo ISAK e intercambios
                  </span>
                </button>
              </div>
            </div>

            {/* ── SECCIÓN NUEVA: PERSONALIZACIÓN Y MARCA DEL PDF ──────────── */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <button
                type="button"
                onClick={() => setThemeOpen(v => !v)}
                className="w-full px-4 py-3 bg-slate-50/80 hover:bg-slate-100/70 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Palette className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
                  <span className="text-xs font-black text-slate-800 uppercase tracking-wider truncate">
                    Personalización y Marca del PDF
                  </span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-white shadow-xs shrink-0"
                    style={{ backgroundColor: primaryColor }}
                  />
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 hidden sm:inline">
                    {themeConfig.estiloEncabezado === 'banda' ? 'Banda de Color' : 'Clínico Limpio'}
                  </span>
                </div>
                {themeOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
              </button>

              {themeOpen && (
                <div className="p-4 space-y-3.5 border-t border-slate-100">
                  {/* Paleta de Color Principal */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-slate-700">Color principal de tu marca</p>
                      <p className="text-[10px] text-slate-400">Se guarda automáticamente para próximas exportaciones</p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {PDF_COLOR_PALETTES.map(pal => {
                        const selected = primaryColor === pal.hex
                        return (
                          <button
                            key={pal.id}
                            type="button"
                            title={pal.name}
                            onClick={() => updateTheme({ colorPrimario: pal.hex })}
                            className={`w-6.5 h-6.5 rounded-full flex items-center justify-center transition-transform cursor-pointer border-2 ${
                              selected ? 'scale-110 ring-2 ring-offset-1 ring-slate-400 border-white' : 'border-white hover:scale-105'
                            }`}
                            style={{ backgroundColor: pal.hex }}
                          >
                            {selected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                          </button>
                        )
                      })}
                      {/* Selector libre */}
                      <label
                        title="Elegir color personalizado"
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[10px] font-bold text-slate-600 cursor-pointer"
                      >
                        <input
                          type="color"
                          value={primaryColor}
                          onChange={(e) => updateTheme({ colorPrimario: normalizeHexColor(e.target.value, primaryColor) })}
                          className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                        />
                        <span className="font-mono uppercase">{primaryColor}</span>
                      </label>
                    </div>
                  </div>

                  {/* Estilo de Encabezado */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <p className="text-[11px] font-bold text-slate-600 mb-1.5">Estilo de Encabezado</p>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateTheme({ estiloEncabezado: 'clean' })}
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            themeConfig.estiloEncabezado === 'clean'
                              ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900/10'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="h-2.5 w-full bg-white border-b-2 mb-1.5 rounded-t-xs" style={{ borderBottomColor: primaryColor }} />
                          <span className="text-[11px] font-bold text-slate-800 block leading-none">Clínico Limpio</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateTheme({ estiloEncabezado: 'banda' })}
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            themeConfig.estiloEncabezado === 'banda'
                              ? 'border-slate-900 bg-slate-50 ring-1 ring-slate-900/10'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="h-2.5 w-full mb-1.5 rounded-xs" style={{ backgroundColor: primaryColor }} />
                          <span className="text-[11px] font-bold text-slate-800 block leading-none">Banda de Color</span>
                        </button>
                      </div>
                    </div>

                    {/* Toggles compactos de Logo y Contacto */}
                    <div className="space-y-2 flex flex-col justify-end">
                      <label className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                        <span className="text-[11px] font-bold text-slate-700">Foto / Logo en encabezado</span>
                        <Toggle
                          checked={themeConfig.mostrarLogo}
                          onChange={(val) => updateTheme({ mostrarLogo: val })}
                        />
                      </label>
                      <label className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 cursor-pointer">
                        <span className="text-[11px] font-bold text-slate-700">Contacto y redes en pie</span>
                        <Toggle
                          checked={themeConfig.mostrarContacto}
                          onChange={(val) => updateTheme({ mostrarContacto: val })}
                        />
                      </label>
                    </div>
                  </div>

                  {/* Posición Firma y Sello (3 opciones rápidas) */}
                  <div className="pt-1">
                    <p className="text-[11px] font-bold text-slate-600 mb-1.5">Firma y Sello digital</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                      {[
                        { id: 'todas', label: 'En todas las páginas', sub: 'Compacto en pie' },
                        { id: 'final', label: 'Solo al final del Dossier', sub: 'Bloque amplio' },
                        { id: 'ocultar', label: 'Ocultar', sub: 'Sin firma/sello' },
                      ].map(opt => {
                        const active = themeConfig.posicionFirmaSello === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateTheme({ posicionFirmaSello: opt.id })}
                            className={`px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'text-white shadow-xs'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                            style={active ? { backgroundColor: primaryColor, borderColor: primaryColor } : undefined}
                          >
                            <span className="text-[11px] font-bold block leading-tight">{opt.label}</span>
                            <span className={`text-[9px] block mt-0.5 ${active ? 'text-white/80' : 'text-slate-400'}`}>
                              {opt.sub}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}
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
                  icon={ImageIcon}
                  title="Informe Antropométrico"
                  description="Se incluye en la Página 1 debajo de Composición Corporal"
                  checked={hasInformeAntropometrico && config.incluirInformeAntropometrico}
                  onChange={setKey('incluirInformeAntropometrico')}
                  disabled={!hasInformeAntropometrico}
                  badge={
                    loadingAnexos ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        Verificando…
                      </span>
                    ) : hasInformeAntropometrico ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Disponible ({informeUrls.length})
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                        <AlertCircle className="w-2.5 h-2.5" />
                        Sin imagen cargada
                      </span>
                    )
                  }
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

                <SectionCard
                  icon={ArrowLeftRight}
                  title="Lista de Intercambios de Alimentos"
                  description="Guía de porciones y medidas caseras para sustituir alimentos"
                  checked={Boolean(config.incluirListaIntercambiosUCV)}
                  onChange={setKey('incluirListaIntercambiosUCV')}
                  badge={
                    loadingIntercambios ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        Cargando…
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 flex-wrap">
                        <span
                          className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full ${
                            isIntercambiosPersonalizada
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {isIntercambiosPersonalizada
                            ? `Personalizada · ${activosIntercambios}/${TOTAL_ALIMENTOS_INTERCAMBIOS}`
                            : `Completa · ${TOTAL_ALIMENTOS_INTERCAMBIOS}/${TOTAL_ALIMENTOS_INTERCAMBIOS}`}
                        </span>
                        {notasIntercambiosCount > 0 && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-800">
                            {notasIntercambiosCount === 1 ? 'Con nota' : `Con notas (${notasIntercambiosCount})`}
                          </span>
                        )}
                      </span>
                    )
                  }
                >
                  {pacienteId && (
                    <div
                      className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[11px] text-slate-500 font-medium">
                        Excluir alimentos no indicados o añadir notas por grupo
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setPersonalizarOpen(true)
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-teal-200 text-teal-700 hover:bg-teal-50 text-xs font-bold shadow-2xs transition-colors cursor-pointer shrink-0"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Personalizar
                      </button>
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

            {/* Categoría 4: ANEXOS Y CIERRE */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                  4. Anexos y Cierre
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                  Final del PDF
                </span>
              </div>
              <div className="space-y-2">
                <SectionCard
                  icon={FileText}
                  title="Recomendaciones Generales"
                  description="Indicaciones finales para el paciente (siempre será la última página)"
                  checked={hasRecomendacionesGenerales && config.incluirRecomendacionesGenerales}
                  onChange={setKey('incluirRecomendacionesGenerales')}
                  disabled={!hasRecomendacionesGenerales}
                  badge={
                    loadingAnexos ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-500">
                        <Loader2 className="w-2.5 h-2.5 animate-spin" />
                        Verificando…
                      </span>
                    ) : hasRecomendacionesGenerales ? (
                      <span className="inline-flex items-center gap-1 text-[9px] font-extrabold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Disponible
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                        <AlertCircle className="w-2.5 h-2.5" />
                        Sin redactar
                      </span>
                    )
                  }
                />
              </div>
            </div>

          </div>

          {/* ── COLUMNA DERECHA (40%): MAPA GRÁFICO EN VIVO + PERFIL REAL ── */}
          <div className="lg:w-[40%] bg-slate-50 p-5 flex flex-col justify-between gap-4 lg:overflow-y-auto">
            <div className="space-y-3">
              {/* Cabecera del mapa en vivo */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                <div>
                  <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" style={{ color: primaryColor }} />
                    Vista Previa del Dossier
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Orden y estilo en tiempo real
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
                      totalPages={previewPages.length}
                      title={page.title}
                      tag={page.tag}
                      themeColor={primaryColor}
                      headerStyle={themeConfig.estiloEncabezado}
                      showLogo={themeConfig.mostrarLogo}
                      avatarUrl={perfilProfesional?.avatar_url}
                      specialistName={perfilProfesional?.nombre_completo}
                      posicionFirmaSello={themeConfig.posicionFirmaSello}
                      mostrarContacto={themeConfig.mostrarContacto}
                    >
                      {page.render()}
                    </MiniSheet>
                  ))}
                </div>
              )}
            </div>

            {/* Micro-tarjeta real del Perfil Profesional desde Supabase */}
            <div className="space-y-2">
              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  {perfilProfesional?.avatar_url ? (
                    <img
                      src={perfilProfesional.avatar_url}
                      alt={perfilProfesional.nombre_completo || 'Especialista'}
                      className="w-10 h-10 rounded-full object-cover border-2 shrink-0"
                      style={{ borderColor: primaryColor }}
                    />
                  ) : (
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {getInitials(perfilProfesional?.nombre_completo)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold text-slate-900 truncate">
                      {perfilProfesional?.nombre_completo || 'Perfil profesional sin configurar'}
                    </p>
                    <p className="text-[11px] font-semibold truncate" style={{ color: primaryColor }}>
                      {perfilProfesional?.especialidad || 'Configura tu especialidad en Ajustes'}
                    </p>
                    {(perfilProfesional?.clinica_nombre || perfilProfesional?.clinica) && (
                      <p className="text-[10px] font-semibold text-slate-500 truncate">
                        {perfilProfesional.clinica_nombre || perfilProfesional.clinica}
                      </p>
                    )}
                    {perfilProfesional?.clinica_direccion && (
                      <p className="text-[10px] text-slate-400 truncate">
                        {perfilProfesional.clinica_direccion}
                      </p>
                    )}
                  </div>
                </div>

                {/* Credenciales legales compactas (C.I., M.P.P.S., C.N.D.V.) */}
                {credenciales ? (
                  <div className="flex flex-wrap gap-1 pt-1.5 border-t border-slate-100">
                    {perfilProfesional?.cedula && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        C.I.: {perfilProfesional.cedula}
                      </span>
                    )}
                    {perfilProfesional?.mpps && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        M.P.P.S.: {perfilProfesional.mpps}
                      </span>
                    )}
                    {perfilProfesional?.cndv && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        C.N.D.V.: {perfilProfesional.cndv}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] text-amber-600 font-medium pt-1.5 border-t border-slate-100">
                    Sin C.I., M.P.P.S. ni C.N.D.V. registrados en Configuración.
                  </p>
                )}

                {/* Indicadores de Firma y Sello digital */}
                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                  <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold border ${
                    hasFirma
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}>
                    {hasFirma ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <PenTool className="w-3 h-3 shrink-0 text-slate-400" />}
                    <span className="truncate">
                      {hasFirma ? 'Firma digital' : 'Sin firma'}
                    </span>
                  </div>
                  <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold border ${
                    hasSello
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}>
                    {hasSello ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Stamp className="w-3 h-3 shrink-0 text-slate-400" />}
                    <span className="truncate">
                      {hasSello ? 'Sello digital' : 'Sin sello'}
                    </span>
                  </div>
                </div>
                {(!hasFirma || !hasSello) && (
                  <p className="text-[10px] text-slate-400 leading-tight">
                    Puedes cargar tu firma o sello en <span className="font-semibold text-slate-600">Configuración</span>.
                  </p>
                )}
              </div>

              <div className="bg-white border rounded-xl p-2.5 flex items-center gap-2 shadow-2xs" style={{ borderColor: softBorder }}>
                <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
                <p className="text-[10px] text-slate-600 font-medium leading-snug">
                  Membrete oficial, datos del especialista y marca aplicada en el PDF
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* ── PIE FIJO DEL MODAL ─────────────────────────────────────────── */}
        <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-t border-slate-100 bg-white">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {activeSectionsCount > 0 ? (
              <>
                <span
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold border"
                  style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
                >
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: primaryColor }} />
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
              className="flex items-center gap-2 px-5 py-2.5 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold rounded-xl transition-opacity hover:opacity-95 shadow-md cursor-pointer"
              style={{ backgroundColor: primaryColor }}
            >
              <FileDown className="w-4 h-4" />
              Generar Dossier del Paciente
            </button>
          </div>
        </div>

      </div>

      {/* Modal secundario de personalización por paciente */}
      {personalizarOpen && (
        <ModalPersonalizarIntercambios
          isOpen={personalizarOpen}
          onClose={() => setPersonalizarOpen(false)}
          pacienteId={pacienteId}
          tenantId={tenantId}
          pacienteNombre={pacienteNombre}
          initialConfig={intercambiosPaciente}
          onSaved={(saved) => {
            setIntercambiosPaciente(saved)
            onIntercambiosSaved?.(saved)
          }}
        />
      )}
    </div>
  )
}
