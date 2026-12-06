import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Target, Activity, User, Scale, ChevronDown, ChevronUp, Save,
  Loader2, AlertCircle, CheckCircle2, RefreshCw
} from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { GENERO_OPTIONS, normalizeGenero } from '../lib/genero'

// ── Catálogos ────────────────────────────────────────────────────────────────
const PATOLOGIAS = [
  'Hipertensión Arterial', 'Diabetes (Tipo 1/2)',
  'Hipotiroidismo', 'Resistencia a Insulina',
  'Dislipidemia (Col/Trig)', 'Síndrome de Ovarios Pol. (SOP)',
  'Hígado Graso (EHGNA)', 'Gastritis / Reflujo',
  'Estreñimiento Crónico', 'TCA',
]

const TOMAS_24H = ['Desayuno', 'Media Mañana', 'Almuerzo / Comida', 'Merienda / Tarde', 'Cena']

const OBJETIVOS = [
  { value: 0.8, label: 'Pérdida agresiva (-20%)' },
  { value: 0.9, label: 'Pérdida ligera (-10%)' },
  { value: 1.0, label: 'Mantenimiento (0%)' },
  { value: 1.1, label: 'Volumen ligero (+10%)' },
  { value: 1.2, label: 'Volumen (+20%)' },
]

const emptyRecordatorio = () =>
  Object.fromEntries(TOMAS_24H.map(t => [t, { hora: '', alimentos: '', cantidad: '', lugar: '' }]))

// Valores por defecto = primera opción de cada <select>, igual que antes de la refactorización
const buildDefaultForm = () => ({
  patologias: [],
  otrasPatologias: '',
  antecedentesFamiliares: '',
  cirugiasPrevias: '',
  medicamentos: '',
  suplementos: '',

  nivelActividad: 'Sedentario (Casi sin ejercicio)',
  calidadSueno: 'Buena',
  horasSueno: '',
  alcohol: 'Nunca',
  tabaquismo: 'No fumador',
  estres: '',
  tomaCafe: false,
  tazasCafe: '',
  comoTomaCafe: '',

  comidasDia: '1-2 comidas',
  comidasFuera: 'Casi nunca',
  ayunoIntermitente: 'No practica',
  consumoHidrico: '',
  preferencias: '',
  rechazos: '',
  ansiedad: '',
  recordatorio24h: emptyRecordatorio(),
})

// Mezcla lo guardado con los defaults (tolera versiones antiguas / campos faltantes)
function mergeSaved(saved) {
  const base = buildDefaultForm()
  if (!saved || typeof saved !== 'object') return base
  const { objetivo: _objetivo, version: _version, guardado_en: _guardado_en, recordatorio24h, ...rest } = saved
  const recordatorio = emptyRecordatorio()
  if (recordatorio24h && typeof recordatorio24h === 'object') {
    TOMAS_24H.forEach(t => {
      recordatorio[t] = { ...recordatorio[t], ...(recordatorio24h[t] || {}) }
    })
  }
  return {
    ...base,
    ...rest,
    patologias: Array.isArray(rest.patologias) ? rest.patologias : [],
    recordatorio24h: recordatorio,
  }
}

function friendlyError(err) {
  const msg = err?.message || String(err)
  if (err?.code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Supabase rechazó la operación por permisos (RLS). Verifica que tu usuario sea el nutricionista asignado a este paciente. Detalle: ' + msg
  }
  if (err?.code === '22P02' || /invalid input value for enum/i.test(msg)) {
    return 'Valor de género no válido para la base de datos. Detalle: ' + msg
  }
  return msg
}

const inputCls =
  'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-teal-500 focus:border-teal-500 outline-none transition-colors'

function SectionHeader({ id, iconBg, icon: Icon, title, isOpen, onToggle }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(id)}
      className="w-full px-6 py-4 flex items-center justify-between bg-slate-50 hover:bg-slate-100/50 transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${iconBg}`}>
          <Icon className="w-4 h-4" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      </div>
      {isOpen ? <ChevronUp className="w-5 h-5 text-slate-400" /> : <ChevronDown className="w-5 h-5 text-slate-400" />}
    </button>
  )
}

export default function AnamnesisForm({
  pacienteId,
  tenantId,
  anamnesisId,
  pacienteData,
  onAnamnesisCreated,
  onGeneroSaved,
  onObjetivoChange,
  onActividadChange,
}) {
  const [sections, setSections] = useState({ clinicos: true, estiloVida: true, alimentacion: true })
  const [form, setForm] = useState(buildDefaultForm)
  const [generoDraft, setGeneroDraft] = useState(normalizeGenero(pacienteData?.sexo))

  const [loadingData, setLoadingData] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [savedAt, setSavedAt] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  // Guarda el JSON completo de datos_extra para no pisar otras claves al hacer upsert
  const datosExtraRef = useRef({})

  const toggleSection = (s) => setSections(prev => ({ ...prev, [s]: !prev[s] }))
  const setField = (key) => (e) => setForm(p => ({ ...p, [key]: e.target.value }))
  const setToma = (toma, field, value) =>
    setForm(p => ({
      ...p,
      recordatorio24h: { ...p.recordatorio24h, [toma]: { ...p.recordatorio24h[toma], [field]: value } },
    }))
  const togglePatologia = (item) =>
    setForm(p => ({
      ...p,
      patologias: p.patologias.includes(item)
        ? p.patologias.filter(x => x !== item)
        : [...p.patologias, item],
    }))

  // Mantiene el selector de género alineado con el estado global cuando éste cambia
  useEffect(() => {
    setGeneroDraft(normalizeGenero(pacienteData?.sexo))
  }, [pacienteData?.sexo])

  // ── Rehidratación: al montar (y al reintentar) se consulta Supabase ─────────
  const hydrate = useCallback(async () => {
    if (!pacienteId) return
    setLoadingData(true)
    setLoadError(null)
    try {
      const { data, error } = await supabase
        .from('anamnesis')
        .select('id, datos_personales(genero, datos_extra)')
        .eq('paciente_id', pacienteId)
        .maybeSingle()
      if (error) throw error

      if (data?.id && !anamnesisId) onAnamnesisCreated?.(data.id)
      const dp = Array.isArray(data?.datos_personales) ? data.datos_personales[0] : data?.datos_personales
      datosExtraRef.current = (dp?.datos_extra && typeof dp.datos_extra === 'object') ? dp.datos_extra : {}

      const saved = datosExtraRef.current.anamnesis
      setForm(mergeSaved(saved))
      if (saved?.guardado_en) setSavedAt(new Date(saved.guardado_en))
      if (saved?.objetivo !== undefined && saved?.objetivo !== null) {
        const obj = parseFloat(saved.objetivo)
        if (!isNaN(obj)) onObjetivoChange?.(obj)
      }
      if (saved?.nivelActividad) {
        onActividadChange?.(saved.nivelActividad)
      }
      if (dp?.genero) {
        const norm = normalizeGenero(dp.genero)
        setGeneroDraft(norm)
        onGeneroSaved?.(norm)
      }
    } catch (err) {
      console.error('Error al cargar la anamnesis:', err)
      setLoadError(friendlyError(err))
    } finally {
      setLoadingData(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId])

  useEffect(() => { hydrate() }, [hydrate, reloadKey])

  // ── Guardado real con confirmación ──────────────────────────────────────────
  const handleGuardar = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      if (!tenantId) throw new Error('No se pudo determinar el consultorio (tenant) del paciente.')

      // 1. Asegurar que exista el expediente (anamnesis)
      let anId = anamnesisId
      if (!anId) {
        const { data: existingAnamnesis, error: lookupErr } = await supabase
          .from('anamnesis')
          .select('id')
          .eq('paciente_id', pacienteId)
          .maybeSingle()
        if (lookupErr) throw lookupErr

        if (existingAnamnesis?.id) {
          anId = existingAnamnesis.id
        } else {
          const { data: { user } } = await supabase.auth.getUser()
          if (!user) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.')
          const { data: created, error: createErr } = await supabase
            .from('anamnesis')
            .insert({ tenant_id: tenantId, paciente_id: pacienteId, nutricionista_id: user.id, status: 'activo' })
            .select('id')
            .single()
          if (createErr) throw createErr
          anId = created.id
        }
        onAnamnesisCreated?.(anId)
      }

      // 2. Leer último datos_extra para no sobrescribir notas rápidas del Resumen, y hacer upsert por anamnesis_id
      const { data: latestDp } = await supabase
        .from('datos_personales')
        .select('datos_extra')
        .eq('anamnesis_id', anId)
        .maybeSingle()
      const baseExtra = (latestDp?.datos_extra && typeof latestDp.datos_extra === 'object')
        ? latestDp.datos_extra
        : datosExtraRef.current

      const genero = normalizeGenero(generoDraft)
      const objetivo = parseFloat(pacienteData?.objetivo) || 1.0
      const nuevoExtra = {
        ...baseExtra,
        anamnesis: { ...form, objetivo, version: 1, guardado_en: new Date().toISOString() },
      }

      const { data: saved, error } = await supabase
        .from('datos_personales')
        .upsert(
          { anamnesis_id: anId, tenant_id: tenantId, genero, datos_extra: nuevoExtra },
          { onConflict: 'anamnesis_id' }
        )
        .select('genero, datos_extra')
        .single()
      if (error) throw error
      if (!saved) throw new Error('Supabase no confirmó el guardado (0 filas afectadas).')

      // 3. Confirmación real: lo que devolvió la BD es lo que queda en pantalla/estado global
      datosExtraRef.current = saved.datos_extra || nuevoExtra
      const generoGuardado = normalizeGenero(saved.genero)
      setGeneroDraft(generoGuardado)
      onGeneroSaved?.(generoGuardado)
      onActividadChange?.(form.nivelActividad)
      setSavedAt(new Date())
    } catch (err) {
      console.error('Error al guardar la anamnesis:', err)
      setSaveError(friendlyError(err))
    } finally {
      setSaving(false)
    }
  }

  const generoPendiente = normalizeGenero(pacienteData?.sexo) !== normalizeGenero(generoDraft)
  const edadTxt = pacienteData?.edad !== '--' && pacienteData?.edad != null ? `${pacienteData.edad} años` : 'Edad N/A'

  return (
    <div className="space-y-4 animate-in slide-in-from-bottom-2 fade-in duration-300 max-w-4xl mx-auto">

      {/* Estado de carga / error de rehidratación */}
      {loadingData && (
        <div className="flex items-center gap-2 text-sm text-slate-500 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando anamnesis guardada…
        </div>
      )}
      {loadError && (
        <div className="flex items-start justify-between gap-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>No se pudo cargar la anamnesis guardada. Por seguridad el guardado está bloqueado para no sobrescribir tus datos. {loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => setReloadKey(k => k + 1)}
            className="flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-900 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reintentar
          </button>
        </div>
      )}

      {/* Acordeón 0: Datos Base y Objetivo */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden p-6 mb-4">
        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Target className="w-5 h-5 text-teal-600" /> Datos Base y Objetivo
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Edad / Sexo</label>
            <div className="flex items-center gap-2">
              <span className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 font-medium whitespace-nowrap">
                {edadTxt}
              </span>
              <select
                value={normalizeGenero(generoDraft)}
                onChange={(e) => setGeneroDraft(e.target.value)}
                className="flex-1 min-w-0 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none transition-colors"
              >
                {GENERO_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            {generoPendiente && (
              <p className="text-[11px] text-amber-600 font-medium mt-1">
                Cambio sin guardar: se aplicará en toda la app al guardar la anamnesis.
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Peso / Altura Actual</label>
            <div className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-600 font-medium">
              {pacienteData?.peso || '--'} kg / {pacienteData?.altura || '--'} cm
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Objetivo del Paciente</label>
            <select
              value={pacienteData?.objetivo ?? 1.0}
              onChange={(e) => onObjetivoChange?.(parseFloat(e.target.value))}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none transition-colors"
            >
              {OBJETIVOS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Acordeón 1: Antecedentes Médicos */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <SectionHeader id="clinicos" iconBg="bg-teal-100 text-teal-600" icon={Activity} title="1. Antecedentes Clínicos y Patologías" isOpen={sections.clinicos} onToggle={toggleSection} />
        {sections.clinicos && (
          <div className="p-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-3">Patologías Diagnosticadas</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {PATOLOGIAS.map((item) => (
                  <label key={item} className="flex items-start gap-2 text-sm text-slate-600 cursor-pointer hover:text-teal-700">
                    <input
                      type="checkbox"
                      checked={form.patologias.includes(item)}
                      onChange={() => togglePatologia(item)}
                      className="mt-1 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                    />
                    <span className="leading-tight">{item}</span>
                  </label>
                ))}
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Otras Patologías</label>
                <input type="text" value={form.otrasPatologias} onChange={setField('otrasPatologias')} placeholder="Ej. Asma, Artritis..." className={inputCls} />
              </div>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Antecedentes Patológicos Familiares</label>
                <textarea rows="2" value={form.antecedentesFamiliares} onChange={setField('antecedentesFamiliares')} placeholder="Ej. Padre con Hipertensión, Madre con Diabetes..." className={`${inputCls} resize-none`} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Cirugías Previas</label>
                <input type="text" value={form.cirugiasPrevias} onChange={setField('cirugiasPrevias')} placeholder="Ej. Apendicectomía (2018), Bypass gástrico..." className={inputCls} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Medicamentos Actuales</label>
                <textarea rows="2" value={form.medicamentos} onChange={setField('medicamentos')} placeholder="Ej. Eutirox 50mcg, Metformina 850mg..." className={`${inputCls} resize-none`} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Suplementos y Vitaminas</label>
                <textarea rows="2" value={form.suplementos} onChange={setField('suplementos')} placeholder="Ej. Omega 3, Magnesio, Proteína Whey..." className={`${inputCls} resize-none`} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Acordeón 2: Estilo de Vida y Factores Psicosociales */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <SectionHeader id="estiloVida" iconBg="bg-blue-100 text-blue-600" icon={User} title="2. Estilo de Vida y Psicosocial" isOpen={sections.estiloVida} onToggle={toggleSection} />
        {sections.estiloVida && (
          <div className="p-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Nivel de Actividad Física</label>
              <select
                value={form.nivelActividad}
                onChange={(e) => {
                  const val = e.target.value
                  setForm(p => ({ ...p, nivelActividad: val }))
                  onActividadChange?.(val)
                }}
                className={inputCls}
              >
                <option>Sedentario (Casi sin ejercicio)</option>
                <option>Ligeramente Activo (1-3 días/sem)</option>
                <option>Moderadamente Activo (3-5 días/sem)</option>
                <option>Muy Activo (6-7 días o atletas)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Calidad de Sueño</label>
                <select value={form.calidadSueno} onChange={setField('calidadSueno')} className={inputCls}>
                  <option>Buena</option>
                  <option>Regular (intermitente)</option>
                  <option>Mala (insomnio)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Horas/noche</label>
                <input type="number" value={form.horasSueno} onChange={setField('horasSueno')} placeholder="Ej. 7" className={inputCls} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Consumo de Alcohol</label>
              <select value={form.alcohol} onChange={setField('alcohol')} className={inputCls}>
                <option>Nunca</option>
                <option>Ocasional (1-2 veces/mes)</option>
                <option>Frecuente (fines de semana)</option>
                <option>Diario</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Tabaquismo</label>
                <select value={form.tabaquismo} onChange={setField('tabaquismo')} className={inputCls}>
                  <option>No fumador</option>
                  <option>Ex-fumador</option>
                  <option>Fumador activo</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Estrés (1-10)</label>
                <input type="number" min="1" max="10" value={form.estres} onChange={setField('estres')} placeholder="Nivel" className={inputCls} />
              </div>
            </div>
            <div className="md:col-span-2 sm:col-span-2">
              <label className="block text-sm font-semibold text-slate-700 mb-2">Consumo de Café</label>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.tomaCafe}
                    onChange={(e) => setForm(p => ({ ...p, tomaCafe: e.target.checked }))}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer"
                  />
                  <span className="font-medium">Toma Café</span>
                </label>
                <div className="flex items-center gap-2">
                  <input type="number" min="0" value={form.tazasCafe} onChange={setField('tazasCafe')} placeholder="0" className="w-16 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none" />
                  <span className="text-sm text-slate-600">Tazas al día</span>
                </div>
                <div className="flex-1 w-full">
                  <input type="text" value={form.comoTomaCafe} onChange={setField('comoTomaCafe')} placeholder="¿Cómo lo toma? (Ej. con azúcar, leche entera...)" className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:ring-teal-500 focus:border-teal-500 outline-none transition-colors" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Acordeón 3: Hábitos y Conducta Alimentaria */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <SectionHeader id="alimentacion" iconBg="bg-amber-100 text-amber-600" icon={Scale} title="3. Hábitos y Conducta Alimentaria" isOpen={sections.alimentacion} onToggle={toggleSection} />
        {sections.alimentacion && (
          <div className="p-6 border-t border-slate-200 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Comidas al día</label>
                <select value={form.comidasDia} onChange={setField('comidasDia')} className={inputCls}>
                  <option>1-2 comidas</option>
                  <option>3 comidas</option>
                  <option>4-5 comidas (con snacks)</option>
                  <option>Más de 5</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Frec. Comidas fuera de casa</label>
                <select value={form.comidasFuera} onChange={setField('comidasFuera')} className={inputCls}>
                  <option>Casi nunca</option>
                  <option>1-2 veces por semana</option>
                  <option>Frecuentemente (3+ veces)</option>
                  <option>Todos los días</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Ayuno intermitente</label>
                <select value={form.ayunoIntermitente} onChange={setField('ayunoIntermitente')} className={inputCls}>
                  <option>No practica</option>
                  <option>Sí (12 horas)</option>
                  <option>Sí (14-16 horas)</option>
                  <option>Sí (Más de 16 horas)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Consumo Hídrico</label>
                <input type="text" value={form.consumoHidrico} onChange={setField('consumoHidrico')} placeholder="Ej. 1.5 Litros al día" className={inputCls} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Preferencias Alimentarias</label>
                <textarea rows="2" value={form.preferencias} onChange={setField('preferencias')} placeholder="Ej. Le encantan los lácteos, prefiere comida salada..." className={`${inputCls} resize-none`} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Rechazos / Alergias / Intolerancias</label>
                <textarea rows="2" value={form.rechazos} onChange={setField('rechazos')} placeholder="Ej. Alergia al maní, intolerancia a la lactosa, no le gusta el brócoli..." className={`${inputCls} resize-none`} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1 flex items-center gap-2">
                Ansiedad / Antojos
                <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">Conductual</span>
              </label>
              <textarea rows="2" value={form.ansiedad} onChange={setField('ansiedad')} placeholder="¿En qué horario suele tener atracones o antojos? ¿Dulce o salado?" className={`${inputCls} resize-none`} />
            </div>

            {/* Recordatorio 24 horas */}
            <div className="mt-6">
              <label className="block text-sm font-semibold text-slate-700 mb-3">Recordatorio de 24 horas</label>
              <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
                <table className="w-full text-left border-collapse text-sm bg-white">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                      <th className="px-4 py-3 font-semibold whitespace-nowrap w-48">Toma / Horario</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap min-w-[200px]">Alimentos y Preparación</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap min-w-[150px]">Cantidad / Porción Estimada</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap min-w-[200px]">Lugar / Observaciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {TOMAS_24H.map((toma) => (
                      <tr key={toma}>
                        <td className="px-4 py-2 align-top">
                          <div className="font-medium text-slate-800 mb-1">{toma}</div>
                          <input type="time" value={form.recordatorio24h[toma].hora} onChange={(e) => setToma(toma, 'hora', e.target.value)} className="w-full px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs focus:ring-teal-500 focus:border-teal-500 outline-none" />
                        </td>
                        <td className="px-4 py-2 align-top">
                          <textarea rows="2" value={form.recordatorio24h[toma].alimentos} onChange={(e) => setToma(toma, 'alimentos', e.target.value)} placeholder="Ej. Huevos revueltos..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-teal-500 focus:border-teal-500 outline-none resize-none" />
                        </td>
                        <td className="px-4 py-2 align-top">
                          <textarea rows="2" value={form.recordatorio24h[toma].cantidad} onChange={(e) => setToma(toma, 'cantidad', e.target.value)} placeholder="Ej. 2 unidades..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-teal-500 focus:border-teal-500 outline-none resize-none" />
                        </td>
                        <td className="px-4 py-2 align-top">
                          <textarea rows="2" value={form.recordatorio24h[toma].lugar} onChange={(e) => setToma(toma, 'lugar', e.target.value)} placeholder="En casa, con apuro..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-teal-500 focus:border-teal-500 outline-none resize-none" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Acción de Guardado con confirmación visible */}
      <div className="flex flex-col items-end gap-3 pt-4 pb-8">
        {saveError && (
          <div className="w-full flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span><strong>No se guardó la anamnesis.</strong> {saveError}</span>
          </div>
        )}
        {!saveError && savedAt && !saving && (
          <div className="w-full flex items-center gap-2 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Anamnesis guardada en Supabase — {savedAt.toLocaleString('es-ES')}</span>
          </div>
        )}
        <button
          type="button"
          onClick={handleGuardar}
          disabled={saving || loadingData || !!loadError}
          className="flex items-center gap-2 bg-teal-600 text-white px-8 py-3 rounded-xl font-semibold text-sm hover:bg-teal-700 shadow-sm shadow-teal-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Guardando…' : 'Guardar Anamnesis Completa'}
        </button>
      </div>
    </div>
  )
}
