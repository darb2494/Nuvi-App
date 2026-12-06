import { Calculator, ArrowRight, Flame, Activity, User, Scale } from 'lucide-react'
import { ACTIVITY_FACTORS, OBJETIVOS_AJUSTE, calcularRequerimientoEnergetico } from './smaeData'

export default function TabCalculos({ calcState, onChangeCalc, onEnviarAlDietocalculo }) {
  const { geb, getBase, getFinal } = calcularRequerimientoEnergetico(calcState)

  const handleField = (key, val) => {
    onChangeCalc({ ...calcState, [key]: val })
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

      {/* ── Columna Izquierda: Inputs Antropométricos y Fórmula ───────────── */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-6 space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <Calculator className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Cálculo de Requerimiento Energético</h2>
              <p className="text-xs text-slate-500">Calculador rápido independiente para pruebas clínicas SMAE</p>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-full">
            Paso 1 de 4
          </span>
        </div>

        {/* Selector de Fórmula */}
        <div>
          <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-2">
            Fórmula de Cálculo
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: 'mifflin', label: 'Mifflin-St Jeor', sub: 'Estándar clínico actual' },
              { id: 'harris',  label: 'Harris-Benedict', sub: 'Fórmula clásica' },
              { id: 'manual',  label: 'Ingreso Manual',  sub: 'Calorías meta directas' },
            ].map(f => {
              const active = calcState.formula === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => handleField('formula', f.id)}
                  className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-teal-50 border-teal-500 ring-2 ring-teal-500/15'
                      : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <p className={`text-sm font-bold ${active ? 'text-teal-800' : 'text-slate-800'}`}>{f.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{f.sub}</p>
                </button>
              )
            })}
          </div>
        </div>

        {calcState.formula === 'manual' ? (
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Calorías Meta Directas (kcal/día)
                </label>
                <input
                  type="number"
                  min="400"
                  max="8000"
                  step="10"
                  value={calcState.kcalManual}
                  onChange={e => handleField('kcalManual', e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-base font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Peso de referencia opcional (kg)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={calcState.peso}
                  onChange={e => handleField('peso', e.target.value)}
                  placeholder="Ej. 70 (para calcular g/kg en Pestaña 2)"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Datos base */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <User className="w-3.5 h-3.5 text-slate-400" /> Sexo
                </label>
                <select
                  value={calcState.sexo}
                  onChange={e => handleField('sexo', e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                >
                  <option value="masculino">Masculino</option>
                  <option value="femenino">Femenino</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Edad (años)</label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={calcState.edad}
                  onChange={e => handleField('edad', e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-slate-400" /> Peso (kg)
                </label>
                <input
                  type="number"
                  min="1"
                  max="350"
                  step="0.1"
                  value={calcState.peso}
                  onChange={e => handleField('peso', e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Talla (cm)</label>
                <input
                  type="number"
                  min="40"
                  max="250"
                  step="0.5"
                  value={calcState.talla}
                  onChange={e => handleField('talla', e.target.value)}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                />
              </div>
            </div>

            {/* Factor de Actividad + Objetivo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-teal-600" /> Factor de Actividad Física
                </label>
                <select
                  value={calcState.factorActividad}
                  onChange={e => handleField('factorActividad', parseFloat(e.target.value))}
                  className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                >
                  {ACTIVITY_FACTORS.map(af => (
                    <option key={af.value} value={af.value}>{af.label} ({af.desc})</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-600">Objetivo / Ajuste Calórico</label>
                  <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => handleField('modoAjuste', 'porcentaje')}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${calcState.modoAjuste === 'porcentaje' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}
                    >
                      %
                    </button>
                    <button
                      type="button"
                      onClick={() => handleField('modoAjuste', 'kcal')}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${calcState.modoAjuste === 'kcal' ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-500'}`}
                    >
                      kcal
                    </button>
                  </div>
                </div>

                {calcState.modoAjuste === 'porcentaje' ? (
                  <select
                    value={calcState.ajustePct}
                    onChange={e => handleField('ajustePct', parseFloat(e.target.value))}
                    className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                  >
                    {OBJETIVOS_AJUSTE.map(obj => (
                      <option key={obj.pct} value={obj.pct}>{obj.label}</option>
                    ))}
                  </select>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="50"
                      value={calcState.ajusteKcal}
                      onChange={e => handleField('ajusteKcal', e.target.value)}
                      placeholder="Ej. -500 o +300"
                      className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                    />
                    <span className="text-xs font-semibold text-slate-500 shrink-0">kcal</span>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* ── Columna Derecha: Resultados GEB / GET y CTA ───────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" /> Resultado Energético
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-bold text-slate-500 uppercase">GEB (Basal)</p>
              <p className="text-2xl font-black text-slate-900 mt-1">{geb.toLocaleString()}</p>
              <p className="text-[11px] text-slate-400">kcal / día</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-bold text-slate-500 uppercase">GET Sin Ajuste</p>
              <p className="text-2xl font-black text-slate-700 mt-1">{getBase.toLocaleString()}</p>
              <p className="text-[11px] text-slate-400">kcal / día</p>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-100">
              GET / Calorías Meta Final
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-4xl font-black tracking-tight">{getFinal.toLocaleString()}</span>
              <span className="text-sm font-semibold text-teal-100">kcal / día</span>
            </div>
            {calcState.formula !== 'manual' && (
              <p className="text-xs text-teal-50 mt-2">
                {calcState.modoAjuste === 'porcentaje'
                  ? `Ajuste aplicado: ${calcState.ajustePct > 0 ? `+${calcState.ajustePct}` : calcState.ajustePct}%`
                  : `Ajuste aplicado: ${calcState.ajusteKcal > 0 ? `+${calcState.ajusteKcal}` : calcState.ajusteKcal} kcal`}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={getFinal <= 0}
            onClick={() => onEnviarAlDietocalculo(getFinal)}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            Enviar Calorías al Dietocálculo
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-[11px] text-slate-400 text-center">
            También puedes editar las calorías meta directamente en la Pestaña 2.
          </p>
        </div>
      </div>

    </div>
  )
}
