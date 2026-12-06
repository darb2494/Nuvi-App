import { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { 
  ArrowLeft, CalendarPlus, User, Phone, Activity, Scale, Calendar, Target, FileEdit, Save, Plus, X, Check, AlertCircle, Loader2
} from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
import DossierIntegralPrint from '../components/DossierIntegralPrint'
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts'
import { supabase } from '../lib/supabaseClient'
import PlanNutricional from './PlanNutricional'
import HistorialPlanes from './HistorialPlanes'
import SeguimientoClinico from './SeguimientoClinico'
import CitasPaciente from './CitasPaciente'
import HistorialEvolucion from '../components/HistorialEvolucion'
import AntropometriaISAK from '../components/AntropometriaISAK'
import ExportDashboardModal from '../components/ExportDashboardModal'
import AnamnesisForm from '../components/AnamnesisForm'
import DietocalculoSMAE from '../components/dietocalculo/DietocalculoSMAE'
import { normalizeGenero, generoLabel, GENERO_DEFAULT } from '../lib/genero'
import { fetchPerfilProfesionalActual } from '../lib/pdfBranding'

const OBJETIVO_LABELS = {
  0.8: 'Pérdida agresiva (-20%)',
  0.9: 'Pérdida ligera (-10%)',
  1.0: 'Mantenimiento (0%)',
  1.1: 'Volumen ligero (+10%)',
  1.2: 'Volumen (+20%)',
}

const mapActividadToFactor = (raw) => {
  const num = parseFloat(raw)
  if (Number.isFinite(num) && num >= 1.1 && num <= 2.5) return num
  const a = String(raw || '').toLowerCase()
  if (a.includes('muy activo') || a.includes('atleta')) return 1.9
  if (a.includes('activo') && !a.includes('ligera') && !a.includes('moderada')) return 1.725
  if (a.includes('moderad')) return 1.55
  if (a.includes('liger')) return 1.375
  return 1.2
}

const parseLocalDate = (raw) => {
  if (!raw) return null
  const str = String(raw).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return new Date(`${str}T12:00:00`)
  }
  return new Date(str)
}

const initialAntropometriaHistory = []

export default function ExpedientePaciente() {
  const { id } = useParams()
  const [paciente, setPaciente] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('resumen')
  const [planCargado, setPlanCargado] = useState(null)
  const [anamnesisId, setAnamnesisId] = useState(null)
  const [ultimoPlan, setUltimoPlan] = useState(null)
  const [historialConsultas, setHistorialConsultas] = useState([])
  const [showExportModal, setShowExportModal] = useState(false)
  const [printConfig, setPrintConfig] = useState(null)
  const [listaDietocalculos, setListaDietocalculos] = useState([])
  const [loadingDietocalculos, setLoadingDietocalculos] = useState(false)
  const [dietocalculoParaDossier, setDietocalculoParaDossier] = useState(null)
  const [perfilProfesional, setPerfilProfesional] = useState(null)
  const [proximaCita, setProximaCita] = useState(null)
  const [motivoConsulta, setMotivoConsulta] = useState('')
  const [notasSesion, setNotasSesion] = useState('')
  const [savingNota, setSavingNota] = useState(false)
  const [notaGuardada, setNotaGuardada] = useState(false)
  const [notaError, setNotaError] = useState(null)

  const dossierRef = useRef(null)

  const fetchPerfilPro = useCallback(async () => {
    const p = await fetchPerfilProfesionalActual()
    if (p) setPerfilProfesional(p)
  }, [])

  const fetchDietocalculosPaciente = useCallback(async () => {
    if (!id) return
    setLoadingDietocalculos(true)
    try {
      const { data, error } = await supabase
        .from('dietocalculos_smae')
        .select('*')
        .eq('paciente_id', id)
        .order('fecha_creacion', { ascending: false })
      if (!error) {
        setListaDietocalculos(data || [])
      }
    } catch (e) {
      console.warn('No se pudieron cargar dietocálculos SMAE:', e)
    } finally {
      setLoadingDietocalculos(false)
    }
  }, [id])

  const handleAbrirExportModal = () => {
    setShowExportModal(true)
    fetchDietocalculosPaciente()
    fetchPerfilPro()
  }

  const handlePrintAction = useReactToPrint({
    contentRef: dossierRef,
    documentTitle: `Dossier_${paciente?.first_name || 'Paciente'}_${paciente?.last_name || ''}`.trim()
  })

  const handleGenerarPDF = (configuracion) => {
    const selectedDieto = configuracion?.dietocalculoSeleccionado
      || listaDietocalculos.find(d => d.id === configuracion?.dietocalculoId)
      || null
    setDietocalculoParaDossier(configuracion?.incluirDietocalculo ? selectedDieto : null)
    setPrintConfig(configuracion) // 1. Actualiza los datos del componente oculto
    setShowExportModal(false)     // 2. Cierra el modal visual
    
    // 3. Pequeño timeout para permitir que React renderice el Dossier oculto con la nueva config antes de abrir la ventana de impresión
    setTimeout(() => {
      handlePrintAction()
    }, 150)
  }

  const handleCargarPlan = (plan) => {
    setPlanCargado(plan)
    setActiveTab('plan')
  }

  // (Los acordeones y el estado del formulario de Anamnesis viven ahora en components/AnamnesisForm.jsx)

  // Estados Antropometría
  const [antropometriaHistory, setAntropometriaHistory] = useState(initialAntropometriaHistory)
  const [isModalOpen, setIsModalOpen] = useState(false)
  
  // Estado Global del Paciente (Para cálculos automáticos)
  const [pacienteData, setPacienteData] = useState({
    edad: '--',
    sexo: GENERO_DEFAULT, // valor canónico de datos_personales.genero (ver lib/genero.js)
    peso: '',
    altura: '',
    actividad: 1.2,
    objetivo: 1.0 // 1.0 = Mantenimiento
  })
  
  // Estado del Formulario de Antropometría
  const [formAntro, setFormAntro] = useState({
    peso: '', talla: '',
    c_cuello: '', c_torax: '', c_brazo_rel: '', c_brazo_con: '', c_cintura: '', c_abdomen: '', c_cadera: '', c_muslo: '', c_pantorrilla: '',
    p_tricipital: '', p_bicipital: '', p_subescapular: '', p_suprailiaco: '', p_abdominal: '', p_muslo: '', p_pantorrilla: ''
  })

  // Cálculos Automáticos
  const imcCalc = formAntro.peso && formAntro.talla 
    ? (parseFloat(formAntro.peso) / Math.pow(parseFloat(formAntro.talla)/100, 2)).toFixed(1) : '--'
  const iccCalc = formAntro.c_cintura && formAntro.c_cadera 
    ? (parseFloat(formAntro.c_cintura) / parseFloat(formAntro.c_cadera)).toFixed(2) : '--'
  
  // Grasa y masa inventada como placeholder visual si hay peso (en la realidad usarías fórmula de Durnin/Womersley o Jackson/Pollock)
  const grasaCalc = formAntro.peso && formAntro.p_tricipital ? '21.5' : '--'
  const muscularCalc = formAntro.peso ? '34.2' : '--'

  const fetchProximaCita = useCallback(async () => {
    if (!id) return
    try {
      const todayLocal = new Date().toLocaleDateString('en-CA')
      const { data: nextCita } = await supabase
        .from('citas')
        .select('id, fecha, hora, tipo_cita, estado')
        .eq('paciente_id', id)
        .eq('estado', 'Agendada')
        .gte('fecha', todayLocal)
        .order('fecha', { ascending: true })
        .order('hora', { ascending: true })
        .limit(1)
        .maybeSingle()
      setProximaCita(nextCita || null)
    } catch (e) {
      console.warn('No se pudo cargar la próxima cita', e)
    }
  }, [id])

  useEffect(() => {
    let cancelled = false

    // Reinicio inmediato para evitar arrastrar datos del paciente anterior al cambiar :id
    setLoading(true)
    setPaciente(null)
    setAnamnesisId(null)
    setUltimoPlan(null)
    setPlanCargado(null)
    setHistorialConsultas([])
    setProximaCita(null)
    setMotivoConsulta('')
    setNotasSesion('')
    setNotaGuardada(false)
    setNotaError(null)
    setPacienteData({
      edad: '--',
      sexo: GENERO_DEFAULT,
      peso: '',
      altura: '',
      actividad: 1.2,
      objetivo: 1.0,
    })

    const fetchPaciente = async () => {
      try {
        // 1. Obtener perfil básico
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('id, first_name, last_name, phone, created_at, tenant_id')
          .eq('id', id)
          .single()

        if (profileError) throw profileError
        if (cancelled) return
        setPaciente(profile)

        // 2. Obtener datos personales y anamnesis (incluyendo datos_extra)
        let dp = null
        let currentAnamnesisId = null
        try {
          const { data: anamnesisData, error: anamnesisError } = await supabase
            .from('anamnesis')
            .select('id, datos_personales(fecha_nacimiento, genero, datos_extra)')
            .eq('paciente_id', id)
            .maybeSingle()

          if (!anamnesisError && anamnesisData && !cancelled) {
            currentAnamnesisId = anamnesisData.id
            setAnamnesisId(anamnesisData.id)
            if (anamnesisData.datos_personales) {
              dp = Array.isArray(anamnesisData.datos_personales)
                ? anamnesisData.datos_personales[0]
                : anamnesisData.datos_personales
            }
          }
        } catch (e) {
          console.warn('No se pudieron obtener datos personales', e)
        }

        // Calcular datos reales
        let calcEdad = '--'
        let calcSexo = GENERO_DEFAULT
        let calcActividad = 1.2
        let calcObjetivo = 1.0

        if (dp) {
          if (dp.fecha_nacimiento) {
            const birthDate = parseLocalDate(dp.fecha_nacimiento)
            if (birthDate && !isNaN(birthDate.getTime())) {
              const today = new Date()
              let age = today.getFullYear() - birthDate.getFullYear()
              const m = today.getMonth() - birthDate.getMonth()
              if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                age--
              }
              calcEdad = (age >= 0 && age < 130) ? age : '--'
            }
          }
          if (dp.genero) {
            calcSexo = normalizeGenero(dp.genero)
          }

          const extra = (dp.datos_extra && typeof dp.datos_extra === 'object') ? dp.datos_extra : {}
          const anam = (extra.anamnesis && typeof extra.anamnesis === 'object') ? extra.anamnesis : {}

          if (anam.nivelActividad) {
            calcActividad = mapActividadToFactor(anam.nivelActividad)
          }
          if (anam.objetivo !== undefined && anam.objetivo !== null) {
            const objNum = parseFloat(anam.objetivo)
            if (Number.isFinite(objNum)) calcObjetivo = objNum
          }

          const patList = Array.isArray(anam.patologias) ? anam.patologias : []
          const motivoTxt = anam.motivoPrincipal || anam.motivo_consulta || (
            anam.objetivo != null
              ? `Objetivo: ${OBJETIVO_LABELS[calcObjetivo] || 'Personalizado'}${patList.length > 0 ? ` · Antecedentes: ${patList.join(', ')}` : ''}`
              : ''
          )
          if (!cancelled) {
            setMotivoConsulta(motivoTxt || '')
            setNotasSesion(typeof extra.notas_sesion === 'string' ? extra.notas_sesion : '')
          }
        }

        if (!cancelled) {
          setPacienteData(prev => ({
            ...prev,
            edad: calcEdad,
            sexo: calcSexo,
            actividad: calcActividad,
            objetivo: calcObjetivo,
          }))
        }

        // 3. Obtener el último plan nutricional
        try {
          const { data: planData } = await supabase
            .from('planes_nutricionales')
            .select('id, fecha_creacion, bloques_activos, requerimientos, menu')
            .eq('paciente_id', id)
            .order('fecha_creacion', { ascending: false })
            .limit(1)
            .maybeSingle()
          if (planData && !cancelled) setUltimoPlan(planData)
        } catch (e) {
          console.warn('No se pudo cargar el último plan', e)
        }

        // 4. Obtener medidas históricas para gráficas y último peso/talla actual
        let ultimaMedida = null
        if (currentAnamnesisId) {
          try {
            const { data: medidasData } = await supabase
              .from('medidas_antropometricas')
              .select('id, fecha_medicion, peso_kg, talla_cm, masa_grasa_pct, masa_muscular_kg, indice_cintura_cadera, datos_isak')
              .eq('anamnesis_id', currentAnamnesisId)
              .order('fecha_medicion', { ascending: true })
              .order('created_at', { ascending: true })
            if (medidasData && medidasData.length > 0 && !cancelled) {
              ultimaMedida = medidasData[medidasData.length - 1]
              setHistorialConsultas(medidasData.map(m => {
                const dateObj = parseLocalDate(m.fecha_medicion)
                const fechaLbl = dateObj && !isNaN(dateObj.getTime())
                  ? dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
                  : String(m.fecha_medicion || '--')
                return {
                  id: m.id,
                  fecha: fechaLbl,
                  fechaRaw: m.fecha_medicion,
                  peso: m.peso_kg != null ? parseFloat(m.peso_kg) : null,
                  talla: m.talla_cm != null ? parseFloat(m.talla_cm) : null,
                  porcentajeGrasa: m.masa_grasa_pct != null ? parseFloat(m.masa_grasa_pct) : null,
                  masaMuscular: m.masa_muscular_kg != null ? parseFloat(m.masa_muscular_kg) : null,
                  icc: m.indice_cintura_cadera != null ? parseFloat(m.indice_cintura_cadera) : null,
                  datosIsak: m.datos_isak || null
                }
              }))
            }
          } catch (e) {
            console.warn('No se pudieron cargar medidas antropométricas', e)
          }
        }

        if (ultimaMedida && !cancelled) {
          setPacienteData(prev => ({
            ...prev,
            peso: ultimaMedida.peso_kg != null ? parseFloat(ultimaMedida.peso_kg) : prev.peso,
            altura: ultimaMedida.talla_cm != null ? parseFloat(ultimaMedida.talla_cm) : prev.altura,
          }))
        }

      } catch (err) {
        console.error('Error al cargar expediente:', err)
        if (!cancelled) setPaciente(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    if (id) {
      fetchPaciente()
      fetchProximaCita()
      fetchDietocalculosPaciente()
      fetchPerfilPro()
    }
    return () => { cancelled = true }
  }, [id, fetchDietocalculosPaciente, fetchPerfilPro, fetchProximaCita])

  useEffect(() => {
    if (id && activeTab === 'resumen') {
      fetchProximaCita()
    }
  }, [id, activeTab, fetchProximaCita])

  const handleGuardarNotaResumen = async () => {
    if (!id) return
    setSavingNota(true)
    setNotaError(null)
    setNotaGuardada(false)
    try {
      const tenantId = paciente?.tenant_id
      if (!tenantId) throw new Error('No se pudo determinar el consultorio del paciente.')

      let anId = anamnesisId
      if (!anId) {
        const { data: existingAnam, error: lookupErr } = await supabase
          .from('anamnesis')
          .select('id')
          .eq('paciente_id', id)
          .maybeSingle()
        if (lookupErr) throw lookupErr

        if (existingAnam?.id) {
          anId = existingAnam.id
        } else {
          const { data: { user } } = await supabase.auth.getUser()
          if (!user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
          const { data: created, error: createErr } = await supabase
            .from('anamnesis')
            .insert({ tenant_id: tenantId, paciente_id: id, nutricionista_id: user.id, status: 'activo' })
            .select('id')
            .single()
          if (createErr) throw createErr
          anId = created.id
        }
        setAnamnesisId(anId)
      }

      const { data: dpExist } = await supabase
        .from('datos_personales')
        .select('genero, datos_extra')
        .eq('anamnesis_id', anId)
        .maybeSingle()

      const baseExtra = (dpExist?.datos_extra && typeof dpExist.datos_extra === 'object')
        ? dpExist.datos_extra
        : {}

      const { error: upsertErr } = await supabase
        .from('datos_personales')
        .upsert(
          {
            anamnesis_id: anId,
            tenant_id: tenantId,
            genero: dpExist?.genero || normalizeGenero(pacienteData.sexo),
            datos_extra: {
              ...baseExtra,
              notas_sesion: notasSesion,
              notas_sesion_updated_at: new Date().toISOString(),
            },
          },
          { onConflict: 'anamnesis_id' }
        )
      if (upsertErr) throw upsertErr

      setNotaGuardada(true)
      setTimeout(() => setNotaGuardada(false), 2800)
    } catch (err) {
      console.error('Error guardando nota de sesión:', err)
      setNotaError(err?.message || 'No se pudo guardar la nota.')
    } finally {
      setSavingNota(false)
    }
  }

  const tabs = [
    { id: 'resumen',    label: 'Resumen'          },
    { id: 'citas',      label: 'Citas'            },
    { id: 'antropometria', label: 'Antropometría'  },
    { id: 'anamnesis',  label: 'Anamnesis'         },
    { id: 'seguimiento', label: 'Seguimiento Clínico' },
    { id: 'plan',       label: 'Plan Nutricional'  },
    { id: 'dietocalculo_smae', label: 'Dietocálculo SMAE', badge: 'Beta' },
    { id: 'evolucion',  label: 'Evolución'         },
    { id: 'historial',  label: 'Historial Planes'  },
  ]

  const handleGuardarMedicion = (e) => {
    e.preventDefault()
    const nuevaFila = {
      id: Date.now(),
      fecha: new Date().toISOString().split('T')[0],
      peso: parseFloat(formAntro.peso) || '--',
      talla: parseFloat(formAntro.talla) || '--',
      cintura: parseFloat(formAntro.c_cintura) || '--',
      cadera: parseFloat(formAntro.c_cadera) || '--',
      grasa: grasaCalc !== '--' ? parseFloat(grasaCalc) : '--',
      muscular: muscularCalc !== '--' ? parseFloat(muscularCalc) : '--',
      imc: imcCalc
    }
    setAntropometriaHistory([nuevaFila, ...antropometriaHistory])
    setPacienteData(prev => ({ ...prev, peso: nuevaFila.peso, altura: nuevaFila.talla }))
    setIsModalOpen(false)
    setFormAntro({
      peso: '', talla: '',
      c_cuello: '', c_torax: '', c_brazo_rel: '', c_brazo_con: '', c_cintura: '', c_abdomen: '', c_cadera: '', c_muslo: '', c_pantorrilla: '',
      p_tricipital: '', p_bicipital: '', p_subescapular: '', p_suprailiaco: '', p_abdominal: '', p_muslo: '', p_pantorrilla: ''
    })
  }

  const handleAntroChange = (e) => {
    setFormAntro({ ...formAntro, [e.target.name]: e.target.value })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
      </div>
    )
  }

  if (!paciente) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold text-slate-900">Paciente no encontrado</h2>
        <Link to="/pacientes" className="text-teal-600 hover:underline mt-2 block">Volver</Link>
      </div>
    )
  }

  const nombrePaciente = paciente 
    ? `${paciente.first_name || ''} ${paciente.last_name || ''}`.trim() 
    : 'Paciente'

  const ultimaMedidaFull = historialConsultas.length > 0 ? historialConsultas[historialConsultas.length - 1] : null
  const pesoPrintReal = pacienteData.peso || formAntro.peso || ultimaMedidaFull?.peso || null
  const tallaPrintReal = pacienteData.altura || formAntro.talla || ultimaMedidaFull?.talla || null
  const imcPrintReal = imcCalc !== '--'
    ? imcCalc
    : (pesoPrintReal && tallaPrintReal && Number(tallaPrintReal) > 0
      ? (Number(pesoPrintReal) / Math.pow(Number(tallaPrintReal) / 100, 2)).toFixed(1)
      : '--')

  const datosTotalesDelPaciente = {
    pacienteId: id,
    nombre: nombrePaciente,
    edad: pacienteData.edad,
    sexo: pacienteData.sexo,
    peso: pesoPrintReal,
    talla: tallaPrintReal,
    imc: imcPrintReal,
    porcentajeGrasa: grasaCalc !== '--' ? grasaCalc : (ultimaMedidaFull?.porcentajeGrasa ?? '--'),
    masaMuscular: muscularCalc !== '--' ? muscularCalc : (ultimaMedidaFull?.masaMuscular ?? '--'),
    icc: iccCalc !== '--' ? iccCalc : (ultimaMedidaFull?.icc ?? '--'),
    fecha: new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' }),
    paciente,
    pacienteData,
    formAntro,
    datosIsak: ultimaMedidaFull?.datosIsak || null,
    plan: ultimoPlan,
    historial: historialConsultas,
  }

  // Derivados reales para la pestaña Resumen
  const pesoSeries = historialConsultas.filter(m => m.peso != null)
  const ultimaMedidaResumen = pesoSeries.length > 0 ? pesoSeries[pesoSeries.length - 1] : null
  const previaMedidaResumen = pesoSeries.length > 1 ? pesoSeries[pesoSeries.length - 2] : null
  const ultimoPesoReal = ultimaMedidaResumen?.peso ?? (Number.isFinite(parseFloat(pacienteData.peso)) ? parseFloat(pacienteData.peso) : null)
  const ultimaTallaReal = ultimaMedidaResumen?.talla ?? (Number.isFinite(parseFloat(pacienteData.altura)) ? parseFloat(pacienteData.altura) : null)
  const variacionPeso = (ultimaMedidaResumen?.peso != null && previaMedidaResumen?.peso != null)
    ? Math.round((ultimaMedidaResumen.peso - previaMedidaResumen.peso) * 10) / 10
    : null
  const imcRealNum = (ultimoPesoReal > 0 && ultimaTallaReal > 0)
    ? Math.round((ultimoPesoReal / Math.pow(ultimaTallaReal / 100, 2)) * 10) / 10
    : null
  const imcCategoria = imcRealNum == null
    ? 'Sin datos'
    : imcRealNum < 18.5
      ? 'Bajo peso'
      : imcRealNum < 25
        ? 'Normal'
        : imcRealNum < 30
          ? 'Sobrepeso'
          : 'Obesidad'
  const proximaCitaFechaObj = proximaCita?.fecha ? parseLocalDate(proximaCita.fecha) : null
  const proximaCitaTexto = proximaCita
    ? `${proximaCitaFechaObj && !isNaN(proximaCitaFechaObj.getTime())
        ? proximaCitaFechaObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
        : proximaCita.fecha}${proximaCita.hora ? `, ${String(proximaCita.hora).slice(0, 5)}` : ''}`
    : null

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-in fade-in duration-500 pb-12">
      
      {/* ── Botón Volver ────────────────────────────────────────────────────── */}
      <div>
        <Link to="/pacientes" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-teal-600 transition-colors font-medium">
          <ArrowLeft className="w-4 h-4" /> Volver a pacientes
        </Link>
      </div>

      {/* ── Cabecera: Profile Card ──────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-teal-50 rounded-full -translate-y-1/2 translate-x-1/3 opacity-50 pointer-events-none" />
        <div className="flex items-center gap-6 relative z-10">
          <div className="w-20 h-20 bg-teal-100 border-4 border-white shadow-sm rounded-full flex items-center justify-center text-teal-700 text-3xl font-bold">
            {(paciente.first_name || '').charAt(0).toUpperCase()}{(paciente.last_name || '').charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{paciente.first_name} {paciente.last_name}</h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-2 text-sm text-slate-500">
              <div className="flex items-center gap-1.5">
                <User className="w-4 h-4 text-slate-400" /> 
                {pacienteData.edad !== '--' ? `${pacienteData.edad} años` : 'Edad N/A'}, {generoLabel(pacienteData.sexo)}
              </div>
              <div className="flex items-center gap-1.5"><Phone className="w-4 h-4 text-slate-400" /> {paciente.phone || 'Sin teléfono'}</div>
              <div className="flex items-center gap-1.5"><Calendar className="w-4 h-4 text-slate-400" /> Registrado el {new Date(paciente.created_at).toLocaleDateString()}</div>
            </div>
          </div>
        </div>
        <div className="relative z-10 w-full sm:w-auto flex flex-wrap items-center gap-3">
          <button 
            onClick={handleAbrirExportModal}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-semibold text-sm shadow-sm shadow-teal-200 transition-all cursor-pointer"
          >
            📄 Exportar Dossier
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('citas')}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-medium text-sm hover:bg-slate-50 shadow-sm transition-all cursor-pointer"
          >
            <CalendarPlus className="w-4 h-4 text-teal-600" /> Agendar Cita
          </button>
        </div>
      </div>

      {/* ── Navegación por Pestañas ─────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <nav className="flex overflow-x-auto hide-scrollbar">
          {tabs.map((tab) => (
            <button
              key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`whitespace-nowrap py-4 px-6 border-b-2 font-medium text-sm transition-colors cursor-pointer ${
                activeTab === tab.id ? 'border-teal-500 text-teal-600' : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="ml-1.5 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-700">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="py-2">
        {/* ================================================================
            PESTAÑA: RESUMEN
            ================================================================ */}
        {activeTab === 'resumen' && (
          <div className="space-y-6 animate-in slide-in-from-bottom-2 fade-in duration-300">
            {/* Métricas Top Reales */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
                    <Scale className="w-5 h-5" />
                  </div>
                  {variacionPeso !== null ? (
                    <span className={`text-sm font-semibold px-2.5 py-1 rounded-full ${
                      variacionPeso <= 0 ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-700'
                    }`}>
                      {variacionPeso > 0 ? `+${variacionPeso}` : variacionPeso} kg
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-slate-400">
                      {ultimaMedidaResumen ? '1.ª medición' : 'Sin mediciones aún'}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-slate-500 text-sm font-medium">
                    Último Peso {ultimaMedidaResumen?.fecha ? `(${ultimaMedidaResumen.fecha})` : ''}
                  </p>
                  <div className="flex items-baseline gap-2">
                    <h3 className="text-2xl font-bold text-slate-900 mt-1">
                      {ultimoPesoReal !== null ? ultimoPesoReal : '--'}
                    </h3>
                    <span className="text-slate-500 font-medium text-sm">kg</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600">
                    <Activity className="w-5 h-5" />
                  </div>
                  <span className="text-sm font-semibold text-slate-500">{imcCategoria}</span>
                </div>
                <div>
                  <p className="text-slate-500 text-sm font-medium">IMC Actual</p>
                  <h3 className="text-2xl font-bold text-slate-900 mt-1">
                    {imcRealNum !== null ? imcRealNum : '--'}
                    {imcRealNum !== null && <span className="text-xs font-medium text-slate-400 ml-1">kg/m²</span>}
                  </h3>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 bg-amber-50 rounded-lg flex items-center justify-center text-amber-600">
                    <Calendar className="w-5 h-5" />
                  </div>
                  {proximaCita?.tipo_cita && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700">
                      {proximaCita.tipo_cita}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-slate-500 text-sm font-medium">Próxima Cita</p>
                  {proximaCitaTexto ? (
                    <h3 className="text-lg font-bold text-slate-900 mt-1">{proximaCitaTexto}</h3>
                  ) : (
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-500">Sin cita programada</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('citas')}
                        className="text-xs font-bold text-teal-600 hover:text-teal-700 hover:underline cursor-pointer"
                      >
                        Agendar →
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Evolución y Notas Reales */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm p-6 flex flex-col">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Evolución de Peso</h2>
                    <p className="text-sm text-slate-500">
                      {pesoSeries.length > 0
                        ? `${pesoSeries.length} registro${pesoSeries.length > 1 ? 's' : ''} en medidas antropométricas`
                        : 'Historial real de mediciones'}
                    </p>
                  </div>
                </div>
                {pesoSeries.length === 0 ? (
                  <div className="flex-1 min-h-[250px] flex flex-col items-center justify-center text-center bg-slate-50/70 border border-dashed border-slate-200 rounded-xl p-6">
                    <Scale className="w-10 h-10 text-slate-300 mb-2" />
                    <p className="text-sm font-semibold text-slate-600">Sin mediciones aún</p>
                    <p className="text-xs text-slate-400 mt-1 mb-3">
                      Registra el peso y la talla del paciente en Antropometría para visualizar su progreso.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('antropometria')}
                      className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      Ir a Antropometría
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 min-h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={pesoSeries} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="fecha" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} dy={10} />
                        <YAxis domain={['dataMin - 2', 'dataMax + 2']} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                          itemStyle={{ color: '#0f172a', fontWeight: 600 }}
                          formatter={(value) => [`${value} kg`, 'Peso']}
                        />
                        <Line type="monotone" dataKey="peso" stroke="#0d9488" strokeWidth={3} dot={{ r: 4, fill: '#0d9488', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6, fill: '#0d9488', stroke: '#fff', strokeWidth: 2 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2 bg-slate-50/50">
                  <Target className="w-5 h-5 text-teal-600" />
                  <h2 className="text-base font-bold text-slate-900">Objetivo y Notas</h2>
                </div>
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="bg-amber-50/50 border border-amber-100 rounded-lg p-3">
                    <p className="text-xs font-semibold text-amber-800 uppercase tracking-wider mb-1">Motivo y Objetivo</p>
                    {motivoConsulta ? (
                      <p className="text-sm text-slate-700">{motivoConsulta}</p>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-slate-500 italic">Sin objetivo guardado en Anamnesis.</p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('anamnesis')}
                          className="text-xs font-bold text-amber-700 hover:underline shrink-0 cursor-pointer"
                        >
                          Completar →
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex-1 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <FileEdit className="w-4 h-4 text-slate-400" />
                        <label className="text-sm font-semibold text-slate-700">Notas de la sesión</label>
                      </div>
                      {notaGuardada && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                          <Check className="w-3.5 h-3.5" /> Guardada
                        </span>
                      )}
                    </div>
                    <textarea
                      value={notasSesion}
                      onChange={(e) => setNotasSesion(e.target.value)}
                      rows={5}
                      className="flex-1 w-full bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 resize-none"
                      placeholder="Escribe apuntes rápidos de esta sesión..."
                    />
                    {notaError && (
                      <p className="text-xs text-red-600 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>{notaError}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleGuardarNotaResumen}
                      disabled={savingNota}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                    >
                      {savingNota ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      {savingNota ? 'Guardando...' : 'Guardar nota'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================
            PESTAÑA: ANAMNESIS (MEJORADA Y AMPLIADA)
            ================================================================ */}
        {/* Se mantiene montado (oculto) para conservar borradores al cambiar de pestaña;
            al montar, AnamnesisForm rehidrata todos los datos guardados desde Supabase. */}
        <div className={activeTab === 'anamnesis' ? '' : 'hidden'}>
          <AnamnesisForm
            key={id}
            pacienteId={id}
            tenantId={paciente?.tenant_id}
            anamnesisId={anamnesisId}
            pacienteData={pacienteData}
            onAnamnesisCreated={(newId) => setAnamnesisId(newId)}
            onGeneroSaved={(g) => setPacienteData(prev => ({ ...prev, sexo: g }))}
            onObjetivoChange={(obj) => setPacienteData(prev => ({ ...prev, objetivo: obj }))}
            onActividadChange={(act) => setPacienteData(prev => ({ ...prev, actividad: mapActividadToFactor(act) }))}
          />
        </div>

        {/* ================================================================
            PESTAÑA: ANTROPOMETRÍA ISAK
            ================================================================ */}
        {activeTab === 'antropometria' && (
          <AntropometriaISAK
            key={id}
            pacienteId={id}
            anamnesisId={anamnesisId}
            pacienteEdad={pacienteData.edad}
            pacienteSexo={pacienteData.sexo}
            tenantId={paciente?.tenant_id}
            onAnamnesisCreated={(newId) => setAnamnesisId(newId)}
            onGuardado={(medidaGuardada) => {
              if (!medidaGuardada) return
              setPacienteData(prev => ({
                ...prev,
                peso: medidaGuardada.peso_kg != null ? parseFloat(medidaGuardada.peso_kg) : prev.peso,
                altura: medidaGuardada.talla_cm != null ? parseFloat(medidaGuardada.talla_cm) : prev.altura,
              }))
              setHistorialConsultas(prev => {
                const dateObj = new Date(medidaGuardada.fecha_medicion)
                dateObj.setMinutes(dateObj.getMinutes() + dateObj.getTimezoneOffset())
                const item = {
                  id: medidaGuardada.id,
                  fecha: dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
                  peso: medidaGuardada.peso_kg != null ? parseFloat(medidaGuardada.peso_kg) : null,
                  talla: medidaGuardada.talla_cm != null ? parseFloat(medidaGuardada.talla_cm) : null,
                  porcentajeGrasa: medidaGuardada.masa_grasa_pct != null ? parseFloat(medidaGuardada.masa_grasa_pct) : null,
                  masaMuscular: medidaGuardada.masa_muscular_kg != null ? parseFloat(medidaGuardada.masa_muscular_kg) : null,
                  icc: medidaGuardada.indice_cintura_cadera != null ? parseFloat(medidaGuardada.indice_cintura_cadera) : null,
                  datosIsak: medidaGuardada.datos_isak || null
                }
                const exists = item.id && prev.some(x => x.id === item.id)
                return exists
                  ? prev.map(x => (x.id === item.id ? item : x))
                  : [...prev, item]
              })
            }}
          />
        )}

        {/* ================================================================
            PESTAÑA: EVOLUCIÓN
            ================================================================ */}
        {activeTab === 'evolucion' && (
          <HistorialEvolucion pacienteId={id} />
        )}


        {/* ================================================================
            PESTAÑA: SEGUIMIENTO CLÍNICO
            ================================================================ */}
        {activeTab === 'seguimiento' && (
          <SeguimientoClinico pacienteId={id} tenantId={paciente?.tenant_id} />
        )}

        {/* ================================================================
            PESTAÑA: CITAS PACIENTE (NUEVA)
            ================================================================ */}
        {activeTab === 'citas' && (
          <CitasPaciente pacienteId={id} tenantId={paciente?.tenant_id} />
        )}

        {/* ================================================================
            PESTAÑA: PLAN NUTRICIONAL
            ================================================================ */}
        {activeTab === 'plan' && (
          <PlanNutricional
            pacienteId={id}
            tenantId={paciente?.tenant_id}
            pacienteData={pacienteData}
            planCargado={planCargado}
            clearPlanCargado={() => setPlanCargado(null)}
          />
        )}

        {/* ================================================================
            PESTAÑA: HISTORIAL DE PLANES NUTRICIONALES
            ================================================================ */}
        {activeTab === 'historial' && (
          <HistorialPlanes 
            pacienteId={id} 
            paciente={paciente}
            pacienteData={pacienteData}
            onCargarPlan={handleCargarPlan}
          />
        )}

        {/* ================================================================
            PESTAÑA: DIETOCÁLCULO SMAE (BETA)
            ================================================================ */}
        {activeTab === 'dietocalculo_smae' && (
          <DietocalculoSMAE
            key={id}
            pacienteId={id}
            pacienteData={{
              ...pacienteData,
              nombre: nombrePaciente,
              tenant_id: paciente?.tenant_id,
            }}
          />
        )}

      </div>

      {/* ================================================================
          MODAL: NUEVA MEDICIÓN ANTROPOMÉTRICA
          ================================================================ */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            
            {/* Header Modal */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-white">
              <div className="flex items-center gap-3">
                <div className="bg-teal-100 p-2 rounded-lg text-teal-600">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Registrar Nueva Medición</h2>
                  <p className="text-sm text-slate-500">Completa los campos necesarios. Los cálculos se harán automáticamente.</p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body Modal (Form) */}
            <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
              <form id="antroForm" onSubmit={handleGuardarMedicion} className="space-y-8">
                
                {/* Sección 1: Datos Generales */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-teal-500"></span> Datos Generales
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Peso (kg) *</label>
                      <input required name="peso" type="number" step="0.1" value={formAntro.peso} onChange={handleAntroChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Talla (cm) *</label>
                      <input required name="talla" type="number" step="0.1" value={formAntro.talla} onChange={handleAntroChange} className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">IMC Calc.</label>
                      <div className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm font-bold text-slate-600">{imcCalc}</div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Fecha</label>
                      <div className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-600">{new Date().toLocaleDateString()}</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Sección 2: Circunferencias */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span> Circunferencias (cm)
                    </h3>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {[
                        {label: 'Cuello', name: 'c_cuello'}, {label: 'Tórax', name: 'c_torax'},
                        {label: 'Brazo Relajado', name: 'c_brazo_rel'}, {label: 'Brazo Contraído', name: 'c_brazo_con'},
                        {label: 'Cintura', name: 'c_cintura'}, {label: 'Abdomen', name: 'c_abdomen'},
                        {label: 'Cadera', name: 'c_cadera'}, {label: 'Muslo', name: 'c_muslo'},
                        {label: 'Pantorrilla', name: 'c_pantorrilla'}
                      ].map(field => (
                        <div key={field.name}>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">{field.label}</label>
                          <input name={field.name} type="number" step="0.1" value={formAntro[field.name]} onChange={handleAntroChange} className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none" />
                        </div>
                      ))}
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Índice C/C Calc.</label>
                        <input name="icc" type="text" readOnly value={iccCalc} className="w-full px-2.5 py-1.5 bg-slate-100 border border-slate-200 rounded-lg text-sm font-bold text-slate-700 outline-none" />
                      </div>
                    </div>
                  </div>

                  {/* Sección 3: Pliegues Cutáneos */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span> Pliegues Cutáneos (mm)
                    </h3>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                      {[
                        {label: 'Tricipital', name: 'p_tricipital'}, {label: 'Bicipital', name: 'p_bicipital'},
                        {label: 'Subescapular', name: 'p_subescapular'}, {label: 'Suprailiaco', name: 'p_suprailiaco'},
                        {label: 'Abdominal', name: 'p_abdominal'}, {label: 'Muslo', name: 'p_muslo'},
                        {label: 'Pantorrilla', name: 'p_pantorrilla'}
                      ].map(field => (
                        <div key={field.name}>
                          <label className="block text-[11px] font-semibold text-slate-500 mb-1">{field.label}</label>
                          <input name={field.name} type="number" step="0.1" value={formAntro[field.name]} onChange={handleAntroChange} className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none" />
                        </div>
                      ))}
                    </div>

                    {/* Previsualización Composición */}
                    <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-xs font-semibold text-slate-500 mb-2">PROYECCIÓN AUTOMÁTICA</p>
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-bold text-slate-700">% Grasa: <span className="text-amber-600">{grasaCalc}</span></span>
                        <span className="text-sm font-bold text-slate-700">Índice C/C: <span className="text-slate-900">{iccCalc}</span></span>
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </div>

            {/* Footer Modal */}
            <div className="px-6 py-4 border-t border-slate-200 bg-white flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer">
                Cancelar
              </button>
              <button type="submit" form="antroForm" className="flex items-center gap-2 bg-teal-600 text-white px-6 py-2.5 rounded-xl font-semibold text-sm hover:bg-teal-700 shadow-sm shadow-teal-200 transition-colors cursor-pointer">
                <Check className="w-4 h-4" />
                Guardar Ficha
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── Modal de Exportación de Dossier PDF ── */}
      {showExportModal && (
        <ExportDashboardModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          onExport={handleGenerarPDF}
          pacienteNombre={
            paciente?.nombre_completo ||
            paciente?.nombre ||
            `${paciente?.first_name || ''} ${paciente?.last_name || ''}`.trim()
          }
          listaDietocalculos={listaDietocalculos}
          loadingDietocalculos={loadingDietocalculos}
          perfilProfesional={perfilProfesional}
        />
      )}

      {/* ── Plantilla Maestra Oculta para Impresión (Off-Screen absoluto para Recharts) ── */}
      {paciente && (
        <div className="absolute -left-[10000px] top-0 w-full pointer-events-none" aria-hidden="true">
          <DossierIntegralPrint
            ref={dossierRef}
            config={printConfig}
            themeConfig={printConfig?.themeConfig}
            perfilProfesional={perfilProfesional}
            dietocalculo={dietocalculoParaDossier}
            datos={datosTotalesDelPaciente}
            data={datosTotalesDelPaciente}
          />
        </div>
      )}

    </div>
  )
}
