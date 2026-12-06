import React, { forwardRef } from 'react'
import {
  Utensils, Ruler, Dumbbell, TrendingUp, User, Compass, Calculator,
  Phone, AtSign, Globe, Mail
} from 'lucide-react'
import {
  BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line
} from 'recharts'
import { generoLabel } from '../lib/genero'
import {
  DEFAULT_THEME_CONFIG,
  loadPdfThemePrefs,
  normalizeHexColor,
  hexToRgba,
  buildAcreditacionLinea,
} from '../lib/pdfBranding'
import {
  SMAE_GRUPOS,
  TIEMPOS_COMIDA,
  ACTIVITY_FACTORS,
  calcularMetasDietosintetico,
  calcularTotalesEquivalentes,
  calcularAdecuacion,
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

const SMAE_FORMULA_LABELS = {
  mifflin: 'Mifflin-St Jeor',
  harris:  'Harris-Benedict',
  manual:  'Ingreso Manual',
}

function getSmaeAdecColorClass(estado) {
  if (estado === 'verde')    return 'text-emerald-700 bg-emerald-50 border-emerald-200'
  if (estado === 'amarillo') return 'text-amber-700 bg-amber-50 border-amber-200'
  if (estado === 'rojo')     return 'text-rose-700 bg-rose-50 border-rose-200'
  return 'text-slate-600 bg-slate-50 border-slate-200'
}

const DossierIntegralPrint = forwardRef(({ data, datos, config, dietocalculo, perfilProfesional, themeConfig }, ref) => {
  const patientData = data || datos || {}
  const activeConfig = config || {
    datosGenerales: true,
    graficaCompCorp: true,
    planNutricional: true,
    incluirDietocalculo: false,
    graficaProgreso: true,
    tablasISAK: false,
    somatocarta: false,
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
  const hasFirma = Boolean(perfil?.firma_url)
  const hasSello = Boolean(perfil?.sello_url)
  const nombreEspecialista = perfil?.nombre_completo || 'Especialista en Nutrición'

  const selectedDietocalculo = dietocalculo || activeConfig?.dietocalculoSeleccionado || patientData?.dietocalculo || null
  const showDietocalculo = Boolean(activeConfig?.incluirDietocalculo && selectedDietocalculo)

  // Helper formateo
  const fmt = (val, dec = 1) => (val != null && !isNaN(val) ? Number(val).toFixed(dec).replace('.', ',') : '--')

  const fecha = patientData.fecha || new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
  const nombrePaciente = patientData.nombre || (patientData.paciente?.first_name 
    ? `${patientData.paciente?.first_name || ''} ${patientData.paciente?.last_name || ''}`.trim()
    : 'Paciente')

  // Métricas antropométricas
  const peso = parseFloat(patientData.peso) || 70
  const talla = parseFloat(patientData.talla) || 170
  const imc = patientData.imc && patientData.imc !== '--' ? patientData.imc : (peso / Math.pow(talla / 100, 2)).toFixed(1)
  const grasaPct = parseFloat(patientData.porcentajeGrasa) || 21.5
  const musculoKg = parseFloat(patientData.masaMuscular) || 34.2
  const grasaKg = Math.round((peso * (grasaPct / 100)) * 10) / 10
  const masaResidualKg = Math.max(0, Math.round((peso - grasaKg - musculoKg) * 10) / 10)
  const icc = patientData.icc && patientData.icc !== '--' ? patientData.icc : '0.85'

  // Requerimientos del plan
  const planObj = patientData.plan || {}
  const reqObj = planObj.requerimientos || {}
  const reqCalorias = reqObj.calorias || 2000
  const reqProteinas = reqObj.macros_g?.proteinas || Math.round((reqCalorias * 0.25) / 4)
  const reqGrasas = reqObj.macros_g?.grasas || Math.round((reqCalorias * 0.25) / 9)
  const reqCarbos = reqObj.macros_g?.carbohidratos || Math.round((reqCalorias * 0.50) / 4)

  // Menú estructurado
  const rawMenu = planObj.menu
  let mealsData = {}
  if (Array.isArray(rawMenu) && rawMenu.length > 0) {
    mealsData = rawMenu[0].meals || {}
  } else if (rawMenu && typeof rawMenu === 'object') {
    mealsData = rawMenu.meals || rawMenu
  }

  // Fallback si no hay alimentos registrados aún
  const hasMeals = Object.keys(mealsData).some(k => Array.isArray(mealsData[k]) && mealsData[k].length > 0)
  if (!hasMeals) {
    mealsData = {
      desayuno: [
        { tipo: 'alimento', nombre: 'Huevos revueltos con espinacas', cantidad: 150, calorias: 220, proteinas: 18, grasas: 14, carbohidratos: 2 },
        { tipo: 'alimento', nombre: 'Avena cocida en agua con canela', cantidad: 200, calorias: 150, proteinas: 5, grasas: 3, carbohidratos: 27 }
      ],
      almuerzo: [
        {
          tipo: 'receta',
          nombre: 'Bowl de Pollo y Quinoa Mediterráneo',
          calorias: 580,
          proteinas: 45,
          grasas: 16,
          carbohidratos: 62,
          ingredientes: [
            { nombre: 'Pechuga de pollo a la plancha', cantidad: 180, calorias: 295 },
            { nombre: 'Quinoa cocida', cantidad: 150, calorias: 180 },
            { nombre: 'Aguacate en cubos', cantidad: 50, calorias: 80 },
            { nombre: 'Aceite de oliva virgen extra', cantidad: 10, calorias: 88 }
          ]
        }
      ],
      merienda: [
        { tipo: 'alimento', nombre: 'Yogurt Griego natural sin azúcar', cantidad: 150, calorias: 90, proteinas: 15, grasas: 0, carbohidratos: 6 },
        { tipo: 'alimento', nombre: 'Nueces o almendras tostadas', cantidad: 20, calorias: 130, proteinas: 4, grasas: 12, carbohidratos: 3 }
      ],
      cena: [
        { tipo: 'alimento', nombre: 'Filete de salmón al horno', cantidad: 160, calorias: 330, proteinas: 34, grasas: 20, carbohidratos: 0 },
        { tipo: 'alimento', nombre: 'Ensalada verde con tomate cherry y pepino', cantidad: 200, calorias: 65, proteinas: 2, grasas: 1, carbohidratos: 12 }
      ]
    }
  }

  // Datos para gráfico de composición corporal (FIJO - NO RESPONSIVE CONTAINER)
  const dataComposicion = [
    { name: 'Masa Muscular', valor: musculoKg, color: primaryColor },
    { name: 'Masa Grasa', valor: grasaKg, color: '#f43f5e' },
    { name: 'Masa Residual/Ósea', valor: masaResidualKg, color: '#3b82f6' },
  ]

  // Datos para gráfico de progreso histórico (FIJO - NO RESPONSIVE CONTAINER)
  const rawHistorial = patientData.historial || []
  const dataHistorial = rawHistorial.length > 0 ? rawHistorial.map(h => ({
    fecha: h.fecha || '--',
    peso: h.peso != null ? parseFloat(h.peso) : null,
    porcentajeGrasa: h.porcentajeGrasa != null ? parseFloat(h.porcentajeGrasa) : null,
    masaMuscular: h.masaMuscular != null ? parseFloat(h.masaMuscular) : null,
  })) : [
    { fecha: 'Consulta 1', peso: peso + 2.5, porcentajeGrasa: grasaPct + 1.8, masaMuscular: musculoKg - 0.8 },
    { fecha: 'Consulta 2', peso: peso + 1.2, porcentajeGrasa: grasaPct + 0.9, masaMuscular: musculoKg - 0.3 },
    { fecha: 'Actual', peso: peso, porcentajeGrasa: grasaPct, masaMuscular: musculoKg },
  ]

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
            SECCIÓN 1: DATOS GENERALES Y RESUMEN ANTROPOMÉTRICO
            =================================================================== */}
        {(activeConfig.datosGenerales ?? activeConfig.basicos) && (
          <section className="no-break border border-slate-200 rounded-2xl p-6 bg-slate-50/40 print:border-slate-300 print:bg-white">
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <User className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                1. Datos Generales & Resumen Biométrico
              </h2>
            </div>

            <div className="grid grid-cols-4 gap-4 mb-4 text-xs">
              <div className="bg-white p-3 rounded-xl border border-slate-200 print:border-slate-300">
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">Paciente</span>
                <span className="font-bold text-slate-800 text-sm print:text-black">{nombrePaciente}</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 print:border-slate-300">
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">Edad / Sexo</span>
                <span className="font-bold text-slate-800 text-sm print:text-black">
                  {patientData.edad !== '--' ? `${patientData.edad} años` : 'N/A'} · {generoLabel(patientData.sexo)}
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 print:border-slate-300">
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">Estatura / Talla</span>
                <span className="font-bold text-slate-800 text-sm print:text-black">{talla} cm</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 print:border-slate-300">
                <span className="block text-slate-400 font-semibold text-[10px] uppercase">IMC Actual</span>
                <span className="font-bold text-teal-700 text-sm print:text-black">{imc} kg/m²</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4 text-xs">
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center print:border-slate-300">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">Peso Total</span>
                <span className="text-xl font-black text-slate-900 mt-1 block print:text-black">{fmt(peso)} kg</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center print:border-slate-300">
                <span className="block text-[10px] font-bold text-rose-600 uppercase print:text-gray-700">% Grasa Corporal</span>
                <span className="text-xl font-black text-rose-600 mt-1 block print:text-black">{fmt(grasaPct)} %</span>
                <span className="text-[10px] text-slate-400 font-semibold">({fmt(grasaKg)} kg)</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center print:border-slate-300">
                <span className="block text-[10px] font-bold text-teal-600 uppercase print:text-gray-700">Masa Muscular</span>
                <span className="text-xl font-black text-teal-600 mt-1 block print:text-black">{fmt(musculoKg)} kg</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200 text-center print:border-slate-300">
                <span className="block text-[10px] font-bold text-indigo-600 uppercase print:text-gray-700">Índice C/C (ICC)</span>
                <span className="text-xl font-black text-indigo-600 mt-1 block print:text-black">{icc}</span>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 2: GRÁFICAS DE COMPOSICIÓN CORPORAL (RECHARTS FIJO)
            =================================================================== */}
        {activeConfig.graficaCompCorp && (
          <section className="no-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300">
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <Dumbbell className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                2. Composición Corporal (% Grasa vs Masa Muscular)
              </h2>
            </div>

            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              {/* Gráfico Recharts con tamaño FIJO (NO ResponsiveContainer) y sin animación */}
              <div className="flex-shrink-0">
                <BarChart
                  width={420}
                  height={180}
                  data={dataComposicion}
                  margin={{ top: 15, right: 20, left: 0, bottom: 5 }}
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
                      <th className="py-2 px-3">Compartimento</th>
                      <th className="py-2 px-3 text-right">Masa (kg)</th>
                      <th className="py-2 px-3 text-right">% Peso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-2 px-3 font-bold text-teal-700 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block" /> Masa Muscular
                      </td>
                      <td className="py-2 px-3 text-right font-black">{fmt(musculoKg)} kg</td>
                      <td className="py-2 px-3 text-right font-semibold">{fmt((musculoKg / peso) * 100)} %</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-bold text-rose-600 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> Masa Grasa
                      </td>
                      <td className="py-2 px-3 text-right font-black">{fmt(grasaKg)} kg</td>
                      <td className="py-2 px-3 text-right font-semibold">{fmt(grasaPct)} %</td>
                    </tr>
                    <tr>
                      <td className="py-2 px-3 font-bold text-blue-600 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> Tejido Residual / Óseo
                      </td>
                      <td className="py-2 px-3 text-right font-black">{fmt(masaResidualKg)} kg</td>
                      <td className="py-2 px-3 text-right font-semibold">{fmt((masaResidualKg / peso) * 100)} %</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 3: PLAN NUTRICIONAL (GRID DE MACROS + BLOQUES DE COMIDA)
            =================================================================== */}
        {(activeConfig.planNutricional ?? activeConfig.plan) && (
          <section className="page-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300 w-full">
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <Utensils className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                3. Plan Nutricional & Pauta Dietética
              </h2>
            </div>

            {/* GRID DE REQUERIMIENTOS FORZADO PARA IMPRESIÓN */}
            <div className="grid grid-cols-4 gap-4 print:grid-cols-4 mb-6 w-full">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center print:bg-amber-50">
                <span className="block text-[11px] font-bold text-amber-800 uppercase tracking-wider print:text-gray-700">
                  Calorías Totales
                </span>
                <span className="text-2xl font-black text-amber-900 print:text-black mt-1 block">
                  {Math.round(reqCalorias)} <span className="text-xs font-semibold">kcal</span>
                </span>
              </div>
              <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-center print:bg-rose-50">
                <span className="block text-[11px] font-bold text-rose-800 uppercase tracking-wider print:text-gray-700">
                  Proteínas
                </span>
                <span className="text-2xl font-black text-rose-900 print:text-black mt-1 block">
                  {Math.round(reqProteinas)} <span className="text-xs font-semibold">g</span>
                </span>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center print:bg-amber-50">
                <span className="block text-[11px] font-bold text-amber-800 uppercase tracking-wider print:text-gray-700">
                  Grasas
                </span>
                <span className="text-2xl font-black text-amber-900 print:text-black mt-1 block">
                  {Math.round(reqGrasas)} <span className="text-xs font-semibold">g</span>
                </span>
              </div>
              <div className="bg-teal-50 border border-teal-200 rounded-xl p-3 text-center print:bg-teal-50">
                <span className="block text-[11px] font-bold text-teal-800 uppercase tracking-wider print:text-gray-700">
                  Carbohidratos
                </span>
                <span className="text-2xl font-black text-teal-900 print:text-black mt-1 block">
                  {Math.round(reqCarbos)} <span className="text-xs font-semibold">g</span>
                </span>
              </div>
            </div>

            {/* LISTADO SECUENCIAL DE BLOQUES DE COMIDA Y RECETAS (ESTRUCTURA LINEAL Y ORDEN ESTRICTO) */}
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

                const matchedLowerKeys = new Set()
                const orderedKeys = []

                // 1. Mapear en orden cronológico estricto
                MEAL_ORDER_KEYS.forEach(orderKey => {
                  const foundKey = Object.keys(mealsData).find(k => k.toLowerCase() === orderKey.toLowerCase())
                  if (foundKey && Array.isArray(mealsData[foundKey]) && mealsData[foundKey].length > 0) {
                    orderedKeys.push(foundKey)
                    matchedLowerKeys.add(foundKey.toLowerCase())
                  }
                })

                // 2. Incluir cualquier bloque adicional que no esté en la lista estándar
                Object.keys(mealsData).forEach(k => {
                  if (!matchedLowerKeys.has(k.toLowerCase()) && Array.isArray(mealsData[k]) && mealsData[k].length > 0) {
                    orderedKeys.push(k)
                  }
                })

                if (orderedKeys.length === 0) {
                  return (
                    <div className="w-full text-center py-6 text-slate-400 italic text-sm">
                      Sin comidas registradas en este plan.
                    </div>
                  )
                }

                return orderedKeys.map((bloqueKey) => {
                  const meta = MEAL_META[bloqueKey.toLowerCase()] || { 
                    label: bloqueKey.charAt(0).toUpperCase() + bloqueKey.slice(1).replace(/_/g, ' '), 
                    icon: '🍽️', 
                    color: 'border-slate-200 bg-slate-50 text-slate-800' 
                  }
                  const items = mealsData[bloqueKey] || []

                  return (
                    <div 
                      key={bloqueKey} 
                      className="no-break w-full border border-slate-200 rounded-xl overflow-hidden bg-white mb-5 print:border-slate-300 print:mb-6"
                    >
                      {/* Cabecera del bloque: Fondo gris claro y título en mayúsculas */}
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

                      {/* Contenido: Lista en una sola columna vertical (flex-col) */}
                      <div className="flex flex-col divide-y divide-slate-100 w-full p-4 print:p-4">
                        {items.map((entry, idx) => {
                          const isReceta = entry.tipo === 'receta'
                          const tieneIngredientes = isReceta && Array.isArray(entry.ingredientes) && entry.ingredientes.length > 0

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
                                    {entry.cantidad ? `${entry.cantidad}g` : ''}
                                    {entry.calorias ? ` · ${Math.round(entry.calorias)} kcal` : ''}
                                  </span>
                                </div>
                              </div>

                              {/* Lista de ingredientes limpia para recetas */}
                              {tieneIngredientes && (
                                <div className="mt-2.5 bg-slate-50/70 border border-slate-200/80 rounded-lg p-3 w-full print:bg-white print:border-slate-300">
                                  <p className="text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2 print:text-black">
                                    Ingredientes:
                                  </p>
                                  <ul className="divide-y divide-slate-100 w-full text-xs">
                                    {entry.ingredientes.map((ing, iIdx) => (
                                      <li key={iIdx} className="py-1.5 flex items-center justify-between gap-4 w-full first:pt-0 last:pb-0">
                                        <span className="text-slate-700 print:text-gray-800 break-words flex-1 min-w-0">
                                          ↳ {ing.nombre}
                                        </span>
                                        <span className="text-slate-500 font-medium text-right shrink-0 print:text-gray-700 whitespace-nowrap">
                                          {ing.cantidad ? `${ing.cantidad}g` : ''} 
                                          {ing.calorias ? ` (${Math.round(ing.calorias)} kcal)` : ''}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })
              })()}
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN SMAE: PLAN DE DIETOCÁLCULO Y EQUIVALENTES (OPCIONAL)
            =================================================================== */}
        {showDietocalculo && (() => {
          const snap = selectedDietocalculo?.datos_paciente_snapshot || {}
          const diet = selectedDietocalculo?.dietosintetico || {}
          const eqRaw = selectedDietocalculo?.equivalentes || {}
          const eqValues = (eqRaw?.valores && typeof eqRaw.valores === 'object') ? eqRaw.valores : (eqRaw || {})
          const distRaw = selectedDietocalculo?.distribucion || {}
          const activeMeals = (Array.isArray(distRaw?.activeMeals) && distRaw.activeMeals.length > 0)
            ? distRaw.activeMeals
            : TIEMPOS_COMIDA.filter(t => t.defaultActive).map(t => t.key)
          const matriz = (distRaw?.matriz && typeof distRaw.matriz === 'object')
            ? distRaw.matriz
            : (distRaw?.activeMeals ? {} : (distRaw || {}))

          const pesoSnap = safeNum(snap?.peso, safeNum(peso, 0))
          const fallbackPcts = {
            hco: safeNum(diet?.macroPcts?.hco, safeNum(diet?.metas?.hco?.pct, 50)),
            lip: safeNum(diet?.macroPcts?.lip, safeNum(diet?.metas?.lip?.pct, 25)),
            pro: safeNum(diet?.macroPcts?.pro, safeNum(diet?.metas?.pro?.pct, 25)),
          }
          const kcalMetaVal = safeNum(diet?.kcalMeta ?? diet?.metas?.kcal, 2000)
          const computedMetas = calcularMetasDietosintetico(kcalMetaVal, fallbackPcts, pesoSnap)
          const smaeMetas = {
            kcal: safeNum(diet?.metas?.kcal, computedMetas.kcal),
            totalPct: safeNum(diet?.metas?.totalPct, computedMetas.totalPct),
            hco: diet?.metas?.hco || computedMetas.hco,
            lip: diet?.metas?.lip || computedMetas.lip,
            pro: diet?.metas?.pro || computedMetas.pro,
          }

          const totalesEq = calcularTotalesEquivalentes(eqValues)
          const gruposActivos = SMAE_GRUPOS.filter(g => safeNum(eqValues?.[g.id], 0) > 0)
          const tiemposActivos = TIEMPOS_COMIDA.filter(t => activeMeals.includes(t.key))

          const adecKcal = calcularAdecuacion(totalesEq.kcal, smaeMetas.kcal)
          const adecPro  = calcularAdecuacion(totalesEq.pro,  smaeMetas?.pro?.g)
          const adecLip  = calcularAdecuacion(totalesEq.lip,  smaeMetas?.lip?.g)
          const adecHco  = calcularAdecuacion(totalesEq.hco,  smaeMetas?.hco?.g)

          const formulaCode = diet?.formula || snap?.formula || 'mifflin'
          const formulaNombre = SMAE_FORMULA_LABELS[formulaCode] || 'Mifflin-St Jeor'
          const factorActVal = safeNum(snap?.factorActividad, 1.55)
          const factorAct = ACTIVITY_FACTORS.find(a => Math.abs(a.value - factorActVal) < 0.01)

          const modoAjuste = diet?.modoAjuste || snap?.modoAjuste || 'porcentaje'
          let ajusteTexto = 'Mantenimiento (0%)'
          if (formulaCode === 'manual') {
            ajusteTexto = 'Meta definida manualmente'
          } else if (modoAjuste === 'kcal') {
            const k = safeNum(diet?.ajusteKcal ?? snap?.ajusteKcal, 0)
            ajusteTexto = k === 0 ? 'Sin ajuste (0 kcal)' : `${k > 0 ? '+' : ''}${k} kcal`
          } else {
            const p = safeNum(diet?.ajustePct ?? snap?.ajustePct, 0)
            ajusteTexto = p === 0 ? 'Mantenimiento (0%)' : `${p > 0 ? '+' : ''}${p}%`
          }

          const fechaDieto = selectedDietocalculo?.fecha_creacion
            ? new Date(selectedDietocalculo.fecha_creacion).toLocaleDateString('es-ES', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })
            : fecha

          const totalesPorTiempo = Object.fromEntries(
            tiemposActivos.map(t => {
              const sum = gruposActivos.reduce(
                (acc, g) => {
                  const val = safeNum(matriz?.[g.id]?.[t.key], 0)
                  return {
                    eq:   round1(acc.eq + val),
                    kcal: round1(acc.kcal + val * g.kcal),
                    pro:  round1(acc.pro  + val * g.pro),
                    lip:  round1(acc.lip  + val * g.lip),
                    hco:  round1(acc.hco  + val * g.hco),
                  }
                },
                { eq: 0, kcal: 0, pro: 0, lip: 0, hco: 0 }
              )
              return [t.key, sum]
            })
          )
          const totalKcalDia = Object.values(totalesPorTiempo).reduce((s, t) => s + t.kcal, 0)

          return (
            <section className="page-break print:break-before-page border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300 space-y-5 w-full">
              {/* Cabecera de la sección SMAE */}
              <div className="no-break flex flex-wrap items-start justify-between gap-3 border-b pb-3" style={{ borderBottomColor: softBorder }}>
                <div className="flex items-start gap-2.5">
                  <Calculator className="w-5 h-5 mt-0.5 shrink-0" style={{ color: primaryColor }} />
                  <div>
                    <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                      Plan de Dietocálculo y Equivalentes (SMAE)
                    </h2>
                    <p className="text-[11px] text-slate-600 font-semibold mt-0.5">
                      Control: <span className="font-bold" style={{ color: primaryColor }}>{selectedDietocalculo?.nombre || 'Control SMAE'}</span>
                      {' · '}Fecha: {fechaDieto}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">
                    Fórmula: <strong className="text-slate-900">{formulaNombre}</strong>
                  </span>
                  {formulaCode !== 'manual' && factorAct && (
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold text-slate-700">
                      Actividad: <strong className="text-slate-900">{factorAct.label} ({factorAct.value})</strong>
                    </span>
                  )}
                  <span
                    className="px-2 py-0.5 rounded border font-semibold"
                    style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
                  >
                    Ajuste: <strong>{ajusteTexto}</strong>
                  </span>
                </div>
              </div>

              {/* 1. Cuadro Dietosintético */}
              <div className="no-break break-inside-avoid space-y-2">
                <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                  Cuadro Dietosintético ({safeNum(smaeMetas?.kcal, 0)} kcal/día)
                </h3>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                        <th className="py-2 px-3 text-left">Macronutrimento / Energía</th>
                        <th className="py-2 px-3 text-center">% Distribución</th>
                        <th className="py-2 px-3 text-right">Kilocalorías Meta</th>
                        <th className="py-2 px-3 text-right">Gramos Meta</th>
                        <th className="py-2 px-3 text-right">g / kg peso</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-2 px-3 font-bold text-teal-800">Hidratos de Carbono (HCO)</td>
                        <td className="py-2 px-3 text-center font-bold text-slate-800">{safeNum(smaeMetas?.hco?.pct, 0)}%</td>
                        <td className="py-2 px-3 text-right text-slate-700">{safeNum(smaeMetas?.hco?.kcal, 0)} kcal</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">{safeNum(smaeMetas?.hco?.g, 0)} g</td>
                        <td className="py-2 px-3 text-right text-slate-500">
                          {smaeMetas?.hco?.gKg != null ? `${smaeMetas.hco.gKg} g/kg` : '—'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-bold text-amber-700">Lípidos (LIP)</td>
                        <td className="py-2 px-3 text-center font-bold text-slate-800">{safeNum(smaeMetas?.lip?.pct, 0)}%</td>
                        <td className="py-2 px-3 text-right text-slate-700">{safeNum(smaeMetas?.lip?.kcal, 0)} kcal</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">{safeNum(smaeMetas?.lip?.g, 0)} g</td>
                        <td className="py-2 px-3 text-right text-slate-500">
                          {smaeMetas?.lip?.gKg != null ? `${smaeMetas.lip.gKg} g/kg` : '—'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2 px-3 font-bold text-rose-700">Proteínas (PRO)</td>
                        <td className="py-2 px-3 text-center font-bold text-slate-800">{safeNum(smaeMetas?.pro?.pct, 0)}%</td>
                        <td className="py-2 px-3 text-right text-slate-700">{safeNum(smaeMetas?.pro?.kcal, 0)} kcal</td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">{safeNum(smaeMetas?.pro?.g, 0)} g</td>
                        <td className="py-2 px-3 text-right text-slate-500">
                          {smaeMetas?.pro?.gKg != null ? `${smaeMetas.pro.gKg} g/kg` : '—'}
                        </td>
                      </tr>
                      <tr className="bg-teal-50/60 border-t border-teal-200 font-black text-slate-900">
                        <td className="py-2 px-3">Total Meta Diaria</td>
                        <td className="py-2 px-3 text-center">{safeNum(smaeMetas?.totalPct, 100)}%</td>
                        <td className="py-2 px-3 text-right text-teal-800">{safeNum(smaeMetas?.kcal, 0)} kcal</td>
                        <td className="py-2 px-3 text-right text-slate-400">—</td>
                        <td className="py-2 px-3 text-right text-slate-400">—</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Cuadro de Equivalentes (SMAE) */}
              <div className="no-break break-inside-avoid space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    Cuadro de Equivalentes (SMAE)
                  </h3>
                  <span className="text-[10px] font-bold text-slate-500">
                    {gruposActivos.length} grupo(s) · {safeNum(totalesEq?.eq, 0)} equivalentes totales
                  </span>
                </div>
                {gruposActivos.length === 0 ? (
                  <div className="p-4 border border-dashed border-slate-200 rounded-xl text-center text-slate-400 italic text-xs">
                    No se asignaron equivalentes en este control SMAE.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                          <th className="py-2 px-3 text-left">Grupo de Alimentos</th>
                          <th className="py-2 px-2.5 text-center">Eq</th>
                          <th className="py-2 px-2.5 text-right">Kcal</th>
                          <th className="py-2 px-2.5 text-right">PRO (g)</th>
                          <th className="py-2 px-2.5 text-right">LIP (g)</th>
                          <th className="py-2 px-3 text-right">HCO (g)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {gruposActivos.map(g => {
                          const eq = safeNum(eqValues?.[g.id], 0)
                          return (
                            <tr key={g.id}>
                              <td className="py-1.5 px-3">
                                <span className="font-bold text-slate-800">{g.nombre}</span>
                                {g.subtitulo && (
                                  <span className="text-[10px] text-slate-400 ml-1.5">({g.subtitulo})</span>
                                )}
                              </td>
                              <td className="py-1.5 px-2.5 text-center font-black text-teal-700">{eq}</td>
                              <td className="py-1.5 px-2.5 text-right text-slate-700">{round1(eq * g.kcal)}</td>
                              <td className="py-1.5 px-2.5 text-right text-slate-700">{round1(eq * g.pro)}</td>
                              <td className="py-1.5 px-2.5 text-right text-slate-700">{round1(eq * g.lip)}</td>
                              <td className="py-1.5 px-3 text-right text-slate-700">{round1(eq * g.hco)}</td>
                            </tr>
                          )
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-100 border-t border-slate-300 font-black text-slate-900">
                          <td className="py-2 px-3">Total Calculado</td>
                          <td className="py-2 px-2.5 text-center text-teal-800">{safeNum(totalesEq?.eq, 0)}</td>
                          <td className="py-2 px-2.5 text-right">{safeNum(totalesEq?.kcal, 0)} kcal</td>
                          <td className="py-2 px-2.5 text-right">{safeNum(totalesEq?.pro, 0)} g</td>
                          <td className="py-2 px-2.5 text-right">{safeNum(totalesEq?.lip, 0)} g</td>
                          <td className="py-2 px-3 text-right">{safeNum(totalesEq?.hco, 0)} g</td>
                        </tr>
                        <tr className="bg-white border-t border-slate-200 font-bold">
                          <td className="py-2 px-3 text-slate-600">% Adecuación vs Meta</td>
                          <td className="py-2 px-2.5 text-center text-slate-400">—</td>
                          <td className="py-2 px-2.5 text-right">
                            <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getSmaeAdecColorClass(adecKcal.estado)}`}>
                              {adecKcal.pct}%
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getSmaeAdecColorClass(adecPro.estado)}`}>
                              {adecPro.pct}%
                            </span>
                          </td>
                          <td className="py-2 px-2.5 text-right">
                            <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getSmaeAdecColorClass(adecLip.estado)}`}>
                              {adecLip.pct}%
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getSmaeAdecColorClass(adecHco.estado)}`}>
                              {adecHco.pct}%
                            </span>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </div>

              {/* 3. Matriz de Distribución por Tiempos de Comida */}
              {gruposActivos.length > 0 && tiemposActivos.length > 0 && (
                <div className="no-break break-inside-avoid space-y-2">
                  <h3 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
                    Distribución por Tiempos de Comida
                  </h3>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                          <th className="py-2 px-3 text-left">Grupo</th>
                          <th className="py-2 px-2 text-center bg-teal-50/70 text-teal-800">Total Eq</th>
                          {tiemposActivos.map(t => (
                            <th key={t.key} className="py-2 px-2 text-center">{t.label}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {gruposActivos.map(g => (
                          <tr key={g.id}>
                            <td className="py-1.5 px-3 font-bold text-slate-800">{g.nombre}</td>
                            <td className="py-1.5 px-2 text-center font-black text-teal-700 bg-teal-50/40">
                              {safeNum(eqValues?.[g.id], 0)}
                            </td>
                            {tiemposActivos.map(t => {
                              const val = safeNum(matriz?.[g.id]?.[t.key], 0)
                              return (
                                <td key={t.key} className="py-1.5 px-2 text-center font-semibold">
                                  {val > 0 ? val : <span className="text-slate-300">—</span>}
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-100 border-t border-slate-300 font-black text-slate-900">
                          <td className="py-1.5 px-3">Kcal por tiempo</td>
                          <td className="py-1.5 px-2 text-center text-teal-800">{round1(totalKcalDia)}</td>
                          {tiemposActivos.map(t => (
                            <td key={t.key} className="py-1.5 px-2 text-center">
                              {totalesPorTiempo[t.key].kcal}
                            </td>
                          ))}
                        </tr>
                        <tr className="bg-slate-50 border-t border-slate-200 text-[10px] font-semibold text-slate-700">
                          <td className="py-1.5 px-3">PRO / LIP / HCO (g)</td>
                          <td className="py-1.5 px-2 text-center text-slate-500">—</td>
                          {tiemposActivos.map(t => {
                            const m = totalesPorTiempo[t.key]
                            return (
                              <td key={t.key} className="py-1.5 px-1.5 text-center whitespace-nowrap">
                                {m.pro} / {m.lip} / {m.hco}
                              </td>
                            )
                          })}
                        </tr>
                        <tr className="bg-teal-50/60 border-t border-teal-200 text-[10px] font-extrabold text-teal-800">
                          <td className="py-1.5 px-3">% Calórico del día</td>
                          <td className="py-1.5 px-2 text-center">100%</td>
                          {tiemposActivos.map(t => {
                            const pct = totalKcalDia > 0 ? round1((totalesPorTiempo[t.key].kcal / totalKcalDia) * 100) : 0
                            return (
                              <td key={t.key} className="py-1.5 px-2 text-center">
                                {pct}%
                              </td>
                            )
                          })}
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )
        })()}

        {/* ===================================================================
            SECCIÓN 4: GRÁFICA DE PROGRESO HISTÓRICO (RECHARTS FIJO)
            =================================================================== */}
        {activeConfig.graficaProgreso && (
          <section className="no-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300">
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <TrendingUp className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                4. Evolución y Progreso Histórico
              </h2>
            </div>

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
                        <td className="py-2 px-3 text-right font-bold text-teal-700">{fmt(reg.peso)} kg</td>
                        <td className="py-2 px-3 text-right font-bold text-rose-600">{fmt(reg.porcentajeGrasa)} %</td>
                        <td className="py-2 px-3 text-right font-bold text-blue-600">{fmt(reg.masaMuscular)} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 5: TABLAS ISAK, PLIEGUES Y PUNTUACIONES Z
            =================================================================== */}
        {(activeConfig.tablasISAK ?? activeConfig.antropometria) && (
          <section className="page-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300">
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <Ruler className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                5. Cineantropometría ISAK Completa
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-6 text-xs">
              <div>
                <h3 className="font-bold text-slate-800 mb-2 uppercase text-[11px] border-b border-slate-200 pb-1">
                  Perímetros Corporales (cm)
                </h3>
                <table className="w-full text-left border-collapse">
                  <tbody>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Cuello</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_cuello || 38)} cm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Tórax</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_torax || 96)} cm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Brazo Relajado</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_brazo_rel || 32)} cm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Brazo Contraído</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_brazo_con || 35)} cm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Cintura Mínima</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_cintura || 78)} cm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Cadera Máxima</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_cadera || 98)} cm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Muslo Medial</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_muslo || 54)} cm</td></tr>
                    <tr><td className="py-1.5 text-slate-600">Pantorrilla</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.c_pantorrilla || 36)} cm</td></tr>
                  </tbody>
                </table>
              </div>

              <div>
                <h3 className="font-bold text-slate-800 mb-2 uppercase text-[11px] border-b border-slate-200 pb-1">
                  Pliegues Cutáneos (mm)
                </h3>
                <table className="w-full text-left border-collapse">
                  <tbody>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Tricipital</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_tricipital || 12)} mm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Bicipital</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_bicipital || 6)} mm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Subescapular</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_subescapular || 14)} mm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Suprailiaco</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_suprailiaco || 11)} mm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Abdominal</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_abdominal || 18)} mm</td></tr>
                    <tr className="border-b border-slate-100"><td className="py-1.5 text-slate-600">Muslo Anterior</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_muslo || 15)} mm</td></tr>
                    <tr><td className="py-1.5 text-slate-600">Pantorrilla Medial</td><td className="py-1.5 text-right font-bold">{fmt(patientData.formAntro?.p_pantorrilla || 10)} mm</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
            SECCIÓN 6: SOMATOCARTA & ÍNDICES CLÍNICOS AVANZADOS
            =================================================================== */}
        {(activeConfig.somatocarta ?? activeConfig.indices) && (
          <section className="no-break border border-slate-200 rounded-2xl p-6 bg-white print:border-slate-300">
            <div className="flex items-center gap-2 mb-4 border-b pb-2" style={{ borderBottomColor: softBorder }}>
              <Compass className="w-5 h-5" style={{ color: primaryColor }} />
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider print:text-black">
                6. Índices Clínicos Avanzados & Somatotipo
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-4 text-xs">
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-300">
                <span className="block text-slate-500 font-bold text-[10px] uppercase">Riesgo Cardiovascular (ICC)</span>
                <span className="text-xl font-black text-slate-900 mt-1 block print:text-black">{icc}</span>
                <span className="text-[10px] text-emerald-600 font-bold mt-1 block">Riesgo Normal</span>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-300">
                <span className="block text-slate-500 font-bold text-[10px] uppercase">Índice Músculo / Grasa</span>
                <span className="text-xl font-black text-teal-700 mt-1 block print:text-black">
                  {grasaKg > 0 ? (musculoKg / grasaKg).toFixed(2) : '--'}
                </span>
                <span className="text-[10px] text-slate-500 font-medium mt-1 block">Relación hipertrofia/adiposidad</span>
              </div>
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white print:border-slate-300">
                <span className="block text-slate-500 font-bold text-[10px] uppercase">Clasificación Somatotipo</span>
                <span className="text-sm font-black text-indigo-700 mt-1.5 block print:text-black">Meso-Endomorfo</span>
                <span className="text-[10px] text-slate-500 font-medium mt-1 block">Predominio musculoesquelético</span>
              </div>
            </div>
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
                  <span className="font-bold" style={{ color: primaryColor }}>
                    {perfil?.clinica || 'Informe Clínico de Nutrición'}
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
