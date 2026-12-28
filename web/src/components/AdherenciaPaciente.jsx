import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  CalendarCheck, Flame, Droplets, Smile, Activity, ChevronDown, ChevronUp,
  Smartphone, Moon, Dumbbell, MessageSquareText, Loader2, AlertCircle, Utensils,
  Camera, Scale, X, Send, Check, MessageCircle
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, Cell
} from 'recharts'
import { supabase } from '../lib/supabaseClient'
import { BLOQUES_HOY, getTodayLocalISO, shiftDateISO, round1 } from './portal/portalUtils'

const RANGES = [
  { days: 7, label: 'Últimos 7 días' },
  { days: 14, label: 'Últimos 14 días' },
  { days: 30, label: 'Últimos 30 días' },
]

const ENERGIA_LABELS = {
  1: '😴 1/5',
  2: '😕 2/5',
  3: '😐 3/5',
  4: '🙂 4/5',
  5: '⚡ 5/5',
}

function formatFechaCorta(iso) {
  if (!iso) return ''
  const [y, m, d] = String(iso).split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  if (Number.isNaN(dt.getTime())) return iso
  return dt.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }).replace('.', '')
}

function formatFechaLarga(iso) {
  const today = getTodayLocalISO()
  if (iso === today) return 'Hoy'
  if (iso === shiftDateISO(today, -1)) return 'Ayer'
  const [y, m, d] = String(iso).split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  if (Number.isNaN(dt.getTime())) return iso
  const txt = dt.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

function formatUltimoAcceso(ts) {
  if (!ts) return 'Aún no ha ingresado'
  const dt = new Date(ts)
  if (Number.isNaN(dt.getTime())) return 'Aún no ha ingresado'
  return dt.toLocaleDateString('es-ES', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function sumComidasMacros(comidas) {
  const list = Array.isArray(comidas) ? comidas : []
  return list.reduce(
    (acc, it) => ({
      calorias: round1(acc.calorias + (Number(it?.calorias) || 0)),
      proteina: round1(acc.proteina + (Number(it?.proteina) || 0)),
      grasa: round1(acc.grasa + (Number(it?.grasa) || 0)),
      carbohidratos: round1(acc.carbohidratos + (Number(it?.carbohidratos) || 0)),
      fibra: round1(acc.fibra + (Number(it?.fibra) || 0)),
    }),
    { calorias: 0, proteina: 0, grasa: 0, carbohidratos: 0, fibra: 0 }
  )
}

function getAdherenciaBadge(pct) {
  if (pct == null || !Number.isFinite(pct)) {
    return { label: 'Sin meta', cls: 'bg-slate-100 text-slate-600' }
  }
  if (pct >= 85 && pct <= 110) {
    return { label: 'En rango', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' }
  }
  if ((pct >= 70 && pct < 85) || pct > 110) {
    return { label: pct > 110 ? 'Sobre meta' : 'Moderado', cls: 'bg-amber-50 text-amber-700 border border-amber-200' }
  }
  return { label: 'Bajo', cls: 'bg-rose-50 text-rose-700 border border-rose-200' }
}

function getBarColor(value, meta) {
  if (!meta || meta <= 0) return '#0d9488'
  const pct = (value / meta) * 100
  if (pct >= 85 && pct <= 110) return '#10b981'
  if ((pct >= 70 && pct < 85) || pct > 110) return '#f59e0b'
  return '#f43f5e'
}

function getItemDetalleMedida(item) {
  if (item?.medida_texto && String(item.medida_texto).trim()) {
    return String(item.medida_texto).trim()
  }
  const porciones = Number(item?.porciones)
  const gramos = Number(item?.gramos)
  if (item?.origen === 'intercambio' && Number.isFinite(porciones) && porciones > 0) {
    return `${porciones} porc.${gramos > 0 ? ` (${Math.round(gramos)}g)` : ''}`
  }
  if (Number.isFinite(gramos) && gramos > 0) {
    return `${Math.round(gramos)} g`
  }
  return 'Porción registrada'
}

function MacroMini({ label, value, meta, unit = 'g', barClass }) {
  const pct = meta > 0 ? Math.min(100, Math.round((value / meta) * 100)) : 0
  return (
    <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5">
      <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
        <span>{label}</span>
        <span className="text-slate-700 font-bold">
          {Math.round(value)}{meta > 0 ? `/${meta}` : ''}{unit}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${meta > 0 ? pct : 0}%` }} />
      </div>
    </div>
  )
}

const REACCIONES_FEEDBACK = [
  { emoji: '👏', label: 'Excelente' },
  { emoji: '💪', label: 'Sigue así' },
  { emoji: '👀', label: 'Revisemos esto' },
  { emoji: '💚', label: 'Buen trabajo' },
]

function buildFeedbackWaUrl(phone, nombre, fechaISO) {
  const digits = String(phone || '').replace(/\D/g, '')
  const pac = String(nombre || '').trim().split(/\s+/)[0] || 'hola'
  const fechaTxt = formatFechaCorta(fechaISO)
  const msg = `Hola ${pac}, revisé tu registro del ${fechaTxt} y te dejé un comentario en tu portal de Nuvi 💚`
  const encoded = encodeURIComponent(msg)
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}

export default function AdherenciaPaciente({ pacienteId, pacienteData, pacienteNombre = '', pacienteTelefono = '', tenantId, onOpenPortal }) {
  const [rangeDays, setRangeDays] = useState(7)
  const [chartMetric, setChartMetric] = useState('kcal') // kcal | agua
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [portalAcceso, setPortalAcceso] = useState(null)
  const [registros, setRegistros] = useState([])
  const [pesosCasa, setPesosCasa] = useState([])
  const [zoomFotoUrl, setZoomFotoUrl] = useState(null)
  const [planReciente, setPlanReciente] = useState(null)
  const [expandedFecha, setExpandedFecha] = useState(null)
  const [feedbackDrafts, setFeedbackDrafts] = useState({})
  const [savingFeedbackId, setSavingFeedbackId] = useState(null)
  const [feedbackSavedId, setFeedbackSavedId] = useState(null)

  const fetchData = useCallback(async () => {
    if (!pacienteId) return
    setLoading(true)
    setError(null)
    try {
      const todayISO = getTodayLocalISO()
      const startISO = shiftDateISO(todayISO, -(rangeDays - 1))

      let accesoQuery = supabase
        .from('portal_accesos_paciente')
        .select('id, activo, ultimo_acceso, token')
        .eq('paciente_id', pacienteId)
      if (tenantId) accesoQuery = accesoQuery.eq('tenant_id', tenantId)

      let diarioQuery = supabase
        .from('portal_diario_paciente')
        .select('id, fecha, comidas, agua_ml, checkin, fotos_comidas, feedback_profesional, updated_at')
        .eq('paciente_id', pacienteId)
        .gte('fecha', startISO)
        .lte('fecha', todayISO)
        .order('fecha', { ascending: false })
      if (tenantId) diarioQuery = diarioQuery.eq('tenant_id', tenantId)

      let pesosCasaQuery = supabase
        .from('portal_peso_casa')
        .select('id, fecha, peso_kg, nota, created_at')
        .eq('paciente_id', pacienteId)
        .order('fecha', { ascending: false })
        .limit(10)
      if (tenantId) pesosCasaQuery = pesosCasaQuery.eq('tenant_id', tenantId)

      const planQuery = supabase
        .from('planes_nutricionales')
        .select('id, fecha_creacion, requerimientos')
        .eq('paciente_id', pacienteId)
        .order('fecha_creacion', { ascending: false })
        .limit(1)
        .maybeSingle()

      const [accesoRes, diarioRes, planRes, pesosCasaRes] = await Promise.all([
        accesoQuery.maybeSingle(),
        diarioQuery,
        planQuery,
        pesosCasaQuery,
      ])

      if (accesoRes.error) throw accesoRes.error
      if (diarioRes.error) throw diarioRes.error
      if (planRes.error) console.warn('No se pudo cargar plan para metas de adherencia:', planRes.error)
      if (pesosCasaRes.error) console.warn('No se pudieron cargar pesos en casa:', pesosCasaRes.error)

      const rows = Array.isArray(diarioRes.data) ? diarioRes.data : []
      setPortalAcceso(accesoRes.data || null)
      setRegistros(rows)
      setPesosCasa(Array.isArray(pesosCasaRes.data) ? pesosCasaRes.data : [])
      setPlanReciente(planRes.data || null)
      setExpandedFecha(rows.length > 0 ? rows[0].fecha : null)
    } catch (err) {
      console.error('Error cargando adherencia del paciente:', err)
      setError(err?.message || 'No se pudieron cargar los datos de adherencia.')
    } finally {
      setLoading(false)
    }
  }, [pacienteId, tenantId, rangeDays])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const metas = useMemo(() => {
    const req = planReciente?.requerimientos || {}
    const macrosG = req.macros_g || {}
    const pesoNum = parseFloat(pacienteData?.peso)
    const fallbackAgua = Number.isFinite(pesoNum) && pesoNum > 0 ? Math.round(pesoNum * 35) : 2000
    return {
      kcal: Math.round(Number(req.calorias) || 0),
      proteina: Math.round(Number(macrosG.proteinas) || 0),
      grasa: Math.round(Number(macrosG.grasas) || 0),
      carbohidratos: Math.round(Number(macrosG.carbohidratos) || 0),
      fibra: Math.round(Number(macrosG.fibra) || 0),
      aguaMl: Number(req.agua_ml) > 0 ? Math.round(Number(req.agua_ml)) : fallbackAgua,
    }
  }, [planReciente, pacienteData?.peso])

  const processed = useMemo(() => {
    return registros.map((r) => {
      const comidas = Array.isArray(r.comidas) ? r.comidas : []
      const macros = sumComidasMacros(comidas)
      const aguaMl = Math.max(0, Number(r.agua_ml) || 0)
      const aguaL = Math.round((aguaMl / 1000) * 100) / 100
      const checkin = (r.checkin && typeof r.checkin === 'object') ? r.checkin : {}
      const pctKcal = metas.kcal > 0 ? Math.round((macros.calorias / metas.kcal) * 100) : null
      return {
        ...r,
        comidas,
        macros,
        aguaMl,
        aguaL,
        checkin,
        pctKcal,
      }
    })
  }, [registros, metas.kcal])

  const stats = useMemo(() => {
    const diasConDatos = processed.length
    const constanciaPct = Math.round((diasConDatos / rangeDays) * 100)

    const diasConComida = processed.filter((d) => d.macros.calorias > 0)
    const kcalProm = diasConComida.length > 0
      ? Math.round(diasConComida.reduce((acc, d) => acc + d.macros.calorias, 0) / diasConComida.length)
      : 0
    const cumplimientoPct = metas.kcal > 0 && diasConComida.length > 0
      ? Math.round((kcalProm / metas.kcal) * 100)
      : null

    const aguaPromMl = diasConDatos > 0
      ? Math.round(processed.reduce((acc, d) => acc + d.aguaMl, 0) / diasConDatos)
      : 0

    const energias = processed
      .map((d) => Number(d.checkin?.energia))
      .filter((v) => Number.isFinite(v) && v >= 1 && v <= 5)
    const energiaProm = energias.length > 0
      ? round1(energias.reduce((acc, v) => acc + v, 0) / energias.length)
      : null
    const diasEjercicio = processed.filter((d) => d.checkin?.ejercicio === true).length

    return {
      diasConDatos,
      constanciaPct,
      kcalProm,
      cumplimientoPct,
      aguaPromMl,
      energiaProm,
      diasEjercicio,
    }
  }, [processed, rangeDays, metas.kcal])

  const chartData = useMemo(() => {
    const byFecha = new Map(processed.map((d) => [d.fecha, d]))
    const todayISO = getTodayLocalISO()
    const series = []
    for (let i = rangeDays - 1; i >= 0; i--) {
      const iso = shiftDateISO(todayISO, -i)
      const entry = byFecha.get(iso)
      series.push({
        fecha: iso,
        label: formatFechaCorta(iso),
        kcal: entry ? Math.round(entry.macros.calorias) : 0,
        aguaL: entry ? round1(entry.aguaMl / 1000) : 0,
        sinRegistro: !entry,
      })
    }
    return series
  }, [processed, rangeDays])

  const getDraft = (dia) => {
    if (feedbackDrafts[dia.id]) return feedbackDrafts[dia.id]
    const existing = dia.feedback_profesional || {}
    return {
      reaccion: existing.reaccion || null,
      mensaje: existing.mensaje || '',
    }
  }

  const updateDraft = (diaId, diaExisting, patch) => {
    setFeedbackDrafts((prev) => ({
      ...prev,
      [diaId]: {
        reaccion: prev[diaId]?.reaccion ?? diaExisting?.reaccion ?? null,
        mensaje: prev[diaId]?.mensaje ?? diaExisting?.mensaje ?? '',
        ...patch,
      },
    }))
  }

  const handleGuardarFeedback = async (dia) => {
    const draft = getDraft(dia)
    if (!draft.reaccion && !String(draft.mensaje || '').trim()) return
    setSavingFeedbackId(dia.id)
    setFeedbackSavedId(null)
    try {
      const payload = {
        reaccion: draft.reaccion || null,
        mensaje: String(draft.mensaje || '').trim(),
        updated_at: new Date().toISOString(),
        visto_paciente: false,
      }
      const { data: updatedRow, error: updErr } = await supabase
        .from('portal_diario_paciente')
        .update({ feedback_profesional: payload })
        .eq('id', dia.id)
        .eq('tenant_id', tenantId)
        .select('id, feedback_profesional')
        .maybeSingle()
      if (updErr) throw updErr
      if (!updatedRow) {
        throw new Error('No se pudo actualizar el registro (verifica permisos RLS de UPDATE en portal_diario_paciente).')
      }

      setRegistros((prev) =>
        prev.map((r) => (r.id === dia.id ? { ...r, feedback_profesional: updatedRow.feedback_profesional || payload } : r))
      )
      setFeedbackSavedId(dia.id)
      setTimeout(() => setFeedbackSavedId((curr) => (curr === dia.id ? null : curr)), 2500)
    } catch (err) {
      console.error('Error guardando feedback:', err)
      window.alert(`No se pudo guardar el feedback: ${err?.message || 'Error desconocido'}`)
    } finally {
      setSavingFeedbackId(null)
    }
  }

  const badgeCumpl = getAdherenciaBadge(stats.cumplimientoPct)

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
        <p className="text-sm text-slate-500 font-medium">Cargando seguimiento del paciente...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-rose-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
        >
          Reintentar
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2 fade-in duration-300">
      {/* Cabecera y selector de rango */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900">Adherencia y Diario del Paciente</h2>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
              portalAcceso?.activo
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}>
              {portalAcceso?.activo ? 'Portal activo' : 'Portal sin activar'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {portalAcceso?.activo
              ? `Último acceso al portal: ${formatUltimoAcceso(portalAcceso.ultimo_acceso)}`
              : 'Activa el enlace del Portal del Paciente para recibir sus registros diarios aquí.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setRangeDays(r.days)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  rangeDays === r.days
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r.days} días
              </button>
            ))}
          </div>
          {onOpenPortal && (
            <button
              type="button"
              onClick={onOpenPortal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Compartir Portal
            </button>
          )}
        </div>
      </div>

      {/* Estado vacío inteligente */}
      {processed.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center flex flex-col items-center">
          <div className="w-16 h-16 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-600 mb-4">
            <Smartphone className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {portalAcceso?.activo
              ? 'Aún no hay registros en este período'
              : 'Este paciente todavía no tiene el Portal activo'}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mt-1.5 leading-relaxed">
            {portalAcceso?.activo
              ? `No se encontraron comidas, agua ni check-ins en los últimos ${rangeDays} días. Prueba ampliando el rango o envíale un recordatorio por su enlace.`
              : 'Activa su enlace personal del Portal del Paciente para que pueda registrar sus comidas, agua y bienestar desde su celular.'}
          </p>
          {onOpenPortal && (
            <button
              type="button"
              onClick={onOpenPortal}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              {portalAcceso?.activo ? 'Ver / Compartir enlace' : 'Activar Portal del Paciente'}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700">
                  {stats.constanciaPct}%
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500">Días Registrados</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.diasConDatos} <span className="text-sm font-medium text-slate-400">de {rangeDays} días</span>
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Flame className="w-5 h-5" />
                </div>
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${badgeCumpl.cls}`}>
                  {badgeCumpl.label}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500">Cumplimiento Calórico Prom.</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.cumplimientoPct != null ? `${stats.cumplimientoPct}%` : '--'}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {stats.kcalProm.toLocaleString('es-ES')}
                {metas.kcal > 0 ? ` / ${metas.kcal.toLocaleString('es-ES')}` : ''} kcal prom.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Droplets className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-50 text-sky-700">
                  {metas.aguaMl > 0 ? `${Math.round((stats.aguaPromMl / metas.aguaMl) * 100)}%` : '--'}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500">Hidratación Promedio</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {round1(stats.aguaPromMl / 1000)} L{' '}
                <span className="text-sm font-medium text-slate-400">/ {round1(metas.aguaMl / 1000)} L</span>
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Smile className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                  {stats.diasEjercicio} {stats.diasEjercicio === 1 ? 'día activo' : 'días activos'}
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500">Bienestar Promedio</p>
              <p className="text-2xl font-bold text-slate-900 mt-0.5">
                {stats.energiaProm != null ? `${stats.energiaProm}` : '--'}{' '}
                <span className="text-sm font-medium text-slate-400">/ 5 energía</span>
              </p>
            </div>
          </div>

          {/* Gráfica diaria */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Cumplimiento Diario — {chartMetric === 'kcal' ? 'Calorías (kcal)' : 'Hidratación (L)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Línea punteada indica la meta diaria del plan nutricional actual.
                </p>
              </div>
              <div className="inline-flex bg-slate-100 p-1 rounded-xl self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setChartMetric('kcal')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    chartMetric === 'kcal' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Calorías (kcal)
                </button>
                <button
                  type="button"
                  onClick={() => setChartMetric('agua')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    chartMetric === 'agua' ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Hidratación (L)
                </button>
              </div>
            </div>

            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 12px rgb(0 0 0 / 0.08)' }}
                    formatter={(val) =>
                      chartMetric === 'kcal'
                        ? [`${Number(val).toLocaleString('es-ES')} kcal`, 'Consumido']
                        : [`${val} L`, 'Agua']
                    }
                  />
                  {chartMetric === 'kcal' && metas.kcal > 0 && (
                    <ReferenceLine
                      y={metas.kcal}
                      stroke="#0f766e"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      label={{ value: `Meta ${metas.kcal}`, position: 'insideTopRight', fill: '#0f766e', fontSize: 11, fontWeight: 700 }}
                    />
                  )}
                  {chartMetric === 'agua' && metas.aguaMl > 0 && (
                    <ReferenceLine
                      y={round1(metas.aguaMl / 1000)}
                      stroke="#0284c7"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      label={{ value: `Meta ${round1(metas.aguaMl / 1000)} L`, position: 'insideTopRight', fill: '#0284c7', fontSize: 11, fontWeight: 700 }}
                    />
                  )}
                  <Bar
                    dataKey={chartMetric === 'kcal' ? 'kcal' : 'aguaL'}
                    radius={[6, 6, 0, 0]}
                    maxBarSize={42}
                  >
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.fecha}
                        fill={
                          entry.sinRegistro
                            ? '#e2e8f0'
                            : chartMetric === 'kcal'
                              ? getBarColor(entry.kcal, metas.kcal)
                              : '#0ea5e9'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Visor del Diario Día por Día */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Utensils className="w-4 h-4 text-teal-600" />
              Diario Día por Día ({processed.length})
            </h3>

            {processed.map((dia) => {
              const isOpen = expandedFecha === dia.fecha
              const diaBadge = getAdherenciaBadge(dia.pctKcal)
              const vasos = round1(dia.aguaMl / 250)
              const hasCheckin = Boolean(
                dia.checkin?.energia ||
                dia.checkin?.saciedad ||
                dia.checkin?.digestion ||
                dia.checkin?.sueno_horas ||
                dia.checkin?.ejercicio ||
                (dia.checkin?.nota && String(dia.checkin.nota).trim())
              )

              return (
                <div
                  key={dia.fecha}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedFecha(isOpen ? null : dia.fecha)}
                    className="w-full px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex flex-col items-center justify-center shrink-0">
                        <span>{formatFechaCorta(dia.fecha).split(' ')[0]}</span>
                        <span className="text-[10px] uppercase text-slate-500">
                          {formatFechaCorta(dia.fecha).split(' ')[1] || ''}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{formatFechaLarga(dia.fecha)}</p>
                        <p className="text-xs text-slate-500">
                          {dia.comidas.length} {dia.comidas.length === 1 ? 'ítem' : 'ítems'} · {round1(dia.aguaMl / 1000)} L agua
                          {dia.checkin?.energia ? ` · Energía ${dia.checkin.energia}/5` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 self-end sm:self-auto">
                      <span className="text-sm font-bold text-slate-900">
                        {Math.round(dia.macros.calorias).toLocaleString('es-ES')} kcal
                      </span>
                      {dia.pctKcal != null && (
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${diaBadge.cls}`}>
                          {dia.pctKcal}%
                        </span>
                      )}
                      {isOpen
                        ? <ChevronUp className="w-4 h-4 text-slate-400" />
                        : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-slate-100 p-5 space-y-5">
                      {/* Resumen macros del día vs meta */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        <MacroMini label="Calorías" value={dia.macros.calorias} meta={metas.kcal} unit=" kcal" barClass="bg-teal-600" />
                        <MacroMini label="Proteínas" value={dia.macros.proteina} meta={metas.proteina} barClass="bg-emerald-500" />
                        <MacroMini label="Grasas" value={dia.macros.grasa} meta={metas.grasa} barClass="bg-amber-500" />
                        <MacroMini label="Carbohidratos" value={dia.macros.carbohidratos} meta={metas.carbohidratos} barClass="bg-sky-500" />
                        <MacroMini label="Fibra" value={dia.macros.fibra} meta={metas.fibra} barClass="bg-violet-500" />
                        <div className="bg-sky-50 border border-sky-100 rounded-xl p-2.5">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-sky-700">
                            <span>Agua</span>
                            <span className="font-bold">{dia.aguaMl} ml</span>
                          </div>
                          <p className="text-[11px] text-sky-600 mt-1">
                            ~{vasos} vasos {metas.aguaMl > 0 ? `/ ${round1(metas.aguaMl / 1000)} L` : ''}
                          </p>
                        </div>
                      </div>

                      {/* Comidas por bloque */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {BLOQUES_HOY.map((bloque) => {
                          const items = dia.comidas.filter((it) => it?.bloque === bloque.key)
                          if (items.length === 0) return null
                          const bloqueKcal = Math.round(items.reduce((a, it) => a + (Number(it?.calorias) || 0), 0))
                          return (
                            <div key={bloque.key} className="rounded-xl border border-slate-200 bg-slate-50/40 p-3.5">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                                  {bloque.label}
                                </span>
                                <span className="text-xs font-bold text-teal-700">{bloqueKcal} kcal</span>
                              </div>
                              <ul className="divide-y divide-slate-200/70">
                                {items.map((it, idx) => (
                                  <li key={it?.id || idx} className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-slate-800 truncate">{it?.nombre || 'Alimento'}</p>
                                      <p className="text-[11px] text-slate-500">{getItemDetalleMedida(it)}</p>
                                    </div>
                                    <div className="text-right shrink-0">
                                      <p className="text-xs font-bold text-slate-700">{Math.round(Number(it?.calorias) || 0)} kcal</p>
                                      <p className="text-[10px] text-slate-400">
                                        P {round1(it?.proteina)} · G {round1(it?.grasa)} · C {round1(it?.carbohidratos)}
                                      </p>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )
                        })}
                      </div>

                      {dia.comidas.length === 0 && (
                        <p className="text-xs text-slate-400 italic">No registró alimentos en este día.</p>
                      )}

                      {/* Fotos de platos del día */}
                      {Array.isArray(dia.fotos_comidas) && dia.fotos_comidas.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600 uppercase tracking-wider">
                            <Camera className="w-3.5 h-3.5 text-teal-600" />
                            Fotos de platos ({dia.fotos_comidas.length})
                          </div>
                          <div className="flex flex-wrap gap-2.5">
                            {dia.fotos_comidas.map((foto, fIdx) => (
                              <button
                                key={foto?.id || fIdx}
                                type="button"
                                onClick={() => setZoomFotoUrl(foto?.data_url)}
                                className="w-20 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:opacity-90 transition-opacity cursor-pointer"
                                title="Ver foto ampliada"
                              >
                                <img src={foto?.data_url} alt="Foto del plato" className="w-full h-full object-cover" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Check-in de Bienestar */}
                      {hasCheckin && (
                        <div className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-4 space-y-2.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase tracking-wider">
                            <Activity className="w-3.5 h-3.5" />
                            Check-in de Bienestar
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {dia.checkin?.energia && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                Energía: {ENERGIA_LABELS[dia.checkin.energia] || `${dia.checkin.energia}/5`}
                              </span>
                            )}
                            {dia.checkin?.saciedad && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                Saciedad: {dia.checkin.saciedad}
                              </span>
                            )}
                            {dia.checkin?.digestion && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                Digestión: {dia.checkin.digestion}
                              </span>
                            )}
                            {dia.checkin?.sueno_horas && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                <Moon className="w-3 h-3 text-indigo-500" />
                                Sueño: {dia.checkin.sueno_horas}
                              </span>
                            )}
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              dia.checkin?.ejercicio
                                ? 'bg-emerald-100 border-emerald-200 text-emerald-800'
                                : 'bg-white border-slate-200 text-slate-500'
                            }`}>
                              <Dumbbell className="w-3 h-3" />
                              Actividad física: {dia.checkin?.ejercicio ? 'Sí' : 'No'}
                            </span>
                          </div>
                          {dia.checkin?.nota && String(dia.checkin.nota).trim() && (
                            <div className="flex items-start gap-2 bg-white rounded-lg border border-slate-200 p-2.5 text-xs text-slate-700">
                              <MessageSquareText className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                              <p className="whitespace-pre-line">{String(dia.checkin.nota).trim()}</p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Feedback profesional para el paciente */}
                      {(() => {
                        const draft = getDraft(dia)
                        const existing = dia.feedback_profesional
                        const isSavingFb = savingFeedbackId === dia.id
                        const isSavedFb = feedbackSavedId === dia.id
                        return (
                          <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 text-xs font-bold text-teal-800 uppercase tracking-wider">
                                <Send className="w-3.5 h-3.5" />
                                Feedback para el paciente
                              </div>
                              {existing && (
                                <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                  existing.visto_paciente
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {existing.visto_paciente ? <><Check className="w-3 h-3" /> Visto por el paciente</> : 'Enviado · Sin leer'}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {REACCIONES_FEEDBACK.map((r) => {
                                const selected = draft.reaccion === r.emoji
                                return (
                                  <button
                                    key={r.emoji}
                                    type="button"
                                    onClick={() => updateDraft(dia.id, existing, { reaccion: selected ? null : r.emoji })}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-teal-600 text-white border-teal-600'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-teal-50'
                                    }`}
                                  >
                                    <span>{r.emoji}</span>
                                    <span>{r.label}</span>
                                  </button>
                                )
                              })}
                            </div>

                            <textarea
                              rows={2}
                              value={draft.mensaje}
                              onChange={(e) => updateDraft(dia.id, existing, { mensaje: e.target.value })}
                              placeholder="Ej. Muy buen balance de proteína hoy, intenta sumar 2 vasos más de agua…"
                              className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20 resize-none"
                            />

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <a
                                href={buildFeedbackWaUrl(pacienteTelefono || pacienteData?.telefono, pacienteNombre || pacienteData?.nombre, dia.fecha)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-bold transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Avisar por WhatsApp
                              </a>

                              <button
                                type="button"
                                disabled={isSavingFb || (!draft.reaccion && !String(draft.mensaje || '').trim())}
                                onClick={() => handleGuardarFeedback(dia)}
                                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-50 transition-colors cursor-pointer"
                              >
                                {isSavingFb ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : isSavedFb ? <Check className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
                                {isSavingFb ? 'Guardando…' : isSavedFb ? 'Guardado' : 'Guardar feedback'}
                              </button>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}

      {/* Auto-registros de peso en casa */}
      {pesosCasa.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Scale className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Pesos registrados desde el Portal</h3>
                <p className="text-[11px] text-slate-500">Datos orientativos separados de mediciones oficiales ISAK.</p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
              Auto-registrado en casa
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pesosCasa.map((p) => (
              <div key={p.id || p.fecha} className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-700">{formatFechaCorta(p.fecha)}</p>
                  {p.nota && <p className="text-[11px] text-slate-400 truncate">{p.nota}</p>}
                </div>
                <span className="text-sm font-black text-slate-900 shrink-0">{round1(p.peso_kg)} kg</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lightbox para fotos de platos */}
      {zoomFotoUrl && (
        <div
          className="fixed inset-0 z-[100] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setZoomFotoUrl(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 text-white p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
            aria-label="Cerrar imagen"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomFotoUrl}
            alt="Foto de plato ampliada"
            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
          />
        </div>
      )}
    </div>
  )
}
