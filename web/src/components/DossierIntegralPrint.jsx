import React, { forwardRef } from 'react'
import {
  Utensils, Ruler, Dumbbell, TrendingUp, User, Compass, Calculator,
  Phone, AtSign, Globe, Mail, ArrowLeftRight, Image as ImageIcon, FileText
} from 'lucide-react'
import {
  LISTA_INTERCAMBIOS_UCV_META,
  LISTAS_INTERCAMBIOS_UCV,
  getListaColorPalette,
} from '../data/listaIntercambiosUCV'
import {
  sanitizeRichTextHtml,
  hasRichTextContent,
} from '../lib/richTextSanitizer'
import {
  BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line
} from 'recharts'
import { generoLabel, esMasculino } from '../lib/genero'
import {
  DEFAULT_THEME_CONFIG,
  loadPdfThemePrefs,
  normalizeHexColor,
  hexToRgba,
  buildAcreditacionLinea,
} from '../lib/pdfBranding'
import {
  SMAE_GRUPOS,
  round1,
  safeNum,
} from './dietocalculo/smaeData'

const printStyles = `
  @media print {
    @page {
      margin: 15mm 15mm 15mm 15mm;
      size: A4 portrait;
    }
    html, body {
      background: #ffffff !important;
      color: #0f172a !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      font-size: 11pt;
    }
    table {
      border-collapse: collapse;
      width: 100% !important;
    }
    thead {
      display: table-header-group !important;
    }
    tfoot {
      display: table-footer-group !important;
    }
    tbody {
      display: table-row-group !important;
    }
    .page-break {
      page-break-before: always !important;
      break-before: page !important;
    }
    .no-break {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
  }
`

// ── Mapeo de bloques de comida ──────────────────────────────────────────────
const MEAL_META = {
  desayuno:       { label: 'Desayuno',          icon: '☕', color: 'border-amber-300 bg-amber-50/50 text-amber-900' },
  media_manana:   { label: 'Media Mañana',      icon: '🍎', color: 'border-orange-300 bg-orange-50/50 text-orange-900' },
  almuerzo:       { label: 'Almuerzo',          icon: '🍽️', color: 'border-teal-300 bg-teal-50/50 text-teal-900' },
  merienda_1:     { label: 'Merienda Tarde 1',  icon: '🥪', color: 'border-emerald-300 bg-emerald-50/50 text-emerald-900' },
  merienda_2:     { label: 'Merienda Tarde 2',  icon: '🥜', color: 'border-emerald-300 bg-emerald-50/50 text-emerald-900' },
  merienda:       { label: 'Merienda',          icon: '🥪', color: 'border-emerald-300 bg-emerald-50/50 text-emerald-900' },
  cena:           { label: 'Cena',              icon: '🥗', color: 'border-indigo-300 bg-indigo-50/50 text-indigo-900' },
  merienda_noche: { label: 'Merienda Nocturna', icon: '🥛', color: 'border-purple-300 bg-purple-50/50 text-purple-900' },
}

const DossierIntegralPrint = forwardRef(({ data, datos, config, dietocalculo, perfilProfesional, themeConfig, dossierAnexos }, ref) => {
  const patientData = data || datos || {}
  const activeConfig = config || {
    datosGenerales: true,
    graficaCompCorp: true,
    planNutricional: true,
    incluirDietocalculo: false,
    incluirListaIntercambiosUCV: false,
    graficaProgreso: true,
    tablasISAK: false,
    somatocarta: false,
    incluirInformeAntropometrico: false,
    incluirRecomendacionesGenerales: false,
    basicos: true,
    plan: true,
    antropometria: true,
    indices: false,
  }
  const savedTheme = loadPdfThemePrefs()
  const rawTheme = themeConfig || activeConfig?.themeConfig || savedTheme || DEFAULT_THEME_CONFIG
  const theme = {
    colorPrimario:      normalizeHexColor(rawTheme?.colorPrimario, DEFAULT_THEME_CONFIG.colorPrimario),
    estiloEncabezado:   rawTheme?.estiloEncabezado === 'banda' ? 'banda' : 'clean',
    mostrarLogo:        typeof rawTheme?.mostrarLogo === 'boolean' ? rawTheme.mostrarLogo : DEFAULT_THEME_CONFIG.mostrarLogo,
    posicionFirmaSello: ['todas', 'final', 'ocultar'].includes(rawTheme?.posicionFirmaSello)
      ? rawTheme.posicionFirmaSello
      : DEFAULT_THEME_CONFIG.posicionFirmaSello,
    mostrarContacto:    rawTheme?.mostrarContacto !== false,
  }
  const primaryColor = theme.colorPrimario
  const softBg = hexToRgba(primaryColor, 0.08)
  const softBorder = hexToRgba(primaryColor, 0.28)
  const isBanda = theme.estiloEncabezado === 'banda'

  const perfil = perfilProfesional || activeConfig?.perfilProfesional || patientData?.perfilProfesional || null
  const acreditacion = buildAcreditacionLinea(perfil)
  const clinicaNombre = String(perfil?.clinica_nombre || perfil?.clinica || '').trim()
  const clinicaDireccion = String(perfil?.clinica_direccion || '').trim()
  const clinicaLinea = [clinicaNombre, clinicaDireccion].filter(Boolean).join(' · ')
  const hasFirma = Boolean(perfil?.firma_url)
  const hasSello = Boolean(perfil?.sello_url)
  const nombreEspecialista = perfil?.nombre_completo || 'Especialista en Nutrición'

  const selectedDietocalculo = dietocalculo || activeConfig?.dietocalculoSeleccionado || patientData?.dietocalculo || null
  const showDietocalculo = Boolean(activeConfig?.incluirDietocalculo && selectedDietocalculo)
  const showListaIntercambiosFlag = Boolean(activeConfig?.incluirListaIntercambiosUCV)
  const intercambiosPaciente = activeConfig?.intercambiosPaciente || patientData?.intercambiosPaciente || {}
  const excluidosIntercambiosSet = new Set(
    Array.isArray(intercambiosPaciente?.excluidos) ? intercambiosPaciente.excluidos : []
  )
  const notasIntercambiosPorGrupo = (
    intercambiosPaciente?.notas_por_grupo && typeof intercambiosPaciente.notas_por_grupo === 'object'
  )
    ? intercambiosPaciente.notas_por_grupo
    : {}

  const listasIntercambiosFiltradas = showListaIntercambiosFlag
    ? LISTAS_INTERCAMBIOS_UCV.map(lista => {
        if (lista.tipoTabla === 'lista_simple') {
          const itemsActivos = (lista.alimentosSimples || []).filter(item => {
            const itemId = typeof item === 'string' ? item : item?.id
            return !excluidosIntercambiosSet.has(itemId)
          })
          if (itemsActivos.length === 0) return null
          return { ...lista, alimentosSimples: itemsActivos }
        }
        const subgruposActivos = (lista.subgrupos || [])
          .map(sg => ({
            ...sg,
            items: (sg.items || []).filter(it => !excluidosIntercambiosSet.has(it.id)),
          }))
          .filter(sg => sg.items.length > 0)
        if (subgruposActivos.length === 0) return null
        return { ...lista, subgrupos: subgruposActivos }
      }).filter(Boolean)
    : []

  const showListaIntercambios = showListaIntercambiosFlag && listasIntercambiosFiltradas.length > 0

  const anexos = dossierAnexos || activeConfig?.dossierAnexos || patientData?.dossierAnexos || {}
  const informeUrls = Array.isArray(anexos?.informe_antropometrico_urls)
    ? anexos.informe_antropometrico_urls.filter(u => typeof u === 'string' && u.trim().length > 0)
    : []
  const recomendacionesRaw = typeof anexos?.recomendaciones_generales === 'string'
    ? anexos.recomendaciones_generales
    : ''
  const recomendacionesSanitizadasHtml = hasRichTextContent(recomendacionesRaw)
    ? sanitizeRichTextHtml(recomendacionesRaw)
    : ''
  const showInformeAntropometrico = Boolean(activeConfig?.incluirInformeAntropometrico && informeUrls.length > 0)
  const showRecomendacionesGenerales = Boolean(activeConfig?.incluirRecomendacionesGenerales && recomendacionesSanitizadasHtml.length > 0)
  const informeUrlsPage1 = showInformeAntropometrico ? informeUrls.slice(0, 2) : []
  const informeUrlsExtra = showInformeAntropometrico ? informeUrls.slice(2) : []

  const hasDatosGenerales = Boolean(activeConfig.datosGenerales ?? activeConfig.basicos)
  const hasGraficaCompCorp = Boolean(activeConfig.graficaCompCorp)
  const hasPage1Content = Boolean(hasDatosGenerales || hasGraficaCompCorp || showInformeAntropometrico)
  const hasPlanSection = Boolean(activeConfig.planNutricional ?? activeConfig.plan)
  const hasTablasISAKSection = Boolean(activeConfig.tablasISAK ?? activeConfig.antropometria)
  const hasProgresoSection = Boolean(activeConfig.graficaProgreso)
  const hasSomatocartaSection = Boolean(activeConfig.somatocarta ?? activeConfig.indices)

  const hasPriorSections = Boolean(
    hasPage1Content ||
    hasPlanSection ||
    showDietocalculo ||
    hasProgresoSection ||
    hasTablasISAKSection ||
    hasSomatocartaSection
  )
  const hasPriorBeforeRecomendaciones = hasPriorSections || showListaIntercambios

  // Helper formateo estricto (nunca devuelve "0,0" por "" ni "Infinity")
  const fmt = (val, dec = 1) => {
    if (val === null || val === undefined || val === '') return '--'
    const num = Number(val)
    return Number.isFinite(num) ? num.toFixed(dec).replace('.', ',') : '--'
  }

  const getScaledItemKcal = (item) => {
    if (!item || typeof item !== 'object') return null
    if (item.macros && Number.isFinite(Number(item.macros.calorias))) {
      return Math.round(Number(item.macros.calorias))
    }
    const baseKcal = Number(item.calorias ?? item._calorias)
    if (!Number.isFinite(baseKcal)) return null
    const cant = Number(item.cantidad)
    const basePortion = Number(item.porcion_base)
    if (Number.isFinite(cant) && Number.isFinite(basePortion) && basePortion > 0) {
      return Math.round(baseKcal * (cant / basePortion))
    }
    return Math.round(baseKcal)
  }

  const getRecetaTotalKcal = (entry) => {
    if (!entry || typeof entry !== 'object') return null
    if (entry.macros && Number.isFinite(Number(entry.macros.calorias))) {
      return Math.round(Number(entry.macros.calorias))
    }
    if (Array.isArray(entry.ingredientes) && entry.ingredientes.length > 0) {
      let sum = 0
      let hasAny = false
      entry.ingredientes.forEach(ing => {
        const k = getScaledItemKcal(ing)
        if (k !== null) {
          sum += k
          hasAny = true
        }
      })
      if (hasAny) return Math.round(sum)
    }
    const direct = Number(entry.calorias)
    return Number.isFinite(direct) ? Math.round(direct) : null
  }

  const fecha = patientData.fecha || new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
  const nombrePaciente = patientData.nombre || (patientData.paciente?.first_name 
    ? `${patientData.paciente?.first_name || ''} ${patientData.paciente?.last_name || ''}`.trim()
    : 'Paciente')

  // Métricas antropométricas reales (sin datos ficticios)
  const rawPeso = parseFloat(patientData.peso)
  const peso = Number.isFinite(rawPeso) && rawPeso > 0 ? rawPeso : null
  const rawTalla = parseFloat(patientData.talla)
  const talla = Number.isFinite(rawTalla) && rawTalla > 0 ? rawTalla : null

  const rawImcProp = parseFloat(patientData.imc)
  const imc = (Number.isFinite(rawImcProp) && rawImcProp > 0)
    ? rawImcProp.toFixed(1)
    : (peso && talla ? (peso / Math.pow(talla / 100, 2)).toFixed(1) : '--')

  const rawGrasaPct = parseFloat(patientData.porcentajeGrasa)
  const grasaPct = Number.isFinite(rawGrasaPct) && rawGrasaPct >= 0 ? rawGrasaPct : null

  const rawMusculoKg = parseFloat(patientData.masaMuscular)
  const musculoKg = Number.isFinite(rawMusculoKg) && rawMusculoKg >= 0 ? rawMusculoKg : null

  const grasaKg = (peso !== null && grasaPct !== null)
    ? Math.round((peso * (grasaPct / 100)) * 10) / 10
    : null
  const masaResidualKg = (peso !== null && grasaKg !== null && musculoKg !== null)
    ? Math.max(0, Math.round((peso - grasaKg - musculoKg) * 10) / 10)
    : null

  const rawIcc = parseFloat(patientData.icc)
  const iccNum = Number.isFinite(rawIcc) && rawIcc > 0 ? rawIcc : null
  const icc = iccNum !== null ? String(patientData.icc) : '--'

  // Requerimientos del plan
  const planObj = patientData.plan || {}
  const reqObj = planObj.requerimientos || {}
  const hasPlan = Boolean(patientData.plan && (reqObj.calorias != null || planObj.menu))
  const reqCalorias = Number.isFinite(Number(reqObj.calorias)) ? Number(reqObj.calorias) : 0
  const reqProteinas = Number.isFinite(Number(reqObj.macros_g?.proteinas)) ? Number(reqObj.macros_g.proteinas) : 0
  const reqGrasas = Number.isFinite(Number(reqObj.macros_g?.grasas)) ? Number(reqObj.macros_g.grasas) : 0
  const reqCarbos = Number.isFinite(Number(reqObj.macros_g?.carbohidratos)) ? Number(reqObj.macros_g.carbohidratos) : 0
  const rawAguaMl = Number(reqObj?.agua_ml)
  const fallbackAguaMl = peso !== null ? Math.round(peso * 35) : 0
  const reqAguaMl = (Number.isFinite(rawAguaMl) && rawAguaMl > 0) ? rawAguaMl : fallbackAguaMl
  const reqAguaLitros = reqAguaMl > 0 ? (reqAguaMl / 1000).toFixed(1) : '--'
  const reqAguaVasos = reqAguaMl > 0 ? Math.round(reqAguaMl / 250) : null

  // Menús estructurados (soporta multi-menú en array y formato antiguo en objeto plano)
  const rawMenu = planObj.menu
  let menuList = []
  if (Array.isArray(rawMenu) && rawMenu.length > 0) {
    menuList = rawMenu.map((m, idx) => ({
      id: m?.id || `menu-${idx}`,
      nombre: m?.nombre || `Menú ${idx + 1}`,
      meals: (m?.meals && typeof m.meals === 'object') ? m.meals : {},
    }))
  } else if (rawMenu && typeof rawMenu === 'object') {
    const singleMeals = (rawMenu.meals && typeof rawMenu.meals === 'object') ? rawMenu.meals : rawMenu
    menuList = [{ id: 'unico', nombre: rawMenu.nombre || 'Pauta Alimentaria', meals: singleMeals }]
  }

  // Datos para gráfico de composición corporal (FIJO - NO RESPONSIVE CONTAINER)
  const hasCompData = musculoKg !== null || grasaKg !== null || masaResidualKg !== null
  const dataComposicion = hasCompData ? [
    { name: 'Masa Muscular', valor: musculoKg ?? 0, color: primaryColor },
    { name: 'Masa Grasa', valor: grasaKg ?? 0, color: '#f43f5e' },
    { name: 'Masa Residual/Ósea', valor: masaResidualKg ?? 0, color: '#3b82f6' },
  ] : []

  // Datos reales para gráfico de progreso histórico (FIJO - NO RESPONSIVE CONTAINER)
  const rawHistorial = Array.isArray(patientData.historial) ? patientData.historial : []
  const dataHistorial = rawHistorial.map(h => ({
    fecha: h?.fecha || '--',
    peso: h?.peso != null && Number.isFinite(Number(h.peso)) ? Number(h.peso) : null,
    porcentajeGrasa: h?.porcentajeGrasa != null && Number.isFinite(Number(h.porcentajeGrasa)) ? Number(h.porcentajeGrasa) : null,
    masaMuscular: h?.masaMuscular != null && Number.isFinite(Number(h.masaMuscular)) ? Number(h.masaMuscular) : null,
  })).filter(h => h.peso !== null || h.porcentajeGrasa !== null || h.masaMuscular !== null)

  const edadTexto = (patientData.edad != null && patientData.edad !== '' && patientData.edad !== '--')
    ? `${patientData.edad} años`
    : null

  return (
    <div
      ref={ref}
      className="bg-white text-slate-900 w-full font-sans antialiased"
      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
    >
      <style>{printStyles}</style>

      {/* ── 1. ESTRUCTURA BASE DE TABLA (PRINT TABLE PATTERN) ─────────── */}
      <table className="w-full print:w-full border-collapse">

        {/* ── 2. EL ENCABEZADO (THEAD REPETITIVO) ──────────────────────── */}
        <thead className="w-full">
          <tr>
            <td className="w-full p-0 pb-4 border-none">
              <div
                className={`flex items-center justify-between gap-4 ${
                  isBanda ? 'rounded-2xl px-5 py-3.5 text-white' : 'pb-3 bg-white'
                }`}
                style={
                  isBanda
                    ? { backgroundColor: primaryColor }
                    : { borderBottomWidth: '2.5px', borderBottomStyle: 'solid', borderBottomColor: primaryColor }
                }
              >
                {/* Izquierda: Logo + Nombre + Especialidad + Acreditación real */}
                <div className="flex items-center gap-3 min-w-0">
                  {theme.mostrarLogo && perfil?.avatar_url && (
                    <img
                      src={perfil.avatar_url}
                      alt={nombreEspecialista}
                      className="w-11 h-11 rounded-full object-cover shrink-0 border-2"
                      style={{ borderColor: isBanda ? 'rgba(255,255,255,0.65)' : primaryColor }}
                    />
                  )}
                  <div className="min-w-0">
                    <h2 className={`text-sm font-black leading-tight tracking-tight truncate ${
                      isBanda ? 'text-white' : 'text-slate-900'
                    }`}>
                      {nombreEspecialista}
                    </h2>
                    {perfil?.especialidad && (
                      <p
                        className={`text-[11px] font-bold leading-snug truncate ${
                          isBanda ? 'text-white/90' : ''
                        }`}
                        style={!isBanda ? { color: primaryColor } : undefined}
                      >
                        {perfil.especialidad}
                      </p>
                    )}
                    {acreditacion && (
                      <p className={`text-[10px] font-medium truncate mt-0.5 ${
                        isBanda ? 'text-white/80' : 'text-slate-500'
                      }`}>
                        {acreditacion}
                      </p>
                    )}
                    {clinicaLinea && (
                      <p className={`text-[10px] font-semibold truncate mt-0.5 ${
                        isBanda ? 'text-white/90' : 'text-slate-600'
                      }`}>
                        {clinicaLinea}
                      </p>
                    )}
                  </div>
                </div>

                {/* Derecha: Título del documento + Datos del paciente */}
                <div className="text-right shrink-0">
                  <p className={`text-[10px] font-black uppercase tracking-wider ${
                    isBanda ? 'text-white/90' : ''
                  }`}
                    style={!isBanda ? { color: primaryColor } : undefined}
                  >
                    Dossier Clínico &amp; Plan Nutricional
                  </p>
                  <p className={`text-xs font-bold mt-0.5 ${isBanda ? 'text-white' : 'text-slate-900'}`}>
                    Paciente: <span className="font-black">{nombrePaciente}</span>
                  </p>
                  <p className={`text-[10px] font-semibold ${isBanda ? 'text-white/80' : 'text-slate-500'}`}>
                    {edadTexto ? `${edadTexto} · ` : ''}Fecha: {fecha}
                  </p>
                </div>
              </div>
            </td>
          </tr>
        </thead>

        {/* ── 3. EL CONTENIDO PRINCIPAL (TBODY) ────────────────────────── */}
        <tbody className="w-full">
          <tr>
            <td className="w-full p-0 py-2 border-none">
              <div className="space-y-8 w-full">

        {/* ===================================================================
            PÁGINA 1: DATOS GENERALES + COMPOSICIÓN CORPORAL + INFORME ANTROPOMÉTRICO
            =================================================================== */}
        {hasPage1Content && (
          <div
            className={
              showInformeAntropometrico
                ? `flex flex-col gap-3 w-full overflow-hidden ${
                    theme.posicionFirmaSello === 'todas' ? 'h-[198mm]' : 'h-[210mm]'
                  }`
                : 'space-y-8 w-full'
            }
          >
        {/* ===================================================================
            SECCIÓN 1: DATOS GENERALES Y RESUMEN ANTROPOMÉTRICO
            =================================================================== */}
        {hasDatosGenerales && (
          <section className={`no-break border border-slate-200 rounded-2xl ${showInformeAntropometrico ? 'p-4 shrink-0' : 'p-6'} bg-slate-50/40 print:border-slate-300 print:bg-white`}>
            <div className={`flex items-center gap-2 ${showInformeAntropometrico ? 'mb-2.5 pb-1.5' : 'mb-4 pb-2'} border-b`} style={{ borderBottomColor: softBorder }}>
              <User className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                1. Datos Generales & Resumen Biométrico
              </h2>
            </div>

            <div className={`grid grid-cols-4 ${showInformeAntropometrico ? 'gap-2.5 mb-2.5' : 'gap-4 mb-4'} text-xs`}>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 print:border-slate-300`}>
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">Paciente</span>
                <span className="font-bold text-slate-800 text-sm print:text-black">{nombrePaciente}</span>
              </div>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 print:border-slate-300`}>
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">Edad / Sexo</span>
                <span className="font-bold text-slate-800 text-sm print:text-black">
                  {edadTexto || 'N/A'} · {generoLabel(patientData.sexo)}
                </span>
              </div>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 print:border-slate-300`}>
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">Estatura / Talla</span>
                <span className="font-bold text-slate-800 text-sm print:text-black">
                  {talla !== null ? `${fmt(talla)} cm` : '--'}
                </span>
              </div>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 print:border-slate-300`}>
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">IMC Actual</span>
                <span className="font-bold text-sm print:text-black" style={{ color: primaryColor }}>
                  {imc !== '--' ? `${imc} kg/m²` : '--'}
                </span>
              </div>
            </div>

            <div className={`grid grid-cols-4 ${showInformeAntropometrico ? 'gap-2.5' : 'gap-4'} text-xs`}>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 text-center print:border-slate-300`}>
                <span className="block text-[10px] font-bold text-slate-500 uppercase">Peso Total</span>
                <span className={`${showInformeAntropometrico ? 'text-lg' : 'text-xl'} font-black text-slate-900 mt-0.5 block print:text-black`}>
                  {peso !== null ? `${fmt(peso)} kg` : '--'}
                </span>
              </div>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 text-center print:border-slate-300`}>
                <span className="block text-[10px] font-bold text-rose-600 uppercase print:text-gray-700">% Grasa Corporal</span>
                <span className={`${showInformeAntropometrico ? 'text-lg' : 'text-xl'} font-black text-rose-600 mt-0.5 block print:text-black`}>
                  {grasaPct !== null ? `${fmt(grasaPct)} %` : '--'}
                </span>
                {grasaKg !== null && (
                  <span className="text-[10px] text-slate-400 font-semibold">({fmt(grasaKg)} kg)</span>
                )}
              </div>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 text-center print:border-slate-300`}>
                <span className="block text-[10px] font-bold uppercase print:text-gray-700" style={{ color: primaryColor }}>Masa Muscular</span>
                <span className={`${showInformeAntropometrico ? 'text-lg' : 'text-xl'} font-black mt-0.5 block print:text-black`} style={{ color: primaryColor }}>
                  {musculoKg !== null ? `${fmt(musculoKg)} kg` : '--'}
                </span>
              </div>
              <div className={`bg-white ${showInformeAntropometrico ? 'p-2' : 'p-3'} rounded-xl border border-slate-200 text-center print:border-slate-300`}>
                <span className="block text-[10px] font-bold text-indigo-600 uppercase print:text-gray-700">Índice C/C (ICC)</span>
                <span className={`${showInformeAntropometrico ? 'text-lg' : 'text-xl'} font-black text-indigo-600 mt-0.5 block print:text-black`}>{icc}</span>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 2: GRÁFICAS DE COMPOSICIÓN CORPORAL (RECHARTS FIJO)
            =================================================================== */}
        {hasGraficaCompCorp && (
          <section className={`no-break border border-slate-200 rounded-2xl ${showInformeAntropometrico ? 'p-4 shrink-0' : 'p-6'} bg-white print:border-slate-300`}>
            <div className={`flex items-center gap-2 ${showInformeAntropometrico ? 'mb-2.5 pb-1.5' : 'mb-4 pb-2'} border-b`} style={{ borderBottomColor: softBorder }}>
              <Dumbbell className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                2. Composición Corporal (% Grasa vs Masa Muscular)
              </h2>
            </div>

            {!hasCompData ? (
              <div className="p-5 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                Sin evaluación de composición corporal registrada para este paciente.
              </div>
            ) : (
            <div className="flex flex-col md:flex-row items-center justify-between gap-5">
              {/* Gráfico Recharts con tamaño FIJO (NO ResponsiveContainer) y sin animación */}
              <div className="flex-shrink-0">
                <BarChart
                  width={420}
                  height={showInformeAntropometrico ? 155 : 180}
                  data={dataComposicion}
                  margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 10, fontWeight: 600 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} unit="kg" />
                  <Bar dataKey="valor" isAnimationActive={false} radius={[6, 6, 0, 0]}>
                    {dataComposicion.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </div>

              {/* Tabla Resumen */}
              <div className="flex-1 w-full">
                <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden print:border-slate-300">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold print:bg-slate-100">
                    <tr>
                      <th className="py-1.5 px-3">Compartimento</th>
                      <th className="py-1.5 px-3 text-right">Masa (kg)</th>
                      <th className="py-1.5 px-3 text-right">% Peso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-1.5 px-3 font-bold flex items-center gap-1.5" style={{ color: primaryColor }}>
                        <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: primaryColor }} /> Masa Muscular
                      </td>
                      <td className="py-1.5 px-3 text-right font-black">{musculoKg !== null ? `${fmt(musculoKg)} kg` : '--'}</td>
                      <td className="py-1.5 px-3 text-right font-semibold">{peso && musculoKg !== null ? `${fmt((musculoKg / peso) * 100)} %` : '--'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3 font-bold text-rose-600 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Masa Grasa
                      </td>
                      <td className="py-1.5 px-3 text-right font-black">{grasaKg !== null ? `${fmt(grasaKg)} kg` : '--'}</td>
                      <td className="py-1.5 px-3 text-right font-semibold">{grasaPct !== null ? `${fmt(grasaPct)} %` : '--'}</td>
                    </tr>
                    <tr>
                      <td className="py-1.5 px-3 font-bold text-blue-600 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Tejido Residual / Óseo
                      </td>
                      <td className="py-1.5 px-3 text-right font-black">{masaResidualKg !== null ? `${fmt(masaResidualKg)} kg` : '--'}</td>
                      <td className="py-1.5 px-3 text-right font-semibold">{peso && masaResidualKg !== null ? `${fmt((masaResidualKg / peso) * 100)} %` : '--'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            )}
          </section>
        )}

        {/* ===================================================================
            INFORME ANTROPOMÉTRICO (EN PÁGINA 1, AJUSTADO AL ESPACIO RESTANTE)
            =================================================================== */}
        {showInformeAntropometrico && (
          <section
            className="flex-1 min-h-0 flex flex-col border rounded-2xl p-3.5 bg-white overflow-hidden"
            style={{
              borderColor: softBorder,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }}
          >
            <div
              className="shrink-0 flex items-center justify-between gap-2 border-b pb-1.5"
              style={{
                borderBottomColor: primaryColor,
                WebkitPrintColorAdjust: 'exact',
                printColorAdjust: 'exact',
              }}
            >
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
                <h2
                  className="text-xs font-black uppercase tracking-wider"
                  style={{ color: primaryColor }}
                >
                  INFORME ANTROPOMÉTRICO
                </h2>
              </div>
              {informeUrls.length > 1 && (
                <span
                  className="text-[9px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: softBg,
                    color: primaryColor,
                    border: `1px solid ${softBorder}`,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                >
                  {informeUrlsExtra.length > 0
                    ? `Hojas 1–2 de ${informeUrls.length}`
                    : `${informeUrls.length} hojas`}
                </span>
              )}
            </div>

            <div className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden mt-2">
              {informeUrlsPage1.length === 1 ? (
                <img
                  src={informeUrlsPage1[0]}
                  alt="Informe Antropométrico"
                  className="w-full h-full object-contain mx-auto"
                />
              ) : (
                <div className="grid grid-cols-2 gap-2 h-full w-full min-h-0 overflow-hidden">
                  {informeUrlsPage1.map((imgUrl, idx) => (
                    <div key={`p1-img-${idx}`} className="w-full h-full min-h-0 flex items-center justify-center overflow-hidden">
                      <img
                        src={imgUrl}
                        alt={`Informe Antropométrico ${idx + 1}`}
                        className="w-full h-full object-contain mx-auto"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
          </div>
        )}

        {/* Hojas adicionales del Informe Antropométrico si el paciente subió más de 2 imágenes */}
        {informeUrlsExtra.map((imgUrl, idx) => (
          <section
            key={`informe-extra-${idx}`}
            className="page-break print:break-before-page no-break break-inside-avoid rounded-2xl border bg-white p-5 space-y-4"
            style={{
              borderColor: softBorder,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }}
          >
            <div
              className="flex items-center justify-between gap-3 border-b pb-2.5"
              style={{
                borderBottomColor: primaryColor,
                WebkitPrintColorAdjust: 'exact',
                printColorAdjust: 'exact',
              }}
            >
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 shrink-0" style={{ color: primaryColor }} />
                <h2 className="text-sm font-black uppercase tracking-wider" style={{ color: primaryColor }}>
                  INFORME ANTROPOMÉTRICO (CONTINUACIÓN)
                </h2>
              </div>
              <span
                className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: softBg,
                  color: primaryColor,
                  border: `1px solid ${softBorder}`,
                  WebkitPrintColorAdjust: 'exact',
                  printColorAdjust: 'exact',
                }}
              >
                Hoja {idx + 3} de {informeUrls.length}
              </span>
            </div>
            <div className="flex items-center justify-center bg-white rounded-xl p-2">
              <img
                src={imgUrl}
                alt={`Informe Antropométrico ${idx + 3}`}
                className="w-full max-h-[210mm] object-contain mx-auto"
              />
            </div>
          </section>
        ))}

        {/* ===================================================================
            SECCIÓN 3: PLAN NUTRICIONAL (GRID DE MACROS + BLOQUES DE COMIDA)
            =================================================================== */}
        {hasPlanSection && (
          <section className={`${hasPage1Content ? 'page-break print:break-before-page ' : ''}border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300 w-full`}>
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <Utensils className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                3. Plan Nutricional & Pauta Dietética
              </h2>
            </div>

            {/* GRID DE REQUERIMIENTOS FORZADO PARA IMPRESIÓN */}
            {!hasPlan ? (
              <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                Sin plan nutricional registrado para este paciente.
              </div>
            ) : (
            <>
            <div className="grid grid-cols-5 gap-3 print:grid-cols-5 mb-6 w-full">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center print:bg-amber-50">
                <span className="block text-[10px] font-bold text-amber-800 uppercase tracking-wider print:text-gray-700">
                  Calorías Totales
                </span>
                <span className="text-xl font-black text-amber-900 print:text-black mt-1 block">
                  {Math.round(reqCalorias)} <span className="text-xs font-semibold">kcal</span>
                </span>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center print:bg-rose-50">
                <span className="block text-[10px] font-bold text-rose-800 uppercase tracking-wider print:text-gray-700">
                  Proteínas
                </span>
                <span className="text-xl font-black text-rose-900 print:text-black mt-1 block">
                  {Math.round(reqProteinas)} <span className="text-xs font-semibold">g</span>
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center print:bg-amber-50">
                <span className="block text-[10px] font-bold text-amber-800 uppercase tracking-wider print:text-gray-700">
                  Grasas
                </span>
                <span className="text-xl font-black text-amber-900 print:text-black mt-1 block">
                  {Math.round(reqGrasas)} <span className="text-xs font-semibold">g</span>
                </span>
              </div>
              <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 text-center print:bg-teal-50">
                <span className="block text-[10px] font-bold text-teal-800 uppercase tracking-wider print:text-gray-700">
                  Carbohidratos
                </span>
                <span className="text-xl font-black text-teal-900 print:text-black mt-1 block">
                  {Math.round(reqCarbos)} <span className="text-xs font-semibold">g</span>
                </span>
              </div>
              <div
                className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-center print:bg-sky-50"
                style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
              >
                <span className="block text-[10px] font-bold text-sky-800 uppercase tracking-wider print:text-gray-700">
                  Hidratación
                </span>
                <span className="text-xl font-black text-sky-900 print:text-black mt-1 block">
                  {reqAguaLitros} <span className="text-xs font-semibold">L</span>
                </span>
                <span className="block text-[10px] font-medium text-sky-700 mt-0.5 print:text-gray-600">
                  {reqAguaVasos !== null ? `~${reqAguaVasos} vasos/día` : 'Según tolerancia'}
                </span>
              </div>
            </div>

            {/* LISTADO SECUENCIAL DE TODOS LOS MENÚS, BLOQUES DE COMIDA Y RECETAS */}
            <div className="flex flex-col gap-6 w-full mt-6 print:block">
              {(() => {
                const MEAL_ORDER_KEYS = [
                  'desayuno',
                  'media_manana',
                  'almuerzo',
                  'merienda_1',
                  'merienda',
                  'merienda_2',
                  'cena',
                  'merienda_noche'
                ]

                const orderMealKeys = (mealsObj) => {
                  const matchedLowerKeys = new Set()
                  const orderedKeys = []
                  MEAL_ORDER_KEYS.forEach(orderKey => {
                    const foundKey = Object.keys(mealsObj).find(k => k.toLowerCase() === orderKey.toLowerCase())
                    if (foundKey && Array.isArray(mealsObj[foundKey]) && mealsObj[foundKey].length > 0) {
                      orderedKeys.push(foundKey)
                      matchedLowerKeys.add(foundKey.toLowerCase())
                    }
                  })
                  Object.keys(mealsObj).forEach(k => {
                    if (!matchedLowerKeys.has(k.toLowerCase()) && Array.isArray(mealsObj[k]) && mealsObj[k].length > 0) {
                      orderedKeys.push(k)
                    }
                  })
                  return orderedKeys
                }

                const menusWithMeals = menuList
                  .map(m => ({ ...m, orderedKeys: orderMealKeys(m.meals || {}) }))
                  .filter(m => m.orderedKeys.length > 0)

                if (menusWithMeals.length === 0) {
                  return (
                    <div className="w-full text-center py-6 text-slate-400 italic text-sm">
                      Sin comidas registradas en este plan.
                    </div>
                  )
                }

                return menusWithMeals.map((menuItem, mIdx) => (
                  <div key={menuItem.id || mIdx} className="space-y-4">
                    {menusWithMeals.length > 1 && (
                      <div
                        className="flex items-center gap-3 pt-2 pb-1 border-b"
                        style={{ borderBottomColor: softBorder }}
                      >
                        <span
                          className="text-xs font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border"
                          style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
                        >
                          {menuItem.nombre || `Menú ${mIdx + 1}`}
                        </span>
                      </div>
                    )}

                    {menuItem.orderedKeys.map((bloqueKey) => {
                      const meta = MEAL_META[bloqueKey.toLowerCase()] || { 
                        label: bloqueKey.charAt(0).toUpperCase() + bloqueKey.slice(1).replace(/_/g, ' '), 
                        icon: '🍽️', 
                        color: 'border-slate-200 bg-slate-50 text-slate-800' 
                      }
                      const items = menuItem.meals[bloqueKey] || []

                      return (
                        <div 
                          key={`${menuItem.id}-${bloqueKey}`} 
                          className="no-break w-full border border-slate-200 rounded-xl overflow-hidden bg-white mb-5 print:border-slate-300 print:mb-6"
                        >
                          {/* Cabecera del bloque */}
                          <div className="bg-slate-100 print:bg-slate-100 px-4 py-2.5 border-b border-slate-200 print:border-slate-300 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-base leading-none">{meta.icon}</span>
                              <h3 className="font-black text-xs sm:text-sm text-slate-900 uppercase tracking-wider print:text-black">
                                {meta.label.toUpperCase()}
                              </h3>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500 print:text-gray-600">
                              {items.length} {items.length === 1 ? 'preparación' : 'preparaciones'}
                            </span>
                          </div>

                          {/* Contenido: Lista en una sola columna vertical */}
                          <div className="flex flex-col divide-y divide-slate-100 w-full p-4 print:p-4">
                            {items.map((entry, idx) => {
                              const isReceta = entry.tipo === 'receta'
                              const tieneIngredientes = isReceta && Array.isArray(entry.ingredientes) && entry.ingredientes.length > 0
                              const entryKcal = isReceta ? getRecetaTotalKcal(entry) : getScaledItemKcal(entry)

                              return (
                                <div key={idx} className="py-3 first:pt-0 last:pb-0 w-full break-words">
                                  {/* Fila principal del alimento o receta */}
                                  <div className="flex items-start justify-between gap-4 w-full">
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <span className="font-bold text-sm text-slate-900 print:text-black break-words">
                                        {isReceta ? `🍲 ${entry.nombre}` : `• ${entry.nombre}`}
                                      </span>
                                      {isReceta && (
                                        <span className="text-[9px] uppercase tracking-wider bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold px-1.5 py-0.5 rounded print:border-indigo-300 shrink-0">
                                          Receta
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-right shrink-0">
                                      <span className="text-xs font-bold text-slate-800 print:text-black whitespace-nowrap">
                                        {!isReceta && entry.cantidad ? `${entry.cantidad}g` : ''}
                                        {entryKcal !== null ? `${!isReceta && entry.cantidad ? ' · ' : ''}${entryKcal} kcal` : ''}
                                      </span>
                                    </div>
                                  </div>

                                  {/* Lista de ingredientes limpia para recetas con kcal escaladas */}
                                  {tieneIngredientes && (
                                    <div className="mt-2.5 bg-slate-50/70 border border-slate-200/80 rounded-lg p-3 w-full print:bg-white print:border-slate-300">
                                      <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2 print:text-black">
                                        Ingredientes:
                                      </p>
                                      <ul className="divide-y divide-slate-100 w-full text-xs">
                                        {entry.ingredientes.map((ing, iIdx) => {
                                          const ingKcal = getScaledItemKcal(ing)
                                          return (
                                            <li key={iIdx} className="py-1.5 flex items-center justify-between gap-4 w-full first:pt-0 last:pb-0">
                                              <span className="text-slate-700 print:text-gray-800 break-words flex-1 min-w-0">
                                                ↳ {ing.nombre}
                                              </span>
                                              <span className="text-slate-500 font-medium text-right shrink-0 print:text-gray-700 whitespace-nowrap">
                                                {ing.cantidad ? `${ing.cantidad}g` : ''}
                                                {ingKcal !== null ? ` (${ingKcal} kcal)` : ''}
                                              </span>
                                            </li>
                                          )
                                        })}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ))
              })()}
            </div>
            </>
            )}

          </section>
        )}

        {/* ===================================================================
            SECCIÓN SMAE SIMPLIFICADA PARA EL PACIENTE: DISTRIBUCIÓN DE EQUIVALENCIAS
            =================================================================== */}
        {showDietocalculo && (() => {
          const eqRaw = selectedDietocalculo?.equivalentes || {}
          const eqValues = (eqRaw?.valores && typeof eqRaw.valores === 'object') ? eqRaw.valores : (eqRaw || {})

          const toCleanEq = (val) => {
            const rounded = round1(safeNum(val, 0))
            return rounded > 0 ? Number(rounded.toFixed(1)) : 0
          }

          // Fusión de AOA MBAG y AOA BAG en una sola fila "Proteínas"
          const filasDistribucion = []
          for (const g of SMAE_GRUPOS) {
            if (g.id === 'aoa_bag') continue

            if (g.id === 'aoa_mbag') {
              const totalProt = toCleanEq(safeNum(eqValues?.aoa_mbag, 0) + safeNum(eqValues?.aoa_bag, 0))
              if (totalProt <= 0) continue
              filasDistribucion.push({
                id: 'proteinas',
                nombre: 'Proteínas',
                total: totalProt,
              })
              continue
            }

            const totalGrupo = toCleanEq(eqValues?.[g.id])
            if (totalGrupo <= 0) continue
            filasDistribucion.push({
              id: g.id,
              nombre: g.nombre,
              total: totalGrupo,
            })
          }

          const fechaDieto = selectedDietocalculo?.fecha_creacion
            ? new Date(selectedDietocalculo.fecha_creacion).toLocaleDateString('es-ES', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })
            : fecha

          return (
            <section className="page-break print:break-before-page no-break break-inside-avoid border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300 space-y-4 w-full">
              {/* Cabecera limpia orientada al paciente */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderBottomColor: softBorder }}>
                <div className="flex items-center gap-2.5">
                  <Calculator className="w-5 h-5 shrink-0" style={{ color: primaryColor }} />
                  <div>
                    <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                      DISTRIBUCIÓN DE EQUIVALENCIAS
                    </h2>
                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                      Porciones diarias recomendadas por grupo de alimentos · {fechaDieto}
                    </p>
                  </div>
                </div>
              </div>

              {filasDistribucion.length === 0 ? (
                <div className="p-4 border border-dashed border-slate-200 rounded-xl text-center text-slate-400 italic text-xs">
                  No se asignaron equivalencias en este plan.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl overflow-hidden max-w-2xl mx-auto">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr
                        className="border-b border-slate-200 text-[10px] font-black uppercase tracking-wider"
                        style={{
                          backgroundColor: softBg,
                          borderBottomColor: softBorder,
                          color: primaryColor,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                      >
                        <th className="py-2.5 px-5 text-left w-[68%]">Grupo</th>
                        <th className="py-2.5 px-5 text-center w-[32%]">Equivalencias</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filasDistribucion.map((fila, idx) => (
                        <tr key={fila.id} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                          <td className="py-2.5 px-5 font-bold text-slate-800">{fila.nombre}</td>
                          <td
                            className="py-2.5 px-5 text-center font-black text-xs"
                            style={{
                              color: primaryColor,
                              backgroundColor: softBg,
                              WebkitPrintColorAdjust: 'exact',
                              printColorAdjust: 'exact',
                            }}
                          >
                            {fila.total}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )
        })()}

        {/* ===================================================================
            SECCIÓN 4: GRÁFICA DE PROGRESO HISTÓRICO (RECHARTS FIJO)
            =================================================================== */}
        {hasProgresoSection && (
          <section className={`${hasPage1Content && !hasPlanSection && !showDietocalculo ? 'page-break print:break-before-page ' : ''}no-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300`}>
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <TrendingUp className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                4. Evolución y Progreso Histórico
              </h2>
            </div>

            {dataHistorial.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                Sin registros históricos de evolución antropométrica todavía.
              </div>
            ) : (
            <div className="flex flex-col items-center">
              <LineChart
                width={650}
                height={200}
                data={dataHistorial}
                margin={{ top: 10, right: 30, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="fecha" stroke="#64748b" tick={{ fontSize: 10, fontWeight: 600 }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Line
                  type="monotone"
                  dataKey="peso"
                  name="Peso Total (kg)"
                  stroke={primaryColor}
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="porcentajeGrasa"
                  name="% Grasa"
                  stroke="#f43f5e"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="masaMuscular"
                  name="Masa Muscular (kg)"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
              </LineChart>

              <div className="w-full mt-4">
                <table className="w-full text-xs text-left border border-slate-200 rounded-xl overflow-hidden print:border-slate-300">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold print:bg-slate-100">
                    <tr>
                      <th className="py-2 px-3">Fecha / Control</th>
                      <th className="py-2 px-3 text-right">Peso</th>
                      <th className="py-2 px-3 text-right">% Grasa</th>
                      <th className="py-2 px-3 text-right">Masa Muscular</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dataHistorial.map((reg, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-semibold text-slate-800">{reg.fecha}</td>
                        <td className="py-2 px-3 text-right font-bold" style={{ color: primaryColor }}>{reg.peso !== null ? `${fmt(reg.peso)} kg` : '--'}</td>
                        <td className="py-2 px-3 text-right font-bold text-rose-600">{reg.porcentajeGrasa !== null ? `${fmt(reg.porcentajeGrasa)} %` : '--'}</td>
                        <td className="py-2 px-3 text-right font-bold text-blue-600">{reg.masaMuscular !== null ? `${fmt(reg.masaMuscular)} kg` : '--'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            )}
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 5: TABLAS ISAK, PLIEGUES Y PUNTUACIONES Z (SIN DATOS FALSOS)
            =================================================================== */}
        {(activeConfig.tablasISAK ?? activeConfig.antropometria) && (() => {
          const isakSrc = (patientData.datosIsak && typeof patientData.datosIsak === 'object')
            ? patientData.datosIsak
            : {}
          const legacyAntro = (patientData.formAntro && typeof patientData.formAntro === 'object')
            ? patientData.formAntro
            : {}

          const pickIsak = (kNew, kLegacy) => {
            const v = isakSrc[kNew] ?? legacyAntro[kLegacy]
            return v !== '' && v != null && Number.isFinite(Number(v)) ? Number(v) : null
          }

          const perimetrosRows = [
            { label: 'Brazo Relajado',  val: pickIsak('perBrazoRel', 'c_brazo_rel') },
            { label: 'Brazo Contraído', val: pickIsak('perBrazoCon', 'c_brazo_con') },
            { label: 'Cintura Mínima',  val: pickIsak('perCintura', 'c_cintura') },
            { label: 'Cadera Máxima',   val: pickIsak('perCaderas', 'c_cadera') },
            { label: 'Muslo Medial',    val: pickIsak('perMuslo', 'c_muslo') },
            { label: 'Pantorrilla',     val: pickIsak('perPierna', 'c_pantorrilla') },
          ]

          const plieguesRows = [
            { label: 'Tricipital',         val: pickIsak('pTriceps', 'p_tricipital') },
            { label: 'Bicipital',          val: pickIsak('pBiceps', 'p_bicipital') },
            { label: 'Subescapular',       val: pickIsak('pSubescapular', 'p_subescapular') },
            { label: 'Cresta Ilíaca',      val: pickIsak('pCrestaIliaca', 'p_cresta') },
            { label: 'Supraespinal',       val: pickIsak('pSupraespinal', 'p_suprailiaco') },
            { label: 'Abdominal',          val: pickIsak('pAbdominal', 'p_abdominal') },
            { label: 'Muslo Anterior',     val: pickIsak('pMuslo', 'p_muslo') },
            { label: 'Pantorrilla Medial', val: pickIsak('pPierna', 'p_pantorrilla') },
          ]

          const hasAnyIsak = [...perimetrosRows, ...plieguesRows].some(r => r.val !== null)

          return (
            <section className="page-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300">
              <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
                <Ruler className="w-5 h-5" style={{ color: primaryColor }} />
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                  5. Cineantropometría ISAK Completa
                </h2>
              </div>

              {!hasAnyIsak ? (
                <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                  Sin evaluación antropométrica registrada para este paciente.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-6 text-xs">
                  <div>
                    <h3 className="font-bold text-slate-800 mb-2 uppercase text-[11px] border-b border-slate-200 pb-1">
                      Perímetros Corporales (cm)
                    </h3>
                    <table className="w-full text-left border-collapse">
                      <tbody>
                        {perimetrosRows.map(row => (
                          <tr key={row.label} className="border-b border-slate-100 last:border-b-0">
                            <td className="py-1.5 text-slate-600">{row.label}</td>
                            <td className="py-1.5 text-right font-bold">
                              {row.val !== null ? `${fmt(row.val)} cm` : '--'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-800 mb-2 uppercase text-[11px] border-b border-slate-200 pb-1">
                      Pliegues Cutáneos (mm)
                    </h3>
                    <table className="w-full text-left border-collapse">
                      <tbody>
                        {plieguesRows.map(row => (
                          <tr key={row.label} className="border-b border-slate-100 last:border-b-0">
                            <td className="py-1.5 text-slate-600">{row.label}</td>
                            <td className="py-1.5 text-right font-bold">
                              {row.val !== null ? `${fmt(row.val)} mm` : '--'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )
        })()}

        {/* ===================================================================
            SECCIÓN 6: SOMATOCARTA & ÍNDICES CLÍNICOS AVANZADOS (REAL)
            =================================================================== */}
        {(activeConfig.somatocarta ?? activeConfig.indices) && (() => {
          const isMale = esMasculino(patientData.sexo)
          let iccRiesgoTxt = 'Sin medición'
          let iccRiesgoCls = 'text-slate-400'
          if (iccNum !== null) {
            if (isMale) {
              if (iccNum < 0.85) { iccRiesgoTxt = 'Riesgo bajo'; iccRiesgoCls = 'text-emerald-600' }
              else if (iccNum < 0.95) { iccRiesgoTxt = 'Riesgo moderado'; iccRiesgoCls = 'text-amber-600' }
              else { iccRiesgoTxt = 'Riesgo alto'; iccRiesgoCls = 'text-rose-600' }
            } else {
              if (iccNum < 0.85) { iccRiesgoTxt = 'Riesgo normal'; iccRiesgoCls = 'text-emerald-600' }
              else { iccRiesgoTxt = 'Riesgo elevado'; iccRiesgoCls = 'text-rose-600' }
            }
          }

          const somatoLabelReal = patientData.somatoLabel || patientData.somatotipo || null

          return (
            <section className={`${hasPage1Content && !hasPlanSection && !showDietocalculo && !hasProgresoSection && !hasTablasISAKSection ? 'page-break print:break-before-page ' : ''}no-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300`}>
              <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
                <Compass className="w-5 h-5" style={{ color: primaryColor }} />
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                  6. Índices Clínicos Avanzados &amp; Somatotipo
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-4 text-xs">
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-300">
                  <span className="block text-slate-500 font-bold text-[10px] uppercase">Riesgo Cardiovascular (ICC)</span>
                  <span className="text-xl font-black text-slate-900 mt-1 block print:text-black">{icc}</span>
                  <span className={`text-[10px] font-bold mt-1 block ${iccRiesgoCls}`}>{iccRiesgoTxt}</span>
                </div>
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-300">
                  <span className="block text-slate-500 font-bold text-[10px] uppercase">Índice Músculo / Grasa</span>
                  <span className="text-xl font-black mt-1 block print:text-black" style={{ color: primaryColor }}>
                    {grasaKg !== null && grasaKg > 0 && musculoKg !== null ? (musculoKg / grasaKg).toFixed(2) : '--'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">Relación hipertrofia/adiposidad</span>
                </div>
                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-300">
                  <span className="block text-slate-500 font-bold text-[10px] uppercase">Clasificación Somatotipo</span>
                  <span className="text-sm font-black text-indigo-700 mt-1.5 block print:text-black">
                    {somatoLabelReal || '--'}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium mt-1 block">
                    {somatoLabelReal ? 'Somatotipo Heath-Carter' : 'Sin evaluación antropométrica'}
                  </span>
                </div>
              </div>
            </section>
          )
        })()}

        {/* ===================================================================
            SECCIÓN 7: LISTA DE INTERCAMBIOS DE ALIMENTOS
            =================================================================== */}
        {showListaIntercambios && (
          <section className={`${hasPriorSections ? 'print:break-before-page page-break ' : ''}space-y-4`}>
            {/* Encabezado limpio de la guía */}
            <div
              className="no-break break-inside-avoid rounded-2xl border p-5 bg-white"
              style={{ borderColor: softBorder, WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
            >
              <div className="flex items-center justify-between gap-3 border-b pb-2.5 mb-3" style={{ borderBottomColor: softBorder }}>
                <div className="flex items-center gap-2">
                  <ArrowLeftRight className="w-5 h-5 shrink-0" style={{ color: primaryColor }} />
                  <div>
                    <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                      Lista de Intercambios de Alimentos
                    </h2>
                    <p className="text-[10px] text-slate-500 font-medium">
                      {LISTA_INTERCAMBIOS_UCV_META.subtitulo}
                    </p>
                  </div>
                </div>
                <span
                  className="text-[9px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full shrink-0"
                  style={{
                    backgroundColor: softBg,
                    color: primaryColor,
                    border: `1px solid ${softBorder}`,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                >
                  {listasIntercambiosFiltradas.length} {listasIntercambiosFiltradas.length === 1 ? 'Grupo' : 'Grupos'} · Guía Práctica
                </span>
              </div>

              <ul className="space-y-1 text-[10px] text-slate-600 leading-relaxed">
                {LISTA_INTERCAMBIOS_UCV_META.instruccionesUso.map((inst, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="font-black mt-0.5" style={{ color: primaryColor }}>•</span>
                    <span>{inst}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Grupos filtrados activos */}
            <div className="space-y-5">
              {listasIntercambiosFiltradas.map((lista, listaIdx) => {
                // Lista 2: columnas paralelas limpias para lectura rápida de hortalizas
                const midpoint = lista.tipoTabla === 'lista_simple'
                  ? Math.ceil((lista.alimentosSimples?.length || 0) / 2)
                  : 0
                const colLeft = lista.tipoTabla === 'lista_simple'
                  ? (lista.alimentosSimples || []).slice(0, midpoint)
                  : []
                const colRight = lista.tipoTabla === 'lista_simple'
                  ? (lista.alimentosSimples || []).slice(midpoint)
                  : []
                const notaGrupo = String(notasIntercambiosPorGrupo?.[lista.id] || '').trim()
                const groupPalette = getListaColorPalette(lista)

                return (
                  <div
                    key={lista.id}
                    className={`${listaIdx > 0 ? 'pt-1' : ''} space-y-2.5`}
                  >
                    {/* Cabecera del Grupo con paleta diferenciada del grupo */}
                    <div
                      className="rounded-xl px-4 py-2 flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: groupPalette.headerBg,
                        borderColor: groupPalette.accent,
                        color: '#ffffff',
                        WebkitPrintColorAdjust: 'exact',
                        printColorAdjust: 'exact',
                        breakAfter: 'avoid',
                        pageBreakAfter: 'avoid',
                      }}
                    >
                      <h3 className="text-xs font-black tracking-wider uppercase text-white">
                        {lista.titulo}
                      </h3>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded bg-white/20 text-white shrink-0">
                        Grupo {listaIdx + 1} de {listasIntercambiosFiltradas.length}
                      </span>
                    </div>

                    {/* Aporte nutricional resumen (Listas 2, 3, 4, 6) */}
                    {lista.aporteResumen && (
                      <div
                        className="no-break break-inside-avoid rounded-xl px-3.5 py-2 text-[10px] text-slate-700 leading-relaxed border"
                        style={{
                          backgroundColor: groupPalette.softBg,
                          borderColor: groupPalette.border,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                      >
                        {lista.aporteResumen}
                      </div>
                    )}

                    {/* Tabla de aportes por subtipo (Listas 1 y 5) */}
                    {lista.tablaAportes && (
                      <div
                        className="no-break break-inside-avoid border rounded-xl overflow-hidden bg-white"
                        style={{
                          borderColor: groupPalette.border,
                          breakAfter: 'avoid',
                          pageBreakAfter: 'avoid',
                        }}
                      >
                        {lista.aporteIntro && (
                          <div
                            className="px-3 py-1.5 text-[10px] font-bold border-b"
                            style={{
                              backgroundColor: groupPalette.softBg,
                              borderBottomColor: groupPalette.border,
                              color: groupPalette.text,
                              WebkitPrintColorAdjust: 'exact',
                              printColorAdjust: 'exact',
                            }}
                          >
                            {lista.aporteIntro}
                          </div>
                        )}
                        <table className="w-full text-[10px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                              {lista.tablaAportes.headers.map((h, i) => (
                                <th
                                  key={h}
                                  className={`py-1.5 px-2.5 font-extrabold uppercase tracking-wider ${
                                    i === 0 ? 'text-left' : 'text-center'
                                  }`}
                                >
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {lista.tablaAportes.rows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className={`border-b border-slate-100 last:border-b-0 ${
                                  rIdx % 2 === 1 ? 'bg-slate-50' : 'bg-white'
                                }`}
                              >
                                {row.map((cell, cIdx) => (
                                  <td
                                    key={cIdx}
                                    className={`py-1 px-2.5 ${
                                      cIdx === 0 ? 'text-left font-semibold text-slate-800' : 'text-center text-slate-700 font-medium'
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Notas previas o medidas prácticas generales */}
                    {Array.isArray(lista.notasPrevias) && lista.notasPrevias.length > 0 && (
                      <p className="text-[10px] text-slate-600 italic px-1">
                        {lista.notasPrevias.join(' ')}
                      </p>
                    )}

                    {lista.medidaGeneralTitulo && (
                      <div
                        className="no-break break-inside-avoid rounded-xl border px-3.5 py-2 text-[10px] text-slate-700"
                        style={{
                          backgroundColor: groupPalette.softBg,
                          borderColor: groupPalette.border,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                          breakAfter: 'avoid',
                          pageBreakAfter: 'avoid',
                        }}
                      >
                        <p className="font-bold mb-1" style={{ color: groupPalette.text }}>{lista.medidaGeneralTitulo}</p>
                        <ul className="space-y-0.5 pl-1">
                          {(lista.medidasGenerales || []).map((mg, mIdx) => (
                            <li key={mIdx} className="flex items-start gap-1.5">
                              <span className="font-bold" style={{ color: groupPalette.accent }}>*</span>
                              <span>{mg}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {lista.introTabla && (
                      <p
                        className="text-[10px] font-bold text-slate-700 px-1"
                        style={{ breakAfter: 'avoid', pageBreakAfter: 'avoid' }}
                      >
                        {lista.introTabla}
                      </p>
                    )}

                    {/* Tabla lista simple de 2 columnas (Lista 2: Hortalizas y Vegetales) */}
                    {lista.tipoTabla === 'lista_simple' && (
                      <div
                        className="no-break break-inside-avoid border rounded-xl overflow-hidden bg-white"
                        style={{ borderColor: groupPalette.border }}
                      >
                        <table className="w-full text-[10px] border-collapse">
                          <thead>
                            <tr
                              className="border-b"
                              style={{
                                backgroundColor: groupPalette.softBg,
                                borderBottomColor: groupPalette.border,
                                color: groupPalette.text,
                                WebkitPrintColorAdjust: 'exact',
                                printColorAdjust: 'exact',
                              }}
                            >
                              <th colSpan={2} className="py-1.5 px-3 text-center font-black uppercase tracking-wider">
                                ALIMENTO
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {colLeft.map((itemLeft, idx) => {
                              const rightItem = colRight[idx]
                              const leftLabel = typeof itemLeft === 'string' ? itemLeft : (itemLeft?.nombre || '')
                              const rightLabel = typeof rightItem === 'string' ? rightItem : (rightItem?.nombre || '')
                              return (
                                <tr
                                  key={itemLeft?.id || idx}
                                  className={`border-b border-slate-100 last:border-b-0 ${
                                    idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'
                                  }`}
                                >
                                  <td className="py-1 px-3 text-slate-800 font-medium w-1/2 border-r border-slate-100">
                                    {leftLabel}
                                  </td>
                                  <td className="py-1 px-3 text-slate-800 font-medium w-1/2">
                                    {rightLabel}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Tablas estándar agrupadas por subgrupos activos (Listas 1, 3, 4, 5, 6) */}
                    {lista.tipoTabla === 'estandar' && Array.isArray(lista.subgrupos) && (
                      <div className="space-y-2.5">
                        {lista.subgrupos.map((sub) => {
                          const isCompactSubgroup = (sub.items?.length || 0) <= 12
                          return (
                            <div
                              key={sub.id || sub.nombre}
                              className={`${isCompactSubgroup ? 'no-break break-inside-avoid ' : ''}border rounded-xl overflow-hidden bg-white`}
                              style={{ borderColor: groupPalette.border }}
                            >
                              <table className="w-full text-[10px] border-collapse">
                                <thead>
                                  <tr
                                    className="border-b"
                                    style={{
                                      backgroundColor: groupPalette.softBg,
                                      borderBottomColor: groupPalette.border,
                                      color: groupPalette.text,
                                      WebkitPrintColorAdjust: 'exact',
                                      printColorAdjust: 'exact',
                                    }}
                                  >
                                    <th className="py-1.5 px-3 text-left font-black uppercase tracking-wider w-[48%]">
                                      {sub.nombre}
                                    </th>
                                    <th className="py-1.5 px-2.5 text-left font-black uppercase tracking-wider w-[38%]">
                                      Medida Práctica
                                    </th>
                                    <th className="py-1.5 px-2.5 text-center font-black uppercase tracking-wider w-[14%]">
                                      gramos / cc
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {sub.items.map((item, idx) => (
                                    <tr
                                      key={item.id || `${sub.nombre}-${idx}`}
                                      className={`border-b border-slate-100 last:border-b-0 break-inside-avoid ${
                                        idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'
                                      }`}
                                    >
                                      <td className="py-1 px-3 text-slate-800 font-medium align-top leading-snug">
                                        {item.alimento}
                                      </td>
                                      <td className="py-1 px-2.5 text-slate-600 align-top leading-snug">
                                        {item.medidaPractica}
                                      </td>
                                      <td className="py-1 px-2.5 text-center font-bold text-slate-800 align-top whitespace-nowrap">
                                        {item.gramosCc}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    {/* Notas aclaratorias del grupo */}
                    {Array.isArray(lista.notas) && lista.notas.length > 0 && (
                      <div className="no-break break-inside-avoid rounded-lg bg-amber-50/60 border border-amber-200/80 px-3 py-1.5 text-[9.5px] text-amber-900 space-y-0.5">
                        {lista.notas.map((n, nIdx) => (
                          <p key={nIdx} className="font-medium">{n}</p>
                        ))}
                      </div>
                    )}

                    {/* Tips nutricionales del grupo (Listas 3 y 4) */}
                    {Array.isArray(lista.tipsNutricionales) && lista.tipsNutricionales.length > 0 && (
                      <div
                        className="no-break break-inside-avoid rounded-xl border px-3.5 py-2 text-[10px] text-slate-700"
                        style={{
                          backgroundColor: groupPalette.softBg,
                          borderColor: groupPalette.border,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                      >
                        <p className="text-[9.5px] font-black uppercase tracking-wider underline mb-1" style={{ color: groupPalette.text }}>
                          TIPS NUTRICIONALES
                        </p>
                        <ul className="space-y-0.5">
                          {lista.tipsNutricionales.map((tip, tIdx) => (
                            <li key={tIdx} className="flex items-start gap-1.5 leading-snug">
                              <span className="font-black" style={{ color: groupPalette.accent }}>*</span>
                              <span>{tip}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Nota clínica personalizada del grupo para el paciente */}
                    {notaGrupo && (
                      <div
                        className="no-break break-inside-avoid rounded-xl border px-4 py-3 text-[10px] text-slate-800"
                        style={{
                          backgroundColor: groupPalette.softBg,
                          borderColor: groupPalette.border,
                          borderLeftWidth: '4px',
                          borderLeftStyle: 'solid',
                          borderLeftColor: groupPalette.accent,
                          WebkitPrintColorAdjust: 'exact',
                          printColorAdjust: 'exact',
                        }}
                      >
                        <p
                          className="text-[9.5px] font-black uppercase tracking-wider mb-1"
                          style={{ color: groupPalette.text }}
                        >
                          Nota clínica para el paciente
                        </p>
                        <p className="text-slate-700 leading-relaxed whitespace-pre-line font-medium">
                          {notaGrupo}
                        </p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            {/* Pie académico de fuente general */}
            <div className="no-break break-inside-avoid border-t border-slate-200 pt-2 text-[9px] text-slate-500 space-y-0.5">
              {LISTA_INTERCAMBIOS_UCV_META.fuentes.map((f, fIdx) => (
                <p key={fIdx}>{f}</p>
              ))}
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 9: RECOMENDACIONES GENERALES (SIEMPRE LA ÚLTIMA PÁGINA)
            =================================================================== */}
        {showRecomendacionesGenerales && (
          <section
            className={`${hasPriorBeforeRecomendaciones ? 'print:break-before-page page-break ' : ''}no-break break-inside-avoid rounded-2xl border bg-white p-6 space-y-4`}
            style={{
              borderColor: softBorder,
              WebkitPrintColorAdjust: 'exact',
              printColorAdjust: 'exact',
            }}
          >
            <div
              className="flex items-center justify-between gap-3 border-b pb-3"
              style={{
                borderBottomColor: primaryColor,
                WebkitPrintColorAdjust: 'exact',
                printColorAdjust: 'exact',
              }}
            >
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: softBg,
                    border: `1px solid ${softBorder}`,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                  }}
                >
                  <FileText className="w-4 h-4" style={{ color: primaryColor }} />
                </div>
                <div>
                  <h2
                    className="text-sm font-black uppercase tracking-wider"
                    style={{ color: primaryColor }}
                  >
                    RECOMENDACIONES GENERALES
                  </h2>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Pautas clínicas e indicaciones personalizadas para el paciente
                  </p>
                </div>
              </div>
            </div>

            <div
              className="rounded-xl border p-5 text-[12px] text-slate-800 leading-relaxed font-medium [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_li]:my-0.5 [&_p]:mb-1.5 last:[&_p]:mb-0 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
              style={{
                backgroundColor: softBg,
                borderColor: softBorder,
                borderLeftWidth: '4px',
                borderLeftStyle: 'solid',
                borderLeftColor: primaryColor,
                WebkitPrintColorAdjust: 'exact',
                printColorAdjust: 'exact',
              }}
              dangerouslySetInnerHTML={{ __html: recomendacionesSanitizadasHtml }}
            />
          </section>
        )}

        {/* ===================================================================
            BLOQUE DE VALIDACIÓN FINAL (SI posicionFirmaSello === 'final')
            =================================================================== */}
        {theme.posicionFirmaSello === 'final' && (
          <section
            className="no-break break-inside-avoid border rounded-2xl p-6 bg-white mt-4"
            style={{ borderColor: softBorder }}
          >
            <div className="flex flex-col items-center text-center space-y-3">
              {(hasFirma || hasSello) && (
                <div className="flex items-center justify-center gap-8 min-h-[80px]">
                  {hasFirma && (
                    <img
                      src={perfil.firma_url}
                      alt="Firma del especialista"
                      className="h-20 max-w-[200px] object-contain mix-blend-multiply"
                    />
                  )}
                  {hasSello && (
                    <img
                      src={perfil.sello_url}
                      alt="Sello profesional"
                      className="h-20 max-w-[160px] object-contain mix-blend-multiply"
                    />
                  )}
                </div>
              )}
              <div
                className="min-w-[280px] max-w-md border-t-2 pt-2 px-4"
                style={{ borderTopColor: primaryColor }}
              >
                <p className="text-xs font-black text-slate-900">{nombreEspecialista}</p>
                {perfil?.especialidad && (
                  <p className="text-[11px] font-bold" style={{ color: primaryColor }}>
                    {perfil.especialidad}
                  </p>
                )}
                {acreditacion && (
                  <p className="text-[10px] text-slate-500 mt-0.5">{acreditacion}</p>
                )}
              </div>
            </div>
          </section>
        )}

              </div>
            </td>
          </tr>
        </tbody>

        {/* ── 4. EL PIE DE PÁGINA (TFOOT REPETITIVO) ────────────────────── */}
        <tfoot className="w-full">
          <tr>
            <td className="w-full p-0 pt-4 border-none">
              <div
                className="pt-2.5 border-t bg-white space-y-2"
                style={{ borderTopColor: softBorder }}
              >
                {/* Bloque compacto de Firma y Sello en todas las páginas */}
                {theme.posicionFirmaSello === 'todas' && (hasFirma || hasSello || perfil?.nombre_completo) && (
                  <div className="flex items-center justify-between gap-4 pb-1.5 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      {hasFirma && (
                        <img
                          src={perfil.firma_url}
                          alt="Firma"
                          className="max-h-12 max-w-[130px] object-contain mix-blend-multiply"
                        />
                      )}
                      {hasSello && (
                        <img
                          src={perfil.sello_url}
                          alt="Sello"
                          className="max-h-12 max-w-[110px] object-contain mix-blend-multiply"
                        />
                      )}
                    </div>
                    <div className="text-right border-t border-slate-300 pt-1 min-w-[220px] max-w-[380px]">
                      <p className="text-[10px] font-extrabold text-slate-800">{nombreEspecialista}</p>
                      {(perfil?.especialidad || acreditacion) && (
                        <p className="text-[9px] text-slate-500 leading-snug">
                          {[perfil?.especialidad, acreditacion].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Fila de contacto real + nota confidencial */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-500">
                  {theme.mostrarContacto && (
                    perfil?.telefono_contacto || perfil?.instagram_url || perfil?.sitio_web_url || perfil?.email
                  ) ? (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      {perfil?.telefono_contacto && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                          {perfil.telefono_contacto}
                        </span>
                      )}
                      {perfil?.instagram_url && (
                        <span className="inline-flex items-center gap-1">
                          <AtSign className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                          {perfil.instagram_url}
                        </span>
                      )}
                      {perfil?.sitio_web_url && (
                        <span className="inline-flex items-center gap-1">
                          <Globe className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                          {perfil.sitio_web_url}
                        </span>
                      )}
                      {perfil?.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                          {perfil.email}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span>Documento confidencial para uso exclusivo del paciente y su especialista.</span>
                  )}
                  <span className="font-bold text-right" style={{ color: primaryColor }}>
                    {clinicaLinea || 'Informe Clínico de Nutrición'}
                  </span>
                </div>
              </div>
            </td>
          </tr>
        </tfoot>

      </table>
    </div>
  )
})

export default DossierIntegralPrint
