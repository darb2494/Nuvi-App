import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useReactToPrint } from 'react-to-print'
import {
  Calculator, Layers, Utensils, FileCheck2, Save, RotateCcw, Download, Flame,
  Check, Plus, Trash2, AlertTriangle, Loader2, History, CopyPlus, AlertCircle
} from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { fetchPerfilProfesionalActual } from '../../lib/pdfBranding'
import {
  EMPTY_EQUIVALENTES,
  EMPTY_LOCKS,
  TIEMPOS_COMIDA,
  calcularRequerimientoEnergetico,
  calcularMetasDietosintetico,
  calcularTotalesEquivalentes,
  calcularAdecuacion,
  calcularEquivalentesAutomatico,
  autoDistribuirComidas,
  normalizarDatosPaciente,
  safeNum,
} from './smaeData'
import TabCalculos from './TabCalculos'
import TabDietocalculo from './TabDietocalculo'
import TabDistribucion from './TabDistribucion'
import TabVistaPrevia from './TabVistaPrevia'
import DietocalculoPrint from './DietocalculoPrint'
import RecomendacionesGeneralesCard from '../RecomendacionesGeneralesCard'

const ACTIVE_STORAGE_KEY = 'nuvi_dietocalculo_beta_active'
const DRAFTS_STORAGE_KEY = 'nuvi_dietocalculo_beta_drafts'

function buildStateFromPatient(pacienteData = null) {
  const norm = normalizarDatosPaciente(pacienteData)
  const calcState = {
    sexo:            norm.sexo,
    edad:            norm.edad,
    peso:            norm.peso,
    talla:           norm.talla,
    factorActividad: norm.factorActividad,
    formula:         'mifflin',
    modoAjuste:      'porcentaje',
    ajustePct:       norm.ajustePct,
    ajusteKcal:      0,
    kcalManual:      2000,
  }
  const { getFinal } = calcularRequerimientoEnergetico(calcState)
  const kcalMeta = getFinal > 0 ? getFinal : 2000

  return {
    calcState: { ...calcState, kcalManual: kcalMeta },
    kcalMeta,
    macroPcts:           { hco: 55, lip: 25, pro: 20 },
    equivalentes:        { ...EMPTY_EQUIVALENTES },
    locks:               { ...EMPTY_LOCKS },
    activeMeals:         TIEMPOS_COMIDA.filter(t => t.defaultActive).map(t => t.key),
    distribucionComidas: {},
  }
}

function loadSandboxState(initialPatient) {
  const def = buildStateFromPatient(initialPatient)
  try {
    const raw = localStorage.getItem(ACTIVE_STORAGE_KEY)
    if (!raw) return def
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return def
    return {
      ...def,
      ...parsed,
      calcState:    { ...def.calcState, ...(parsed.calcState || {}) },
      macroPcts:    { ...def.macroPcts, ...(parsed.macroPcts || {}) },
      equivalentes: { ...EMPTY_EQUIVALENTES, ...(parsed.equivalentes || {}) },
      locks:        { ...EMPTY_LOCKS, ...(parsed.locks || {}) },
      activeMeals:  Array.isArray(parsed.activeMeals) && parsed.activeMeals.length > 0 ? parsed.activeMeals : def.activeMeals,
      distribucionComidas: parsed.distribucionComidas && typeof parsed.distribucionComidas === 'object' ? parsed.distribucionComidas : {},
    }
  } catch {
    return def
  }
}

function loadDrafts() {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// Reconstruye el estado interno a partir de una fila de dietocalculos_smae
function mapRecordToState(record, pacienteData) {
  const def = buildStateFromPatient(pacienteData)
  const snap = record?.datos_paciente_snapshot || {}
  const diet = record?.dietosintetico || {}
  const eqRaw = record?.equivalentes || {}
  const distRaw = record?.distribucion || {}

  const eqValues = eqRaw.valores && typeof eqRaw.valores === 'object' ? eqRaw.valores : eqRaw
  const lockValues = eqRaw.locks && typeof eqRaw.locks === 'object' ? eqRaw.locks : {}

  const activeMeals = Array.isArray(distRaw.activeMeals) && distRaw.activeMeals.length > 0
    ? distRaw.activeMeals
    : def.activeMeals
  const matriz = distRaw.matriz && typeof distRaw.matriz === 'object'
    ? distRaw.matriz
    : (distRaw.activeMeals ? {} : distRaw)

  return {
    calcState: {
      sexo:            snap.sexo || def.calcState.sexo,
      edad:            snap.edad ?? def.calcState.edad,
      peso:            snap.peso ?? def.calcState.peso,
      talla:           snap.talla ?? def.calcState.talla,
      factorActividad: snap.factorActividad ?? def.calcState.factorActividad,
      formula:         diet.formula || snap.formula || 'mifflin',
      modoAjuste:      diet.modoAjuste || snap.modoAjuste || 'porcentaje',
      ajustePct:       diet.ajustePct ?? snap.ajustePct ?? 0,
      ajusteKcal:      diet.ajusteKcal ?? snap.ajusteKcal ?? 0,
      kcalManual:      diet.kcalMeta ?? snap.kcalManual ?? 2000,
    },
    kcalMeta:            safeNum(diet.kcalMeta, def.kcalMeta),
    macroPcts:           { ...def.macroPcts, ...(diet.macroPcts || {}) },
    equivalentes:        { ...EMPTY_EQUIVALENTES, ...eqValues },
    locks:               { ...EMPTY_LOCKS, ...lockValues },
    activeMeals,
    distribucionComidas: matriz && typeof matriz === 'object' ? matriz : {},
  }
}

export default function DietocalculoSMAE({
  pacienteId = null,
  pacienteData = null,
  initialPatient = null,
}) {
  const isExpedienteMode = Boolean(pacienteId)
  const patientSource    = pacienteData || initialPatient
  const patientNorm      = useMemo(() => normalizarDatosPaciente(patientSource), [patientSource])

  const [activeTab, setActiveTab]   = useState('calculos')
  const [state, setState]           = useState(() =>
    isExpedienteMode ? buildStateFromPatient(patientSource) : loadSandboxState(patientSource)
  )
  const [borradores, setBorradores] = useState(() => (isExpedienteMode ? [] : loadDrafts()))
  const [toastMsg, setToastMsg]     = useState(null)

  // Estados exclusivos del modo Expediente (Supabase: dietocalculos_smae)
  const [historialRegistros, setHistorialRegistros] = useState([])
  const [registroActivoId, setRegistroActivoId]     = useState(null)
  const [controlNombre, setControlNombre]           = useState('Plan SMAE Inicial')
  const [fechaControlActivo, setFechaControlActivo] = useState(null)
  const [snapshotPesoOriginal, setSnapshotPesoOriginal] = useState(null)
  const [pesoRecalculadoEnSesion, setPesoRecalculadoEnSesion] = useState(false)
  const [loadingHistorial, setLoadingHistorial]     = useState(false)
  const [saving, setSaving]                         = useState(false)
  const [dbError, setDbError]                       = useState(null)
  const [perfilProfesional, setPerfilProfesional]   = useState(null)

  useEffect(() => {
    fetchPerfilProfesionalActual().then(p => {
      if (p) setPerfilProfesional(p)
    })
  }, [])

  const notify = useCallback((msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 2800)
  }, [])

  // Auto-guardado en localStorage SOLO en modo Sandbox
  useEffect(() => {
    if (isExpedienteMode) return
    try {
      localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(state))
    } catch { /* fallback silencioso */ }
  }, [state, isExpedienteMode])

  useEffect(() => {
    if (isExpedienteMode) return
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(borradores))
    } catch { /* fallback silencioso */ }
  }, [borradores, isExpedienteMode])

  const applyRecord = useCallback((record) => {
    if (!record) return
    setState(mapRecordToState(record, patientSource))
    setRegistroActivoId(record.id)
    setControlNombre(record.nombre || 'Control SMAE')
    setFechaControlActivo(record.fecha_creacion || null)
    const snapPeso = parseFloat(record?.datos_paciente_snapshot?.peso)
    setSnapshotPesoOriginal(Number.isFinite(snapPeso) && snapPeso > 0 ? snapPeso : null)
    setPesoRecalculadoEnSesion(false)
  }, [patientSource])

  // Cargar historial desde Supabase al montar / cambiar pacienteId en modo Expediente
  const fetchHistorial = useCallback(async (selectRecordId = null) => {
    if (!pacienteId) return
    setLoadingHistorial(true)
    setDbError(null)
    try {
      const { data, error } = await supabase
        .from('dietocalculos_smae')
        .select('*')
        .eq('paciente_id', pacienteId)
        .order('fecha_creacion', { ascending: false })

      if (error) throw error
      const rows = data || []
      setHistorialRegistros(rows)

      if (rows.length > 0) {
        const target = (selectRecordId && rows.find(r => r.id === selectRecordId)) || rows[0]
        applyRecord(target)
      } else {
        setState(buildStateFromPatient(patientSource))
        setRegistroActivoId(null)
        setControlNombre('Plan SMAE Inicial')
        setFechaControlActivo(null)
        setSnapshotPesoOriginal(null)
        setPesoRecalculadoEnSesion(false)
      }
    } catch (err) {
      console.error('Error al cargar dietocalculos_smae:', err)
      setDbError(err.message || 'No se pudieron cargar los dietocálculos guardados.')
      setState(buildStateFromPatient(patientSource))
    } finally {
      setLoadingHistorial(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId])

  useEffect(() => {
    if (isExpedienteMode) {
      fetchHistorial()
    }
  }, [isExpedienteMode, fetchHistorial])

  // Sincroniza calcState si patientSource llega o cambia tardíamente mientras se crea un control nuevo
  useEffect(() => {
    if (!isExpedienteMode || loadingHistorial || registroActivoId) return
    setState(prev => {
      const nextCalc = {
        ...prev.calcState,
        sexo:            patientNorm.sexo,
        edad:            patientNorm.edad,
        peso:            patientNorm.peso,
        talla:           patientNorm.talla,
        factorActividad: patientNorm.factorActividad,
        ajustePct:       patientNorm.ajustePct,
      }
      const { getFinal } = calcularRequerimientoEnergetico(nextCalc)
      const nextKcal = nextCalc.formula === 'manual'
        ? prev.kcalMeta
        : (getFinal > 0 ? getFinal : prev.kcalMeta)
      if (
        prev.calcState.sexo === nextCalc.sexo &&
        prev.calcState.edad === nextCalc.edad &&
        prev.calcState.peso === nextCalc.peso &&
        prev.calcState.talla === nextCalc.talla &&
        prev.calcState.factorActividad === nextCalc.factorActividad &&
        prev.calcState.ajustePct === nextCalc.ajustePct &&
        prev.kcalMeta === nextKcal
      ) {
        return prev
      }
      return { ...prev, calcState: nextCalc, kcalMeta: nextKcal }
    })
  }, [isExpedienteMode, loadingHistorial, registroActivoId, patientNorm])

  // Derivados globales
  const pesoRef = safeNum(state.calcState?.peso, 0)

  const metas = useMemo(
    () => calcularMetasDietosintetico(state.kcalMeta, state.macroPcts, pesoRef),
    [state.kcalMeta, state.macroPcts, pesoRef]
  )

  const totalesEq = useMemo(
    () => calcularTotalesEquivalentes(state.equivalentes),
    [state.equivalentes]
  )

  const adecGlobal = calcularAdecuacion(totalesEq.kcal, metas.kcal)

  // Impresión / PDF 100% aislada con react-to-print
  const printRef = useRef(null)
  const parsedPrintDate = fechaControlActivo ? new Date(fechaControlActivo) : new Date()
  const printFechaISO = (!isNaN(parsedPrintDate.getTime()) ? parsedPrintDate : new Date())
    .toISOString()
    .slice(0, 10)
  const printNombreClean = (patientNorm.nombre || controlNombre || 'Sandbox')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Dietocalculo_SMAE_${printNombreClean || 'Plan'}_${printFechaISO}`,
    pageStyle: '@page { size: letter; margin: 12mm; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
  })

  // Detección inteligente de cambio de peso entre el snapshot guardado y el expediente actual
  const pesoActualReal = patientNorm.pesoReal
  const mostrarAvisoCambioPeso =
    isExpedienteMode &&
    Boolean(registroActivoId) &&
    !pesoRecalculadoEnSesion &&
    snapshotPesoOriginal !== null &&
    pesoActualReal !== null &&
    Math.abs(snapshotPesoOriginal - pesoActualReal) > 0.1

  const handleRecalcularConPesoActual = () => {
    if (pesoActualReal === null) return
    const nextCalc = { ...state.calcState, peso: pesoActualReal }
    const { getFinal } = calcularRequerimientoEnergetico(nextCalc)
    const nextKcal = nextCalc.formula === 'manual' ? state.kcalMeta : (getFinal > 0 ? getFinal : state.kcalMeta)
    setState(prev => ({
      ...prev,
      calcState: nextCalc,
      kcalMeta:  nextKcal,
    }))
    setPesoRecalculadoEnSesion(true)
    notify(`Peso actualizado a ${pesoActualReal} kg (${nextKcal} kcal meta)`)
  }

  // Resolver tenant_id de manera segura
  const resolveTenantId = async () => {
    if (patientSource?.tenant_id) return patientSource.tenant_id
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
    const { data: prof, error } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single()
    if (error || !prof?.tenant_id) {
      throw new Error('No se pudo obtener el consultorio (tenant_id) del usuario.')
    }
    return prof.tenant_id
  }

  const buildSupabasePayload = async (customName = null) => {
    const tenantId = await resolveTenantId()
    const nombreLimpio = (customName ?? controlNombre).trim() || 'Control SMAE'
    return {
      paciente_id: pacienteId,
      tenant_id:   tenantId,
      nombre:      nombreLimpio,
      datos_paciente_snapshot: {
        nombre:          patientNorm.nombre || 'Paciente',
        sexo:            state.calcState.sexo,
        edad:            safeNum(state.calcState.edad, 0),
        peso:            safeNum(state.calcState.peso, 0),
        talla:           safeNum(state.calcState.talla, 0),
        factorActividad: safeNum(state.calcState.factorActividad, 1.55),
        modoAjuste:      state.calcState.modoAjuste,
        ajustePct:       safeNum(state.calcState.ajustePct, 0),
        ajusteKcal:      safeNum(state.calcState.ajusteKcal, 0),
        formula:         state.calcState.formula,
        kcalManual:      safeNum(state.calcState.kcalManual, 2000),
      },
      dietosintetico: {
        formula:    state.calcState.formula,
        kcalMeta:   metas.kcal,
        modoAjuste: state.calcState.modoAjuste,
        ajustePct:  safeNum(state.calcState.ajustePct, 0),
        ajusteKcal: safeNum(state.calcState.ajusteKcal, 0),
        macroPcts:  state.macroPcts,
        metas,
      },
      equivalentes: {
        valores: state.equivalentes,
        locks:   state.locks,
      },
      distribucion: {
        activeMeals: state.activeMeals,
        matriz:      state.distribucionComidas,
      },
    }
  }

  const handleGuardarEnExpediente = async () => {
    setSaving(true)
    setDbError(null)
    try {
      const payload = await buildSupabasePayload()
      const { data, error } = await supabase
        .from('dietocalculos_smae')
        .insert({ ...payload, fecha_creacion: new Date().toISOString() })
        .select()
        .single()
      if (error) throw error
      await fetchHistorial(data.id)
      notify('Dietocálculo guardado en el expediente')
    } catch (err) {
      console.error('Error al insertar dietocalculos_smae:', err)
      setDbError(err.message || 'No se pudo guardar el dietocálculo en Supabase.')
    } finally {
      setSaving(false)
    }
  }

  const handleGuardarCambios = async () => {
    if (!registroActivoId) return
    setSaving(true)
    setDbError(null)
    try {
      const payload = await buildSupabasePayload()
      const { data, error } = await supabase
        .from('dietocalculos_smae')
        .update({
          nombre:                  payload.nombre,
          datos_paciente_snapshot: payload.datos_paciente_snapshot,
          dietosintetico:          payload.dietosintetico,
          equivalentes:            payload.equivalentes,
          distribucion:            payload.distribucion,
          updated_at:              new Date().toISOString(),
        })
        .eq('id', registroActivoId)
        .select()
        .single()
      if (error) throw error
      await fetchHistorial(data.id)
      notify('Cambios guardados en el control actual')
    } catch (err) {
      console.error('Error al actualizar dietocalculos_smae:', err)
      setDbError(err.message || 'No se pudieron guardar los cambios en Supabase.')
    } finally {
      setSaving(false)
    }
  }

  const handleGuardarComoNuevoControl = async () => {
    setSaving(true)
    setDbError(null)
    try {
      const existing = historialRegistros.find(r => r.id === registroActivoId)
      const baseName = controlNombre.trim() || 'Control SMAE'
      const nextName = existing && existing.nombre === baseName
        ? `${baseName} (${new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })})`
        : baseName
      const payload = await buildSupabasePayload(nextName)
      const { data, error } = await supabase
        .from('dietocalculos_smae')
        .insert({ ...payload, fecha_creacion: new Date().toISOString() })
        .select()
        .single()
      if (error) throw error
      await fetchHistorial(data.id)
      notify(`Nuevo control "${data.nombre}" guardado`)
    } catch (err) {
      console.error('Error al crear nuevo control SMAE:', err)
      setDbError(err.message || 'No se pudo crear el nuevo control en Supabase.')
    } finally {
      setSaving(false)
    }
  }

  const handleNuevoControl = () => {
    setState(buildStateFromPatient(patientSource))
    setRegistroActivoId(null)
    setControlNombre(`Control ${new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}`)
    setFechaControlActivo(null)
    setSnapshotPesoOriginal(null)
    setPesoRecalculadoEnSesion(false)
    setDbError(null)
    setActiveTab('calculos')
    notify('Preparado nuevo control con los datos actuales del expediente')
  }

  const handleSelectRegistro = (idSeleccionado) => {
    const found = historialRegistros.find(r => r.id === idSeleccionado)
    if (found) {
      applyRecord(found)
      setDbError(null)
      notify(`Cargado: ${found.nombre}`)
    }
  }

  const handleDeleteRegistro = async (regToDelete = null) => {
    const target = regToDelete || historialRegistros.find(r => r.id === registroActivoId)
    if (!target?.id) return
    const ok = window.confirm(`¿Eliminar el control "${target.nombre}"? Esta acción no se puede deshacer.`)
    if (!ok) return
    setSaving(true)
    setDbError(null)
    try {
      const { error } = await supabase
        .from('dietocalculos_smae')
        .delete()
        .eq('id', target.id)
      if (error) throw error
      const remaining = historialRegistros.filter(r => r.id !== target.id)
      const nextId = remaining.length > 0
        ? (target.id === registroActivoId ? remaining[0].id : registroActivoId)
        : null
      await fetchHistorial(nextId)
      notify('Control eliminado del historial')
    } catch (err) {
      console.error('Error al eliminar dietocalculos_smae:', err)
      setDbError(err.message || 'No se pudo eliminar el registro.')
    } finally {
      setSaving(false)
    }
  }

  // Handlers compartidos de cálculo y equivalentes
  const handleEnviarCalorias = (kcal) => {
    setState(prev => ({ ...prev, kcalMeta: Math.max(0, Math.round(kcal)) }))
    setActiveTab('dietocalculo')
    notify(`Meta actualizada a ${Math.round(kcal)} kcal`)
  }

  const handleChangeEquivalente = (grupoId, val) => {
    setState(prev => ({
      ...prev,
      equivalentes: { ...prev.equivalentes, [grupoId]: val },
    }))
  }

  const handleToggleLock = (grupoId) => {
    setState(prev => ({
      ...prev,
      locks: { ...prev.locks, [grupoId]: !prev.locks[grupoId] },
    }))
  }

  const handleCalcularAutomatico = () => {
    const nuevoEq = calcularEquivalentesAutomatico(metas, state.locks, state.equivalentes)
    setState(prev => ({
      ...prev,
      equivalentes: nuevoEq,
      distribucionComidas: autoDistribuirComidas(nuevoEq, prev.activeMeals),
    }))
    notify('Equivalentes calculados automáticamente (95–105%)')
  }

  const handleLimpiarEquivalentes = () => {
    setState(prev => ({
      ...prev,
      equivalentes: { ...EMPTY_EQUIVALENTES },
      distribucionComidas: {},
    }))
    notify('Equivalentes reiniciados a 0')
  }

  const handleToggleMeal = (mealKey) => {
    setState(prev => {
      const exists = prev.activeMeals.includes(mealKey)
      if (exists && prev.activeMeals.length <= 1) return prev
      const nextMeals = exists
        ? prev.activeMeals.filter(k => k !== mealKey)
        : TIEMPOS_COMIDA.map(t => t.key).filter(k => k === mealKey || prev.activeMeals.includes(k))
      return { ...prev, activeMeals: nextMeals }
    })
  }

  const handleChangeCeldaDistribucion = (grupoId, mealKey, val) => {
    setState(prev => ({
      ...prev,
      distribucionComidas: {
        ...prev.distribucionComidas,
        [grupoId]: { ...(prev.distribucionComidas[grupoId] || {}), [mealKey]: val },
      },
    }))
  }

  const handleAutoDistribuir = () => {
    setState(prev => ({
      ...prev,
      distribucionComidas: autoDistribuirComidas(prev.equivalentes, prev.activeMeals),
    }))
    notify('Equivalentes distribuidos por tiempos de comida')
  }

  // Handlers de borradores locales (solo modo Sandbox)
  const handleSaveDraft = (nombreCustom) => {
    const nombre = (nombreCustom || '').trim() || `Prueba ${state.kcalMeta} kcal (${borradores.length + 1})`
    const nuevo = {
      id:       `draft_${Date.now()}`,
      nombre,
      fecha:    new Date().toISOString(),
      kcalMeta: state.kcalMeta,
      snapshot: state,
    }
    setBorradores(prev => [nuevo, ...prev])
    notify(`Borrador "${nombre}" guardado en localStorage`)
  }

  const handleLoadDraft = (borrador) => {
    if (!borrador?.snapshot) return
    const def = buildStateFromPatient(patientSource)
    const snap = borrador.snapshot
    setState({
      ...def,
      ...snap,
      calcState:    { ...def.calcState, ...(snap.calcState || {}) },
      macroPcts:    { ...def.macroPcts, ...(snap.macroPcts || {}) },
      equivalentes: { ...EMPTY_EQUIVALENTES, ...(snap.equivalentes || {}) },
      locks:        { ...EMPTY_LOCKS, ...(snap.locks || {}) },
    })
    notify(`Borrador "${borrador.nombre}" cargado`)
  }

  const handleDeleteDraft = (id) => {
    setBorradores(prev => prev.filter(b => b.id !== id))
  }

  const handleReiniciarTodo = () => {
    if (!window.confirm('¿Reiniciar todos los valores de la prueba actual a los predeterminados?')) return
    setState(buildStateFromPatient(patientSource))
    notify('Sandbox reiniciado')
  }

  const tabs = [
    { id: 'calculos',     label: '1. Cálculos',                  icon: Calculator },
    { id: 'dietocalculo', label: '2. Dietocálculo SMAE',         icon: Layers     },
    { id: 'distribucion', label: '3. Distribución por Comidas',  icon: Utensils   },
    { id: 'vistaprevia',  label: isExpedienteMode ? '4. Vista Previa e Historial' : '4. Vista Previa y Borradores', icon: FileCheck2 },
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12 animate-in fade-in duration-300">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 text-sm font-medium">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ── Cabecera fija / Resumen rápido en vivo ────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sticky top-0 z-20 backdrop-blur-md bg-white/95 print:hidden space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">

          {/* Título + Badge + Chips en vivo */}
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  Dietocálculo SMAE
                </h1>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  {isExpedienteMode ? 'Beta · Expediente' : 'Beta · Sandbox'}
                </span>
                {loadingHistorial && (
                  <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                )}
              </div>
              {!isExpedienteMode && (
                <p className="text-xs text-slate-500 mt-0.5">
                  Entorno de prueba aislado · Guardado automático local
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span className="text-slate-500 font-semibold">Meta:</span>
                <span className="font-black text-slate-900">{metas.kcal} kcal</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800">
                {metas.hco.pct}% HCO · {metas.lip.pct}% LIP · {metas.pro.pct}% PRO
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700">
                Actual: <span className="text-slate-900">{totalesEq.kcal} kcal</span>{' '}
                <span className={
                  adecGlobal.estado === 'verde' ? 'text-emerald-600' :
                  adecGlobal.estado === 'amarillo' ? 'text-amber-600' : 'text-rose-600'
                }>
                  ({adecGlobal.pct}%)
                </span>
              </div>
            </div>
          </div>

          {/* Botones de acción rápida */}
          <div className="flex flex-wrap items-center gap-2">
            {isExpedienteMode ? (
              <>
                <input
                  type="text"
                  value={controlNombre}
                  onChange={e => setControlNombre(e.target.value)}
                  placeholder="Nombre del control (ej. Control Inicial)"
                  className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 w-48"
                />
                {!registroActivoId ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleGuardarEnExpediente}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    {saving ? 'Guardando...' : 'Guardar en Expediente'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleGuardarCambios}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      {saving ? 'Guardando...' : 'Guardar Cambios'}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleGuardarComoNuevoControl}
                      className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                      Guardar como Nuevo Control
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveDraft('')}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Guardar Borrador
                </button>
                <button
                  type="button"
                  onClick={handleReiniciarTodo}
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  Reiniciar
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => handlePrint()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
          </div>
        </div>

        {/* Barra compacta de Historial del Paciente (solo en modo Expediente) */}
        {isExpedienteMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
              <span className="text-xs font-bold text-slate-600 flex items-center gap-1.5 shrink-0">
                <History className="w-3.5 h-3.5 text-teal-600" />
                Historial ({historialRegistros.length}):
              </span>
              {historialRegistros.length > 0 ? (
                <select
                  value={registroActivoId || ''}
                  onChange={e => {
                    if (e.target.value) handleSelectRegistro(e.target.value)
                  }}
                  className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500 max-w-sm truncate cursor-pointer"
                >
                  {!registroActivoId && (
                    <option value="">Nuevo control sin guardar…</option>
                  )}
                  {historialRegistros.map(reg => {
                    const fechaStr = new Date(reg.fecha_creacion).toLocaleDateString('es-ES', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                    const kStr = reg.dietosintetico?.kcalMeta ?? '--'
                    return (
                      <option key={reg.id} value={reg.id}>
                        {fechaStr} — {reg.nombre || 'Control SMAE'} ({kStr} kcal)
                      </option>
                    )
                  })}
                </select>
              ) : (
                <span className="text-xs text-slate-500 italic">
                  Sin controles previos · Cálculo nuevo prellenado con datos del expediente
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleNuevoControl}
                className="flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Nuevo Control
              </button>
              {registroActivoId && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDeleteRegistro()}
                  title="Eliminar control seleccionado"
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-white hover:bg-red-50 text-slate-500 hover:text-red-600 border border-slate-200 hover:border-red-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar
                </button>
              )}
            </div>
          </div>
        )}

        {/* Aviso inteligente de cambio de peso en controles guardados */}
        {mostrarAvisoCambioPeso && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-xs">
            <div className="flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                El peso actual del paciente cambió de <b>{snapshotPesoOriginal} kg</b> (en este cálculo) a{' '}
                <b>{pesoActualReal} kg</b> (en su expediente). ¿Deseas actualizar el cálculo al peso actual?
              </span>
            </div>
            <button
              type="button"
              onClick={handleRecalcularConPesoActual}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs shrink-0 transition-colors cursor-pointer"
            >
              Recalcular con peso actual
            </button>
          </div>
        )}

        {/* Error visible de Supabase si ocurre */}
        {dbError && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span><strong>Error de Supabase:</strong> {dbError}</span>
          </div>
        )}

        {/* Pestañas de flujo (4 pasos) */}
        <div className="pt-1 border-t border-slate-100 flex overflow-x-auto gap-2">
          {tabs.map(t => {
            const Icon = t.icon
            const active = activeTab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── Contenido de la Pestaña Activa ────────────────────────────────── */}
      {activeTab === 'calculos' && (
        <TabCalculos
          calcState={state.calcState}
          onChangeCalc={(nextCalc) => setState(prev => ({ ...prev, calcState: nextCalc }))}
          onEnviarAlDietocalculo={handleEnviarCalorias}
        />
      )}

      {activeTab === 'dietocalculo' && (
        <TabDietocalculo
          kcalMeta={state.kcalMeta}
          onChangeKcalMeta={(val) => setState(prev => ({ ...prev, kcalMeta: val }))}
          macroPcts={state.macroPcts}
          onChangeMacroPcts={(next) => setState(prev => ({ ...prev, macroPcts: next }))}
          metas={metas}
          equivalentes={state.equivalentes}
          onChangeEquivalente={handleChangeEquivalente}
          locks={state.locks}
          onToggleLock={handleToggleLock}
          totalesEq={totalesEq}
          onCalcularAutomatico={handleCalcularAutomatico}
          onLimpiarEquivalentes={handleLimpiarEquivalentes}
        />
      )}

      {activeTab === 'distribucion' && (
        <TabDistribucion
          equivalentes={state.equivalentes}
          activeMeals={state.activeMeals}
          onToggleMeal={handleToggleMeal}
          distribucionComidas={state.distribucionComidas}
          onChangeCelda={handleChangeCeldaDistribucion}
          onAutoDistribuir={handleAutoDistribuir}
        />
      )}

      {activeTab === 'vistaprevia' && (
        <TabVistaPrevia
          metas={metas}
          totalesEq={totalesEq}
          equivalentes={state.equivalentes}
          activeMeals={state.activeMeals}
          distribucionComidas={state.distribucionComidas}
          borradores={borradores}
          onSaveDraft={handleSaveDraft}
          onLoadDraft={handleLoadDraft}
          onDeleteDraft={handleDeleteDraft}
          isExpedienteMode={isExpedienteMode}
          pacienteNombre={patientNorm.nombre}
          controlNombre={controlNombre}
          fechaControlActivo={fechaControlActivo}
          historialRegistros={historialRegistros}
          registroActivoId={registroActivoId}
          onSelectRegistro={handleSelectRegistro}
          onNuevoControl={handleNuevoControl}
          onDeleteRegistro={handleDeleteRegistro}
          onExportPDF={handlePrint}
        />
      )}

      {/* Recomendaciones Generales (sincronizadas con Historial de Evolución y Dossier PDF) */}
      <RecomendacionesGeneralesCard
        pacienteId={pacienteId}
        tenantId={patientSource?.tenant_id}
      />

      {/* Plantilla de impresión 100% aislada (no usa print:block para no filtrarse a otros módulos) */}
      <div className="hidden" aria-hidden="true">
        <DietocalculoPrint
          ref={printRef}
          metas={metas}
          totalesEq={totalesEq}
          calcState={state.calcState}
          equivalentes={state.equivalentes}
          activeMeals={state.activeMeals}
          distribucionComidas={state.distribucionComidas}
          isExpedienteMode={isExpedienteMode}
          pacienteNombre={patientNorm.nombre}
          controlNombre={controlNombre}
          fechaControlActivo={fechaControlActivo}
          perfilProfesional={perfilProfesional}
        />
      </div>
    </div>
  )
}
