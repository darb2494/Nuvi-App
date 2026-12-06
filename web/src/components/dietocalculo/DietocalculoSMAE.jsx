import { useState, useEffect, useMemo } from 'react'
import {
  Calculator, Layers, Utensils, FileCheck2, Save, RotateCcw, Download, Flame, Check
} from 'lucide-react'
import {
  EMPTY_EQUIVALENTES,
  EMPTY_LOCKS,
  TIEMPOS_COMIDA,
  calcularMetasDietosintetico,
  calcularTotalesEquivalentes,
  calcularAdecuacion,
  calcularEquivalentesAutomatico,
  autoDistribuirComidas,
  safeNum,
} from './smaeData'
import TabCalculos from './TabCalculos'
import TabDietocalculo from './TabDietocalculo'
import TabDistribucion from './TabDistribucion'
import TabVistaPrevia from './TabVistaPrevia'

const ACTIVE_STORAGE_KEY = 'nuvi_dietocalculo_beta_active'
const DRAFTS_STORAGE_KEY = 'nuvi_dietocalculo_beta_drafts'

const buildDefaultState = (initialPatient = null) => ({
  calcState: {
    sexo:            initialPatient?.sexo || 'femenino',
    edad:            initialPatient?.edad || 28,
    peso:            initialPatient?.peso || 65,
    talla:           initialPatient?.talla || 165,
    factorActividad: 1.55,
    formula:         'mifflin',
    modoAjuste:      'porcentaje',
    ajustePct:       0,
    ajusteKcal:      0,
    kcalManual:      2000,
  },
  kcalMeta:     2000,
  macroPcts:    { hco: 55, lip: 25, pro: 20 },
  equivalentes: { ...EMPTY_EQUIVALENTES },
  locks:        { ...EMPTY_LOCKS },
  activeMeals:  TIEMPOS_COMIDA.filter(t => t.defaultActive).map(t => t.key),
  distribucionComidas: {},
})

function loadActiveState(initialPatient) {
  const def = buildDefaultState(initialPatient)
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

export default function DietocalculoSMAE({ initialPatient = null }) {
  const [activeTab, setActiveTab]   = useState('calculos')
  const [state, setState]           = useState(() => loadActiveState(initialPatient))
  const [borradores, setBorradores] = useState(() => loadDrafts())
  const [toastMsg, setToastMsg]     = useState(null)

  // Auto-guardado del borrador de trabajo en localStorage
  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(state))
    } catch { /* fallback silencioso */ }
  }, [state])

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(borradores))
    } catch { /* fallback silencioso */ }
  }, [borradores])

  const notify = (msg) => {
    setToastMsg(msg)
    setTimeout(() => setToastMsg(null), 2600)
  }

  // Derivados globales
  const pesoRef = state.calcState?.formula === 'manual'
    ? safeNum(state.calcState?.peso, 0)
    : safeNum(state.calcState?.peso, 0)

  const metas = useMemo(
    () => calcularMetasDietosintetico(state.kcalMeta, state.macroPcts, pesoRef),
    [state.kcalMeta, state.macroPcts, pesoRef]
  )

  const totalesEq = useMemo(
    () => calcularTotalesEquivalentes(state.equivalentes),
    [state.equivalentes]
  )

  const adecGlobal = calcularAdecuacion(totalesEq.kcal, metas.kcal)

  // Handlers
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
    const def = buildDefaultState(initialPatient)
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
    setState(buildDefaultState(initialPatient))
    notify('Sandbox reiniciado')
  }

  const tabs = [
    { id: 'calculos',     label: '1. Cálculos',                 icon: Calculator },
    { id: 'dietocalculo', label: '2. Dietocálculo SMAE',        icon: Layers     },
    { id: 'distribucion', label: '3. Distribución por Comidas', icon: Utensils   },
    { id: 'vistaprevia',  label: '4. Vista Previa y Borradores',icon: FileCheck2 },
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12 animate-in fade-in duration-300">
      {/* Aislamiento de impresión: al imprimir desde este sandbox oculta sidebar/header del layout */}
      <style>{`
        @media print {
          aside, header { display: none !important; }
          main { padding: 0 !important; overflow: visible !important; }
        }
      `}</style>

      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 text-sm font-medium print:hidden">
          <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ── Cabecera fija / Resumen rápido en vivo ────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sticky top-0 z-20 backdrop-blur-md bg-white/95 print:hidden">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">

          {/* Título + Badge Beta + Chips en vivo */}
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  Dietocálculo SMAE
                </h1>
                <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200">
                  Beta · Sandbox
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Entorno de prueba aislado · Guardado automático local
              </p>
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
            <button
              type="button"
              onClick={() => setActiveTab('vistaprevia')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
          </div>
        </div>

        {/* Pestañas de flujo (4 pasos) */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex overflow-x-auto gap-2">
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
        />
      )}
    </div>
  )
}
