import React, { useState, useEffect, useRef, useCallback } from 'react'
import { TrendingDown, TrendingUp, Activity, Scale, Dumbbell, User, Info, Printer, FileText } from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
import DossierIntegralPrint from './DossierIntegralPrint'
import ExportDashboardModal from './ExportDashboardModal'
import RecomendacionesGeneralesCard from './RecomendacionesGeneralesCard'
import {
  ResponsiveContainer,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Line
} from 'recharts'
import { supabase } from '../lib/supabaseClient'
import { fetchPerfilProfesionalActual } from '../lib/pdfBranding'
import { normalizeGenero } from '../lib/genero'

const calcularEdadAnios = (fechaNacimiento) => {
  if (!fechaNacimiento) return null
  const nacimiento = new Date(fechaNacimiento)
  if (Number.isNaN(nacimiento.getTime())) return null
  const hoy = new Date()
  let edad = hoy.getFullYear() - nacimiento.getFullYear()
  const m = hoy.getMonth() - nacimiento.getMonth()
  if (m < 0 || (m === 0 && hoy.getDate() < nacimiento.getDate())) edad -= 1
  return edad >= 0 ? edad : null
}

export default function HistorialEvolucion({ pacienteId, tenantId = null }) {
  const [historialConsultas, setHistorialConsultas] = useState([])
  const [pacienteContext, setPacienteContext] = useState({
    nombre: '',
    edad: null,
    sexo: null,
    plan: null
  })
  const [loading, setLoading] = useState(true)

  // Estado para la pestaña de métrica seleccionada
  const [metricaSeleccionada, setMetricaSeleccionada] = useState('peso')

  // Estado para Dossier Integral PDF
  const [showExportModal, setShowExportModal] = useState(false)
  const [printData, setPrintData] = useState(null)
  const [printConfig, setPrintConfig] = useState({
    basicos: true,
    plan: true,
    antropometria: true,
    indices: false
  })
  const [listaDietocalculos, setListaDietocalculos] = useState([])
  const [loadingDietocalculos, setLoadingDietocalculos] = useState(false)
  const [dietocalculoParaDossier, setDietocalculoParaDossier] = useState(null)
  const [perfilProfesional, setPerfilProfesional] = useState(null)
  
  const printRef = useRef(null)

  const fetchPerfilPro = useCallback(async () => {
    const p = await fetchPerfilProfesionalActual()
    if (p) setPerfilProfesional(p)
  }, [])
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Dossier_Integral_${printData?.fecha || 'Global'}`,
    onAfterPrint: () => setShowExportModal(false)
  })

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

  const handleGenerarPDF = (configuracion) => {
    const selectedDieto = configuracion?.dietocalculoSeleccionado
      || listaDietocalculos.find(d => d.id === configuracion?.dietocalculoId)
      || null
    setDietocalculoParaDossier(configuracion?.incluirDietocalculo ? selectedDieto : null)
    setPrintConfig(configuracion)
    setShowExportModal(false)
    setTimeout(() => {
      handlePrint()
    }, 150)
  }

  const buildDossierPayload = useCallback((registro) => {
    const base = registro || historialConsultas[historialConsultas.length - 1] || {}
    return {
      pacienteId,
      nombre: pacienteContext.nombre || 'Paciente',
      edad: pacienteContext.edad ?? null,
      sexo: pacienteContext.sexo || null,
      peso: base.peso ?? null,
      talla: base.talla ?? null,
      imc: base.imc ?? null,
      porcentajeGrasa: base.porcentajeGrasa ?? null,
      masaMuscular: base.masaMuscular ?? null,
      icc: base.icc ?? null,
      fecha: base.fecha || null,
      datosIsak: base.datosIsak || null,
      plan: pacienteContext.plan || null,
      historial: historialConsultas,
      perfilProfesional
    }
  }, [pacienteId, pacienteContext, historialConsultas, perfilProfesional])

  const openPrintModal = (registro) => {
    setPrintData(buildDossierPayload(registro))
    setShowExportModal(true)
    fetchDietocalculosPaciente()
    fetchPerfilPro()
  }

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const [profileRes, anamnesisRes, planRes] = await Promise.allSettled([
          supabase
            .from('profiles')
            .select('first_name, last_name')
            .eq('id', pacienteId)
            .maybeSingle(),
          supabase
            .from('anamnesis')
            .select('id, datos_personales(fecha_nacimiento, genero)')
            .eq('paciente_id', pacienteId)
            .maybeSingle(),
          supabase
            .from('planes_nutricionales')
            .select('id, fecha_creacion, objetivo, bloques_activos, requerimientos, menu')
            .eq('paciente_id', pacienteId)
            .order('fecha_creacion', { ascending: false })
            .limit(1)
            .maybeSingle()
        ])

        const profileData = profileRes.status === 'fulfilled' ? profileRes.value.data : null
        const anamnesisData = anamnesisRes.status === 'fulfilled' ? anamnesisRes.value.data : null
        const anamnesisError = anamnesisRes.status === 'fulfilled' ? anamnesisRes.value.error : null
        const planData = planRes.status === 'fulfilled' ? planRes.value.data : null

        const dpRaw = anamnesisData?.datos_personales
        const dp = Array.isArray(dpRaw) ? dpRaw[0] : dpRaw
        const nombreCompleto = `${profileData?.first_name || ''} ${profileData?.last_name || ''}`.trim()

        setPacienteContext({
          nombre: nombreCompleto || 'Paciente',
          edad: calcularEdadAnios(dp?.fecha_nacimiento),
          sexo: dp?.genero ? normalizeGenero(dp.genero) : null,
          plan: planData || null
        })

        if (anamnesisError || !anamnesisData?.id) {
          setHistorialConsultas([])
          setLoading(false)
          return
        }

        // Luego, obtener todas las medidas antropométricas
        const { data: medidas, error: medidasError } = await supabase
          .from('medidas_antropometricas')
          .select('fecha_medicion, peso_kg, talla_cm, masa_grasa_pct, masa_muscular_kg, indice_cintura_cadera, datos_isak')
          .eq('anamnesis_id', anamnesisData.id)
          .order('fecha_medicion', { ascending: true }) // Importante para la gráfica (antiguo a reciente)
        
        if (medidasError) throw medidasError

        // Formatear los datos para la gráfica y la tabla
        const formattedData = (medidas || []).map(m => {
          const dateObj = new Date(m.fecha_medicion)
          // Sumar el timezone offset para evitar que salga un día antes
          dateObj.setMinutes(dateObj.getMinutes() + dateObj.getTimezoneOffset())

          const pesoVal = m.peso_kg != null && m.peso_kg !== '' ? Number(m.peso_kg) : null
          const tallaVal = m.talla_cm != null && m.talla_cm !== '' ? Number(m.talla_cm) : null
          const imcVal = pesoVal && tallaVal && tallaVal > 0
            ? Number((pesoVal / Math.pow(tallaVal / 100, 2)).toFixed(1))
            : null

          return {
            fecha: dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
            peso: pesoVal,
            talla: tallaVal,
            imc: imcVal,
            porcentajeGrasa: m.masa_grasa_pct != null && m.masa_grasa_pct !== '' ? Number(m.masa_grasa_pct) : null,
            masaMuscular: m.masa_muscular_kg != null && m.masa_muscular_kg !== '' ? Number(m.masa_muscular_kg) : null,
            icc: m.indice_cintura_cadera != null && m.indice_cintura_cadera !== '' ? Number(m.indice_cintura_cadera) : null,
            datosIsak: m.datos_isak || null
          }
        })

        setHistorialConsultas(formattedData)
      } catch (error) {
        console.error('Error al cargar historial de evolución:', error)
      } finally {
        setLoading(false)
      }
    }

    if (pacienteId) {
      fetchData()
      fetchPerfilPro()
    }
  }, [pacienteId, fetchPerfilPro])

  // Opciones de métricas para la gráfica
  const opcionesMetricas = [
    { id: 'peso', label: 'Peso (kg)', color: '#0f766e' },
    { id: 'porcentajeGrasa', label: 'Grasa Corporal (%)', color: '#ef4444' },
    { id: 'masaMuscular', label: 'Masa Muscular (kg)', color: '#3b82f6' },
    { id: 'icc', label: 'ICC', color: '#f59e0b' }
  ]

  const metricaActual = opcionesMetricas.find(m => m.id === metricaSeleccionada)

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
      </div>
    )
  }

  // Eliminar el early return de estado vacío (lo manejamos dentro del JSX principal)

  const isEmpty = !historialConsultas || historialConsultas.length === 0
  const primeraConsulta = !isEmpty ? historialConsultas[0] : {}
  const ultimaConsulta = !isEmpty ? historialConsultas[historialConsultas.length - 1] : {}

  const calcularDiferencia = (key, invertido = false) => {
    if (isEmpty || ultimaConsulta[key] == null || primeraConsulta[key] == null) {
      return { diff: 0, diffAbs: '0.0', isGood: true, diffText: '0.0', trendIcon: null }
    }
    const diff = ultimaConsulta[key] - primeraConsulta[key]
    const diffAbs = Math.abs(diff).toFixed(1)
    
    // Si invertido es true (ej. masa muscular), subir es bueno
    let isGood = invertido ? diff > 0 : diff < 0
    // Si no hay cambio, lo consideramos neutral
    if (diff === 0) isGood = true 

    const diffText = diff > 0 ? `+${diffAbs}` : `-${diffAbs}`
    const trendIcon = diff > 0 ? <TrendingUp className="w-3 h-3" /> : (diff < 0 ? <TrendingDown className="w-3 h-3" /> : null)

    return { diff, diffAbs, isGood, diffText, trendIcon }
  }

  const kpis = isEmpty ? [] : [
    {
      titulo: 'Peso Actual',
      valor: ultimaConsulta.peso ? `${ultimaConsulta.peso} kg` : '--',
      icono: <Scale className="w-5 h-5 text-teal-600" />,
      analisis: calcularDiferencia('peso', false), // Bajar es bueno
      unidad: 'kg'
    },
    {
      titulo: 'Grasa Corporal',
      valor: ultimaConsulta.porcentajeGrasa ? `${ultimaConsulta.porcentajeGrasa} %` : '--',
      icono: <Activity className="w-5 h-5 text-red-500" />,
      analisis: calcularDiferencia('porcentajeGrasa', false), // Bajar es bueno
      unidad: '%'
    },
    {
      titulo: 'Masa Muscular',
      valor: ultimaConsulta.masaMuscular ? `${ultimaConsulta.masaMuscular} kg` : '--',
      icono: <Dumbbell className="w-5 h-5 text-blue-500" />,
      analisis: calcularDiferencia('masaMuscular', true), // Subir es bueno
      unidad: 'kg'
    },
    {
      titulo: 'Índice Cintura-Cadera',
      valor: ultimaConsulta.icc || '--',
      icono: <User className="w-5 h-5 text-amber-500" />,
      analisis: calcularDiferencia('icc', false), // Bajar es bueno
      unidad: ''
    }
  ]

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* 1. CABECERA FIJA Y VISIBLE SIEMPRE */}
      <div className="flex flex-col sm:flex-row justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <FileText className="w-5 h-5 text-teal-600" /> Historial de Planes
          </h2>
          <p className="text-sm text-slate-500 mt-1">Evolución y documentos clínicos del paciente</p>
        </div>
        
        <button
          onClick={() => openPrintModal(historialConsultas[historialConsultas.length - 1] || null)}
          disabled={isEmpty}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm shadow-sm transition-all whitespace-nowrap
            ${!isEmpty 
              ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-teal-200 cursor-pointer' 
              : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'}`}
        >
          📄 Exportar Dossier
        </button>
      </div>

      {isEmpty ? (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-12 flex flex-col items-center justify-center text-center animate-in fade-in slide-in-from-bottom-2 duration-500">
          <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-4">
            <Activity className="w-10 h-10 text-slate-300" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Aún no hay datos suficientes</h3>
          <p className="text-slate-500 max-w-md">
            Las gráficas de evolución aparecerán después de la primera consulta de control. Registra las medidas iniciales en la pestaña de Antropometría para comenzar el seguimiento.
          </p>
        </div>
      ) : (
        <>
          {/* 2. Panel Superior: Tarjetas de Progreso (KPIs) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, idx) => (
          <div key={idx} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 hover:shadow-md transition-shadow">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 bg-slate-50 rounded-xl">
                {kpi.icono}
              </div>
              <h4 className="text-sm font-semibold text-slate-600">{kpi.titulo}</h4>
            </div>
            
            <div className="flex items-baseline gap-2 mb-2">
              <span className="text-2xl font-black text-slate-900 tracking-tight">{kpi.valor}</span>
            </div>
            
            {historialConsultas.length > 1 && kpi.valor !== '--' ? (
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold ${
                  kpi.analisis.isGood 
                    ? 'bg-emerald-100 text-emerald-700' 
                    : (kpi.analisis.diff === 0 ? 'bg-slate-100 text-slate-600' : 'bg-rose-100 text-rose-700')
                }`}>
                  {kpi.analisis.trendIcon}
                  {kpi.analisis.diff === 0 ? 'Sin cambios' : `${kpi.analisis.diffText} ${kpi.unidad}`}
                </span>
                <span className="text-xs text-slate-400 font-medium">desde el inicio</span>
              </div>
            ) : (
              <span className="text-xs text-slate-400 font-medium">Datos iniciales</span>
            )}
          </div>
        ))}
      </div>

      {/* 3. Gráfica Interactiva Principal (recharts) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="font-bold text-slate-900 text-lg">Evolución de {metricaActual?.label}</h3>
          
          <div className="flex bg-slate-100 p-1 rounded-xl w-full sm:w-auto overflow-x-auto hide-scrollbar">
            {opcionesMetricas.map(metrica => (
              <button
                key={metrica.id}
                onClick={() => setMetricaSeleccionada(metrica.id)}
                className={`flex-1 sm:flex-none whitespace-nowrap px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                  metricaSeleccionada === metrica.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-700 hover:bg-slate-200/50'
                }`}
              >
                {metrica.label.split(' ')[0]} {/* Versión corta para el tab */}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {historialConsultas.length === 1 ? (
            <div className="h-72 bg-slate-50 rounded-xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-center p-6">
              <Info className="w-8 h-8 text-slate-400 mb-3" />
              <h4 className="text-slate-700 font-semibold mb-1">Se necesita otra consulta</h4>
              <p className="text-sm text-slate-500 max-w-sm">Registra al menos una segunda visita para poder trazar la línea de tendencia del progreso.</p>
            </div>
          ) : (
            <div className="h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historialConsultas} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis 
                    dataKey="fecha" 
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12, fontWeight: 500 }}
                    dy={10}
                  />
                  <YAxis 
                    domain={['auto', 'auto']}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 12, fontWeight: 500 }}
                    dx={-10}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      borderRadius: '12px', 
                      border: 'none', 
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
                      fontWeight: 600
                    }}
                    itemStyle={{ color: '#0f172a' }}
                    labelStyle={{ color: '#64748b', marginBottom: '4px', fontSize: '12px' }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey={metricaSeleccionada} 
                    name={metricaActual.label}
                    stroke={metricaActual.color} 
                    strokeWidth={3}
                    dot={{ r: 4, strokeWidth: 2, fill: '#fff' }}
                    activeDot={{ r: 8, stroke: metricaActual.color, strokeWidth: 2, fill: '#fff' }}
                    animationDuration={1500}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 4. Tabla de Registro Histórico (Bottom) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 bg-slate-50/50">
          <h3 className="font-bold text-slate-900">Registro Histórico Detallado</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100 uppercase text-[11px] tracking-wider">
              <tr>
                <th className="px-6 py-4">Fecha</th>
                <th className="px-6 py-4">Peso</th>
                <th className="px-6 py-4">Grasa Corporal</th>
                <th className="px-6 py-4">Masa Muscular</th>
                <th className="px-6 py-4">ICC</th>
                <th className="px-6 py-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {/* Mostramos del más reciente al más antiguo */}
              {[...historialConsultas].reverse().map((registro, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap font-medium text-slate-900">
                    {registro.fecha}
                    {idx === 0 && <span className="ml-2 inline-flex px-2 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-700 uppercase">Actual</span>}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">{registro.peso ? `${registro.peso} kg` : '--'}</td>
                  <td className="px-6 py-4 whitespace-nowrap">{registro.porcentajeGrasa ? `${registro.porcentajeGrasa} %` : '--'}</td>
                  <td className="px-6 py-4 whitespace-nowrap">{registro.masaMuscular ? `${registro.masaMuscular} kg` : '--'}</td>
                  <td className="px-6 py-4 whitespace-nowrap">{registro.icc || '--'}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-right">
                    <button onClick={() => openPrintModal(registro)} className="p-2 bg-white text-slate-500 hover:text-teal-600 border border-slate-200 rounded-lg shadow-sm transition-colors inline-flex items-center gap-2" title="Exportar Dossier a PDF">
                      <Printer className="w-4 h-4" /> <span className="text-[11px] font-bold">Dossier</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}

      {/* 5. Recomendaciones Generales (sincronizadas con Dietocálculo SMAE y Dossier PDF) */}
      <RecomendacionesGeneralesCard pacienteId={pacienteId} tenantId={tenantId} />

      {/* MODAL DE CONFIGURACIÓN DE EXPORTACIÓN DOSSIER */}
      {showExportModal && (
        <ExportDashboardModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleGenerarPDF}
          pacienteId={pacienteId}
          tenantId={tenantId}
          pacienteNombre={pacienteContext.nombre}
          listaDietocalculos={listaDietocalculos}
          loadingDietocalculos={loadingDietocalculos}
          perfilProfesional={perfilProfesional}
        />
      )}

      {/* PLANTILLA MAESTRA OCULTA PARA IMPRESIÓN (Off-Screen absoluto para Recharts) */}
      {printData && (
        <div className="absolute -left-[10000px] top-0 w-full pointer-events-none" aria-hidden="true">
          <DossierIntegralPrint
            ref={printRef}
            data={printData}
            datos={printData}
            config={printConfig}
            themeConfig={printConfig?.themeConfig}
            perfilProfesional={perfilProfesional}
            dietocalculo={dietocalculoParaDossier}
            dossierAnexos={printConfig?.dossierAnexos}
          />
        </div>
      )}

    </div>
  )
}
