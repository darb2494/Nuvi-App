import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import {
  ChevronLeft, ChevronRight, Check, Loader2, Plus, Trash2, Droplets, Flame,
  Minus, ChevronDown, ChevronUp, Activity, AlertCircle, Camera, X
} from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import ModalAgregarAlimentoPortal from './ModalAgregarAlimentoPortal'
import {
  PORTAL_BRAND,
  EMPTY_CHECKIN,
  BLOQUES_HOY,
  getTodayLocalISO,
  shiftDateISO,
  formatDateLabelEs,
  getMenusFromPlan,
  extractPlanBlockItems,
  getProgressTone,
  round1,
} from './portalUtils'

const ENERGIA_EMOJIS = [
  { v: 1, label: '😴', title: 'Muy baja' },
  { v: 2, label: '😕', title: 'Baja' },
  { v: 3, label: '😐', title: 'Normal' },
  { v: 4, label: '🙂', title: 'Buena' },
  { v: 5, label: '⚡', title: 'Excelente' },
]
const SACIEDAD_OPTS = ['Con hambre', 'Satisfecho', 'Muy lleno']
const DIGESTION_OPTS = ['Bien', 'Pesadez', 'Molestia']
const SUENO_OPTS = ['<6h', '6-7h', '7-8h', '>8h']

const MAX_FOTOS_DIA = 5

function compressImageToDataUrl(file, maxSize = 600, quality = 0.65) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'))
      img.onload = () => {
        let w = img.naturalWidth || img.width
        let h = img.naturalHeight || img.height
        if (w > maxSize || h > maxSize) {
          if (w >= h) {
            h = Math.round((h * maxSize) / w)
            w = maxSize
          } else {
            w = Math.round((w * maxSize) / h)
            h = maxSize
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          reject(new Error('Canvas no disponible.'))
          return
        }
        ctx.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export default function TabHoy({ data, token, pin = null }) {
  const todayISO = useMemo(() => getTodayLocalISO(), [])
  const [fecha, setFecha] = useState(todayISO)
  const [loadingDay, setLoadingDay] = useState(true)
  const [saveState, setSaveState] = useState('idle') // idle | saving | saved | error
  const [loadError, setLoadError] = useState(null)

  const [comidas, setComidas] = useState([])
  const [aguaMl, setAguaMl] = useState(0)
  const [checkin, setCheckin] = useState(EMPTY_CHECKIN)
  const [fotosComidas, setFotosComidas] = useState([])
  const [feedbackProfesional, setFeedbackProfesional] = useState(null)
  const [feedbackNoLeidos, setFeedbackNoLeidos] = useState([])
  const [markingFeedback, setMarkingFeedback] = useState(false)
  const [zoomFotoUrl, setZoomFotoUrl] = useState(null)
  const [uploadingFoto, setUploadingFoto] = useState(null)
  const [checkinOpen, setCheckinOpen] = useState(false)
  const [activeMenuIdx, setActiveMenuIdx] = useState(0)
  const [modalBloque, setModalBloque] = useState(null) // { key, label } | null

  const dirtyRef = useRef(false)
  const saveTimerRef = useRef(null)
  const fechaRef = useRef(fecha)
  fechaRef.current = fecha

  const plan = data.plan_nutricional
  const req = plan?.requerimientos || {}
  const metasMacros = req.macros_g || {}
  const metaKcal = Math.round(Number(req.calorias) || 0)
  const metaProt = Math.round(Number(metasMacros.proteinas) || 0)
  const metaGrasa = Math.round(Number(metasMacros.grasas) || 0)
  const metaCarbs = Math.round(Number(metasMacros.carbohidratos) || 0)
  const metaFibra = Math.round(Number(metasMacros.fibra) || 0)
  const metaAguaMl = Number(req.agua_ml) > 0 ? Math.round(Number(req.agua_ml)) : 2000
  const metaVasos = Math.max(1, Math.round(metaAguaMl / 250))

  const menus = useMemo(() => getMenusFromPlan(plan), [plan])
  const activeMenu = menus[Math.min(activeMenuIdx, Math.max(menus.length - 1, 0))] || null

  const excluidosSet = useMemo(
    () => new Set(Array.isArray(data.intercambios?.excluidos) ? data.intercambios.excluidos : []),
    [data.intercambios]
  )

  // Cargar diario (también reutilizable al volver a la app en segundo plano)
  const cargarDiario = useCallback(async (targetFecha, silent = false) => {
    if (!silent) {
      setLoadingDay(true)
      setLoadError(null)
      setSaveState('idle')
    }
    try {
      const { data: res, error } = await supabase.rpc('fn_obtener_diario_paciente', {
        p_token: token,
        p_fecha: targetFecha,
        p_pin: pin || null,
      })
      if (error) throw error
      if (res?.error) {
        if (!silent) setLoadError('No se pudo cargar tu registro de este día.')
        return
      }
      if (!silent) {
        setComidas(Array.isArray(res?.comidas) ? res.comidas : [])
        setAguaMl(Math.max(0, Number(res?.agua_ml) || 0))
        setCheckin({ ...EMPTY_CHECKIN, ...(res?.checkin && typeof res.checkin === 'object' ? res.checkin : {}) })
        setFotosComidas(Array.isArray(res?.fotos_comidas) ? res.fotos_comidas : [])
      }
      const fb = (res?.feedback_profesional && typeof res.feedback_profesional === 'object')
        ? res.feedback_profesional
        : null
      setFeedbackProfesional(fb)
      setFeedbackNoLeidos(Array.isArray(res?.feedback_no_leidos) ? res.feedback_no_leidos : [])
    } catch (err) {
      console.error('Error cargando diario:', err)
      if (!silent) setLoadError('No pudimos cargar tu diario. Revisa tu conexión.')
    } finally {
      if (!silent) setLoadingDay(false)
    }
  }, [token, pin])

  // Cargar diario al montar o cambiar fecha
  useEffect(() => {
    clearTimeout(saveTimerRef.current)
    dirtyRef.current = false
    cargarDiario(fecha, false)
    return () => {
      clearTimeout(saveTimerRef.current)
    }
  }, [fecha, cargarDiario])

  // Refresco silencioso cuando el paciente vuelve a abrir la PWA desde segundo plano
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        cargarDiario(fechaRef.current, true)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [cargarDiario])

  const handleMarcarFeedbackVisto = async (targetFecha) => {
    if (!targetFecha) return
    setMarkingFeedback(true)
    try {
      await supabase.rpc('fn_marcar_feedback_visto', {
        p_token: token,
        p_fecha: targetFecha,
        p_pin: pin || null,
      })
      setFeedbackNoLeidos((prev) => prev.filter((item) => item.fecha !== targetFecha))
      if (targetFecha === fechaRef.current) {
        setFeedbackProfesional((curr) => (curr ? { ...curr, visto_paciente: true } : curr))
      }
    } catch (err) {
      console.error('Error marcando feedback como visto:', err)
    } finally {
      setMarkingFeedback(false)
    }
  }

  // Auto-save con debounce (solo cuando el paciente edita algo)
  const persistNow = useCallback(async (nextComidas, nextAgua, nextCheckin, nextFotos, targetFecha) => {
    setSaveState('saving')
    try {
      const { data: res, error } = await supabase.rpc('fn_guardar_diario_paciente', {
        p_token: token,
        p_fecha: targetFecha,
        p_comidas: nextComidas,
        p_agua_ml: Math.max(0, Math.round(nextAgua)),
        p_checkin: nextCheckin,
        p_pin: pin || null,
        p_fotos_comidas: nextFotos,
      })
      if (error) throw error
      if (res?.error) throw new Error(res.error)
      if (fechaRef.current === targetFecha) {
        setSaveState('saved')
        setTimeout(() => {
          setSaveState((prev) => (prev === 'saved' ? 'idle' : prev))
        }, 2500)
      }
    } catch (err) {
      console.error('Error guardando diario:', err)
      setSaveState('error')
    }
  }, [token, pin])

  useEffect(() => {
    if (!dirtyRef.current || loadingDay) return
    clearTimeout(saveTimerRef.current)
    const targetFecha = fecha
    saveTimerRef.current = setTimeout(() => {
      persistNow(comidas, aguaMl, checkin, fotosComidas, targetFecha)
    }, 600)
    return () => clearTimeout(saveTimerRef.current)
  }, [comidas, aguaMl, checkin, fotosComidas, fecha, loadingDay, persistNow])

  const markDirty = () => {
    dirtyRef.current = true
  }

  // Totales consumidos en vivo
  const totales = useMemo(() => {
    return comidas.reduce(
      (acc, it) => ({
        calorias: round1(acc.calorias + (Number(it.calorias) || 0)),
        proteina: round1(acc.proteina + (Number(it.proteina) || 0)),
        grasa: round1(acc.grasa + (Number(it.grasa) || 0)),
        carbohidratos: round1(acc.carbohidratos + (Number(it.carbohidratos) || 0)),
        fibra: round1(acc.fibra + (Number(it.fibra) || 0)),
      }),
      { calorias: 0, proteina: 0, grasa: 0, carbohidratos: 0, fibra: 0 }
    )
  }, [comidas])

  const kcalPct = metaKcal > 0 ? (totales.calorias / metaKcal) * 100 : 0
  const kcalTone = getProgressTone(kcalPct)
  const kcalDiff = Math.round(metaKcal - totales.calorias)
  const kcalStatusText = metaKcal <= 0
    ? 'Sin meta definida'
    : kcalPct >= 90 && kcalPct <= 105
      ? 'Meta alcanzada'
      : kcalDiff > 0
        ? `Te faltan ${kcalDiff.toLocaleString('es-ES')} kcal`
        : `Excedido por ${Math.abs(kcalDiff).toLocaleString('es-ES')} kcal`

  const handleAddItem = (item) => {
    markDirty()
    setComidas((prev) => [...prev, item])
  }

  const handleRemoveItem = (id) => {
    markDirty()
    setComidas((prev) => prev.filter((it) => it.id !== id))
  }

  const handleScaleItem = (id, rawVal) => {
    const newVal = parseFloat(rawVal)
    if (!Number.isFinite(newVal) || newVal <= 0) return
    markDirty()
    setComidas((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it
        const isExchange = it.origen === 'intercambio'
        const oldBase = isExchange ? (Number(it.porciones) || 1) : (Number(it.gramos) || 100)
        if (oldBase <= 0) return it
        const ratio = newVal / oldBase
        return {
          ...it,
          ...(isExchange ? { porciones: round1(newVal) } : { gramos: round1(newVal), medida_texto: `${Math.round(newVal)} g` }),
          calorias: round1((Number(it.calorias) || 0) * ratio),
          proteina: round1((Number(it.proteina) || 0) * ratio),
          grasa: round1((Number(it.grasa) || 0) * ratio),
          carbohidratos: round1((Number(it.carbohidratos) || 0) * ratio),
          fibra: round1((Number(it.fibra) || 0) * ratio),
        }
      })
    )
  }

  const handleComiMiPlan = (bloqueKey) => {
    const planItems = extractPlanBlockItems(activeMenu, bloqueKey)
    if (planItems.length === 0) return
    markDirty()
    setComidas((prev) => {
      // Evita duplicar si el usuario ya tocó "Comí mi plan" en este bloque
      const sinPlanPrevio = prev.filter((it) => !(it.bloque === bloqueKey && it.origen === 'plan'))
      return [...sinPlanPrevio, ...planItems]
    })
  }

  const handleAguaDelta = (delta) => {
    markDirty()
    setAguaMl((prev) => Math.max(0, prev + delta))
  }

  const handleFotoSelected = async (bloqueKey, event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (fotosComidas.length >= MAX_FOTOS_DIA) return
    setUploadingFoto(bloqueKey)
    try {
      const dataUrl = await compressImageToDataUrl(file, 600, 0.65)
      const nuevaFoto = {
        id: `foto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        bloque: bloqueKey,
        data_url: dataUrl,
        nota: '',
        created_at: new Date().toISOString(),
      }
      markDirty()
      setFotosComidas((prev) => [...prev, nuevaFoto].slice(0, MAX_FOTOS_DIA))
    } catch (err) {
      console.error('Error comprimiendo foto:', err)
    } finally {
      setUploadingFoto(null)
    }
  }

  const handleRemoveFoto = (fotoId) => {
    markDirty()
    setFotosComidas((prev) => prev.filter((f) => f.id !== fotoId))
  }

  const updateCheckin = (patch) => {
    markDirty()
    setCheckin((prev) => ({ ...prev, ...patch }))
  }

  const vasosTomados = Math.round(aguaMl / 250)
  const aguaPct = metaAguaMl > 0 ? Math.min(100, (aguaMl / metaAguaMl) * 100) : 0
  const isToday = fecha >= todayISO

  const miniMacros = [
    { key: 'proteina', label: 'Proteínas', val: totales.proteina, meta: metaProt },
    { key: 'grasa', label: 'Grasas', val: totales.grasa, meta: metaGrasa },
    { key: 'carbohidratos', label: 'Carbos', val: totales.carbohidratos, meta: metaCarbs },
    { key: 'fibra', label: 'Fibra', val: totales.fibra, meta: metaFibra },
  ]

  const checkinCompletado = Boolean(
    checkin.energia || checkin.saciedad || checkin.digestion || checkin.sueno_horas || checkin.ejercicio || (checkin.nota || '').trim()
  )

  return (
    <div className="p-4 space-y-4">
      {/* Selector de fecha + indicador de guardado */}
      <div className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl px-2 py-2 shadow-2xs">
        <button
          type="button"
          onClick={() => setFecha((f) => shiftDateISO(f, -1))}
          className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
          aria-label="Día anterior"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="text-center">
          <p className="text-sm font-black text-slate-900 capitalize">{formatDateLabelEs(fecha)}</p>
          <div className="h-4 flex items-center justify-center">
            {saveState === 'saving' && (
              <span className="text-[10px] font-semibold text-slate-400 inline-flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Guardando...
              </span>
            )}
            {saveState === 'saved' && (
              <span className="text-[10px] font-bold text-emerald-600 inline-flex items-center gap-1">
                <Check className="w-3 h-3" /> Guardado
              </span>
            )}
            {saveState === 'error' && (
              <span className="text-[10px] font-bold text-rose-600">Error al guardar</span>
            )}
            {saveState === 'idle' && (
              <span className="text-[10px] text-slate-400">{fecha}</span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isToday}
          onClick={() => setFecha((f) => (f < todayISO ? shiftDateISO(f, 1) : f))}
          className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          aria-label="Día siguiente"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {loadError && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl px-4 py-3 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Banner de feedback no leído (visible siempre que haya pendientes, incluso hoy o solo reacción) */}
      {feedbackNoLeidos.length > 0 && (
        <div className="bg-teal-50 border border-teal-200 rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-teal-900 leading-snug">
                {feedbackNoLeidos[0].reaccion ? `${feedbackNoLeidos[0].reaccion} ` : '💬 '}
                Tu nutricionista reaccionó o comentó tu registro del {formatDateLabelEs(feedbackNoLeidos[0].fecha)}
              </p>
              {feedbackNoLeidos[0].mensaje && (
                <p className="text-[11px] text-teal-700 truncate mt-0.5">{feedbackNoLeidos[0].mensaje}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            disabled={markingFeedback}
            onClick={() => {
              const target = feedbackNoLeidos[0].fecha
              if (target !== fecha) {
                setFecha(target)
              } else {
                handleMarcarFeedbackVisto(target)
              }
            }}
            className="shrink-0 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            {feedbackNoLeidos[0].fecha !== fecha ? 'Ver' : 'Entendido'}
          </button>
        </div>
      )}

      {/* Tarjeta de feedback de la nutricionista para el día seleccionado */}
      {feedbackProfesional && (feedbackProfesional.reaccion || feedbackProfesional.mensaje) && (
        <div className="bg-gradient-to-br from-teal-50 to-emerald-50 border border-teal-200 rounded-2xl p-4 space-y-2.5 shadow-2xs">
          <div className="flex items-center gap-3">
            {data?.profesional?.avatar_url ? (
              <img
                src={data.profesional.avatar_url}
                alt={data.profesional.nombre_completo || 'Nutricionista'}
                className="w-9 h-9 rounded-full object-cover border border-teal-200 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                {(data?.profesional?.nombre_completo || 'N').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-black text-teal-950 truncate">
                {data?.profesional?.nombre_completo || 'Tu nutricionista'}
              </p>
              <p className="text-[10px] font-semibold text-teal-700">Comentario sobre este día</p>
            </div>
            {feedbackProfesional.reaccion && (
              <span className="text-3xl leading-none shrink-0" role="img" aria-label="Reacción">
                {feedbackProfesional.reaccion}
              </span>
            )}
          </div>
          {feedbackProfesional.mensaje && (
            <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-line">
              {feedbackProfesional.mensaje}
            </p>
          )}
          {feedbackProfesional.visto_paciente === false && (
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                disabled={markingFeedback}
                onClick={() => handleMarcarFeedbackVisto(fecha)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-600 text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Entendido
              </button>
            </div>
          )}
        </div>
      )}

      {loadingDay ? (
        <div className="py-12 flex flex-col items-center gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" style={{ color: PORTAL_BRAND }} />
          <p className="text-xs font-medium">Cargando tu día…</p>
        </div>
      ) : (
        <>
          {/* Panel de Metas y Macros en Vivo */}
          <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500" /> Calorías de hoy
                </p>
                <p className="text-2xl font-black text-slate-900 mt-0.5 leading-none">
                  {Math.round(totales.calorias).toLocaleString('es-ES')}
                  <span className="text-sm font-semibold text-slate-400">
                    {' '}/ {metaKcal > 0 ? metaKcal.toLocaleString('es-ES') : '--'} kcal
                  </span>
                </p>
              </div>
              <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 ${kcalTone.text}`}>
                {kcalStatusText}
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${kcalTone.bar}`}
                style={{ width: `${Math.min(100, Math.max(0, kcalPct))}%` }}
              />
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 pt-1">
              {miniMacros.map((m) => {
                const pct = m.meta > 0 ? (m.val / m.meta) * 100 : 0
                const tone = getProgressTone(pct)
                return (
                  <div key={m.key} className="space-y-1">
                    <div className="flex items-baseline justify-between text-[11px]">
                      <span className="font-bold text-slate-600">{m.label}</span>
                      <span className={`font-black ${tone.text}`}>
                        {Math.round(m.val)}/{m.meta || '--'}g
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${tone.bar}`}
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Selector de menú activo (solo si hay más de 1 menú en el plan) */}
          {menus.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 shrink-0 mr-1">Plan base:</span>
              {menus.map((m, i) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setActiveMenuIdx(i)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    i === activeMenuIdx ? 'text-white border-transparent' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                  style={i === activeMenuIdx ? { backgroundColor: PORTAL_BRAND } : undefined}
                >
                  {m.nombre}
                </button>
              ))}
            </div>
          )}

          {/* Bloques de Comidas del Día */}
          <section className="space-y-3">
            {BLOQUES_HOY.map((b) => {
              const itemsBloque = comidas.filter((it) => it.bloque === b.key)
              const fotosBloque = fotosComidas.filter((f) => f.bloque === b.key)
              const limiteFotos = fotosComidas.length >= MAX_FOTOS_DIA
              const planItemsCount = activeMenu ? extractPlanBlockItems(activeMenu, b.key).length : 0
              const yaMarcoPlan = itemsBloque.some((it) => it.origen === 'plan')
              const kcalBloque = Math.round(itemsBloque.reduce((a, it) => a + (Number(it.calorias) || 0), 0))

              return (
                <div key={b.key} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                  <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-slate-900">{b.label}</h3>
                      {kcalBloque > 0 && (
                        <p className="text-[10px] font-bold text-slate-500">{kcalBloque} kcal registradas</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {planItemsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleComiMiPlan(b.key)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                            yaMarcoPlan
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-white border-teal-200 text-teal-700 hover:bg-teal-50'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                          Comí mi plan
                        </button>
                      )}
                      <label
                        className={`inline-flex items-center justify-center w-8 h-7 rounded-xl border transition-colors ${
                          limiteFotos
                            ? 'bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer'
                        }`}
                        title={limiteFotos ? `Límite de ${MAX_FOTOS_DIA} fotos por día` : 'Tomar foto del plato'}
                      >
                        {uploadingFoto === b.key
                          ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          : <Camera className="w-3.5 h-3.5" />}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          disabled={limiteFotos || uploadingFoto === b.key}
                          onChange={(e) => handleFotoSelected(b.key, e)}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setModalBloque(b)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white cursor-pointer"
                        style={{ backgroundColor: PORTAL_BRAND }}
                      >
                        <Plus className="w-3 h-3" /> Agregar
                      </button>
                    </div>
                  </div>

                  {itemsBloque.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-400">Sin registros todavía.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {itemsBloque.map((it) => {
                        const isEx = it.origen === 'intercambio'
                        const unit = isEx ? 'porc' : 'g'
                        const qtyVal = isEx ? (it.porciones ?? 1) : (it.gramos ?? 100)
                        return (
                          <li key={it.id} className="px-4 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <p className="text-[13px] font-bold text-slate-800 truncate">{it.nombre}</p>
                                <span
                                  className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                                    it.origen === 'plan'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : it.origen === 'intercambio'
                                        ? 'bg-indigo-50 text-indigo-700'
                                        : 'bg-slate-100 text-slate-500'
                                  }`}
                                >
                                  {it.origen === 'plan' ? 'Plan' : it.origen === 'intercambio' ? 'Interc.' : 'Alim.'}
                                </span>
                              </div>
                              <p className="text-[10px] text-slate-500 mt-0.5">
                                {it.medida_texto && (
                                  <span className="font-semibold text-slate-600">{it.medida_texto} · </span>
                                )}
                                <span className="font-bold text-amber-700">{Math.round(it.calorias || 0)} kcal</span>
                                {' · '}{round1(it.proteina)}P · {round1(it.grasa)}G · {round1(it.carbohidratos)}C · {round1(it.fibra)}F
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                inputMode="decimal"
                                min={isEx ? '0.5' : '1'}
                                step={isEx ? '0.5' : '5'}
                                value={qtyVal}
                                onChange={(e) => handleScaleItem(it.id, e.target.value)}
                                className="w-14 px-1.5 py-1 text-center text-xs font-bold border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-500"
                              />
                              <span className="text-[10px] font-semibold text-slate-400">{unit}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveItem(it.id)}
                                className="p-1.5 text-slate-300 hover:text-rose-500 rounded-lg cursor-pointer"
                                aria-label={`Eliminar ${it.nombre}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}

                  {fotosBloque.length > 0 && (
                    <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/40 flex flex-wrap gap-2">
                      {fotosBloque.map((foto) => (
                        <div key={foto.id} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 bg-white">
                          <button
                            type="button"
                            onClick={() => setZoomFotoUrl(foto.data_url)}
                            className="w-full h-full block cursor-pointer"
                            aria-label="Ampliar foto del plato"
                          >
                            <img src={foto.data_url} alt="Foto del plato" className="w-full h-full object-cover" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveFoto(foto.id)}
                            className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/65 text-white flex items-center justify-center cursor-pointer"
                            aria-label="Eliminar foto"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </section>

          {/* Tracker de Hidratación */}
          <section className="bg-sky-50 border border-sky-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-sky-500 text-white flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700">Hidratación</p>
                  <p className="text-base font-black text-sky-950 leading-tight">
                    {(aguaMl / 1000).toFixed(2).replace(/0$/, '')} L
                    <span className="text-xs font-semibold text-sky-700"> / {(metaAguaMl / 1000).toFixed(1)} L</span>
                  </p>
                </div>
              </div>
              <span className="text-xs font-black text-sky-800 bg-white/80 border border-sky-200 px-2.5 py-1 rounded-full">
                {vasosTomados} de {metaVasos} vasos
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-sky-200/70 overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all duration-300"
                style={{ width: `${aguaPct}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleAguaDelta(-250)}
                disabled={aguaMl <= 0}
                className="py-2.5 rounded-xl bg-white border border-sky-200 text-sky-800 text-xs font-bold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" /> 250 ml
              </button>
              <button
                type="button"
                onClick={() => handleAguaDelta(250)}
                className="py-2.5 rounded-xl bg-sky-600 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                +1 Vaso
              </button>
              <button
                type="button"
                onClick={() => handleAguaDelta(500)}
                className="py-2.5 rounded-xl bg-sky-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                +500 ml
              </button>
            </div>
          </section>

          {/* Check-in Diario de Bienestar (5 segundos) */}
          <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => setCheckinOpen((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Check-in diario de bienestar</h3>
                  <p className="text-[11px] text-slate-500">
                    {checkinCompletado ? 'Registrado para hoy · Toca para editar' : 'Solo 5 segundos para contar cómo te sentiste'}
                  </p>
                </div>
              </div>
              {checkinOpen ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
            </button>

            {checkinOpen && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-4">
                {/* Energía 1-5 */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Energía</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ENERGIA_EMOJIS.map((e) => (
                      <button
                        key={e.v}
                        type="button"
                        onClick={() => updateCheckin({ energia: e.v })}
                        className={`py-2 rounded-xl border text-center transition-all cursor-pointer ${
                          checkin.energia === e.v
                            ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500/30'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                        title={e.title}
                      >
                        <span className="text-lg block leading-none">{e.label}</span>
                        <span className="text-[9px] font-bold text-slate-500 mt-0.5 block">{e.v}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Saciedad */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Hambre / Saciedad</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SACIEDAD_OPTS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateCheckin({ saciedad: opt })}
                        className={`py-2 px-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                          checkin.saciedad === opt ? 'text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                        style={checkin.saciedad === opt ? { backgroundColor: PORTAL_BRAND } : undefined}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Digestión */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Digestión</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DIGESTION_OPTS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateCheckin({ digestion: opt })}
                        className={`py-2 px-1 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                          checkin.digestion === opt ? 'text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                        style={checkin.digestion === opt ? { backgroundColor: PORTAL_BRAND } : undefined}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sueño */}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Horas de sueño</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {SUENO_OPTS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => updateCheckin({ sueno_horas: opt })}
                        className={`py-2 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                          checkin.sueno_horas === opt ? 'text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700'
                        }`}
                        style={checkin.sueno_horas === opt ? { backgroundColor: PORTAL_BRAND } : undefined}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Actividad física */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-xs font-bold text-slate-700">¿Hiciste actividad física hoy?</p>
                  <div className="flex gap-1.5">
                    {[
                      { val: true, label: 'Sí' },
                      { val: false, label: 'No' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => updateCheckin({ ejercicio: opt.val })}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                          checkin.ejercicio === opt.val
                            ? 'text-white border-transparent'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                        style={checkin.ejercicio === opt.val ? { backgroundColor: PORTAL_BRAND } : undefined}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Nota opcional */}
                <input
                  type="text"
                  value={checkin.nota || ''}
                  onChange={(e) => updateCheckin({ nota: e.target.value })}
                  placeholder="Nota breve opcional (ej. Caminata 40 min)…"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                />
              </div>
            )}
          </section>
        </>
      )}

      <ModalAgregarAlimentoPortal
        isOpen={Boolean(modalBloque)}
        onClose={() => setModalBloque(null)}
        bloque={modalBloque?.key}
        bloqueLabel={modalBloque?.label || ''}
        token={token}
        pin={pin}
        excluidosSet={excluidosSet}
        onAddItem={handleAddItem}
      />

      {zoomFotoUrl && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setZoomFotoUrl(null)}
        >
          <button
            type="button"
            className="absolute top-4 right-4 text-white p-2 rounded-full bg-white/15 cursor-pointer"
            aria-label="Cerrar foto"
          >
            <X className="w-6 h-6" />
          </button>
          <img src={zoomFotoUrl} alt="Foto del plato ampliada" className="max-w-full max-h-full object-contain rounded-xl" />
        </div>
      )}
    </div>
  )
}
