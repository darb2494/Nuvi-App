import { Lock, Unlock, Minus, Plus, Sparkles, Eraser, CheckCircle2, AlertTriangle, Flame } from 'lucide-react'
import {
  SMAE_GRUPOS,
  MACRO_PRESETS,
  calcularAdecuacion,
  roundHalf,
  round1,
  safeNum,
} from './smaeData'

function semaforoBadgeCls(estado) {
  if (estado === 'verde')    return 'bg-emerald-100 text-emerald-800 border-emerald-200'
  if (estado === 'amarillo') return 'bg-amber-100 text-amber-800 border-amber-200'
  if (estado === 'rojo')     return 'bg-rose-100 text-rose-800 border-rose-200'
  return 'bg-slate-100 text-slate-500 border-slate-200'
}

export default function TabDietocalculo({
  kcalMeta,
  onChangeKcalMeta,
  macroPcts,
  onChangeMacroPcts,
  metas,
  equivalentes,
  onChangeEquivalente,
  locks,
  onToggleLock,
  totalesEq,
  onCalcularAutomatico,
  onLimpiarEquivalentes,
}) {
  const pctValido = Math.abs(metas.totalPct - 100) < 0.05

  const adecKcal = calcularAdecuacion(totalesEq.kcal, metas.kcal)
  const adecPro  = calcularAdecuacion(totalesEq.pro,  metas.pro.g)
  const adecLip  = calcularAdecuacion(totalesEq.lip,  metas.lip.g)
  const adecHco  = calcularAdecuacion(totalesEq.hco,  metas.hco.g)

  const formatDiff = (d) => (d > 0 ? `+${d}` : String(d))

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">

      {/* ══════════════════════════════════════════════════════════════════════
          COLUMNA IZQUIERDA (7/12): BLOQUE B — CUADRO DE EQUIVALENTES SMAE
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Cuadro de Equivalentes SMAE</h2>
            <p className="text-xs text-slate-500">18 grupos estándar · Usa medios equivalentes (0.5) y candado para fijar al calcular.</p>
          </div>
          <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2.5 py-1 rounded-full">
            {totalesEq.eq} eq totales
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-2.5 pl-4 pr-2">Grupo</th>
                <th className="py-2.5 px-2 text-center">Equivalentes</th>
                <th className="py-2.5 px-2 text-center w-9" title="Fijar grupo">Lock</th>
                <th className="py-2.5 px-2 text-right">Kcal</th>
                <th className="py-2.5 px-2 text-right text-red-600">PRO</th>
                <th className="py-2.5 px-2 text-right text-amber-600">LIP</th>
                <th className="py-2.5 pl-2 pr-4 text-right text-teal-700">HCO</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {SMAE_GRUPOS.map((g) => {
                const eq     = safeNum(equivalentes?.[g.id], 0)
                const locked = !!locks?.[g.id]
                const active = eq > 0

                return (
                  <tr
                    key={g.id}
                    className={`transition-colors ${
                      locked ? 'bg-teal-50/40' : active ? 'bg-white hover:bg-slate-50/70' : 'bg-white hover:bg-slate-50/60'
                    }`}
                  >
                    {/* Grupo con barra de color sutil */}
                    <td className="py-2 pl-4 pr-2 relative">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-1.5 h-7 rounded-full shrink-0 ${g.color}`} />
                        <div className="min-w-0">
                          <p className={`font-bold leading-tight truncate ${active ? 'text-slate-900' : 'text-slate-700'}`}>
                            {g.nombre}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate">
                            {g.kcal} kcal · {g.pro}P / {g.lip}L / {g.hco}H
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Control numérico +/- step 0.5 */}
                    <td className="py-2 px-2">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onChangeEquivalente(g.id, roundHalf(eq - 0.5))}
                          disabled={eq <= 0}
                          className="w-6 h-6 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                          title="-0.5"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={eq}
                          onChange={e => onChangeEquivalente(g.id, Math.max(0, roundHalf(e.target.value)))}
                          className={`w-14 text-center py-1 px-1 rounded-md border text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 ${
                            active ? 'border-teal-300 bg-teal-50/40 text-teal-900' : 'border-slate-200 bg-white text-slate-500'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => onChangeEquivalente(g.id, roundHalf(eq + 0.5))}
                          className="w-6 h-6 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
                          title="+0.5"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>

                    {/* Candado */}
                    <td className="py-2 px-2 text-center">
                      <button
                        type="button"
                        onClick={() => onToggleLock(g.id)}
                        title={locked ? 'Desbloquear grupo' : 'Fijar grupo para Cálculo Automático'}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                          locked
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                            : 'bg-white text-slate-400 border-slate-200 hover:text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                    </td>

                    {/* Columnas calculadas (guiones si Eq === 0) */}
                    <td className="py-2 px-2 text-right font-bold text-slate-800 tabular-nums">
                      {active ? round1(eq * g.kcal) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2 px-2 text-right font-semibold text-red-600 tabular-nums">
                      {active ? round1(eq * g.pro) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2 px-2 text-right font-semibold text-amber-600 tabular-nums">
                      {active ? round1(eq * g.lip) : <span className="text-slate-300">—</span>}
                    </td>
                    <td className="py-2 pl-2 pr-4 text-right font-semibold text-teal-700 tabular-nums">
                      {active ? round1(eq * g.hco) : <span className="text-slate-300">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>

            {/* Fila de Totales + Fila % Adecuación */}
            <tfoot>
              <tr className="bg-slate-100 border-t-2 border-slate-200 font-black text-slate-900">
                <td className="py-2.5 pl-4 pr-2 uppercase text-[11px] tracking-wider">Totales</td>
                <td className="py-2.5 px-2 text-center text-teal-700">{totalesEq.eq} eq</td>
                <td className="py-2.5 px-2" />
                <td className="py-2.5 px-2 text-right tabular-nums">{totalesEq.kcal}</td>
                <td className="py-2.5 px-2 text-right text-red-700 tabular-nums">{totalesEq.pro}g</td>
                <td className="py-2.5 px-2 text-right text-amber-700 tabular-nums">{totalesEq.lip}g</td>
                <td className="py-2.5 pl-2 pr-4 text-right text-teal-800 tabular-nums">{totalesEq.hco}g</td>
              </tr>
              <tr className="bg-slate-50 border-t border-slate-200 font-bold">
                <td colSpan={3} className="py-2.5 pl-4 pr-2 text-[11px] text-slate-600 uppercase tracking-wider">
                  % Adecuación vs Meta
                </td>
                <td className="py-2.5 px-2 text-right">
                  <span className={`inline-block px-1.5 py-0.5 rounded border text-[11px] font-extrabold ${semaforoBadgeCls(adecKcal.estado)}`}>
                    {adecKcal.pct}%
                  </span>
                </td>
                <td className="py-2.5 px-2 text-right">
                  <span className={`inline-block px-1.5 py-0.5 rounded border text-[11px] font-extrabold ${semaforoBadgeCls(adecPro.estado)}`}>
                    {adecPro.pct}%
                  </span>
                </td>
                <td className="py-2.5 px-2 text-right">
                  <span className={`inline-block px-1.5 py-0.5 rounded border text-[11px] font-extrabold ${semaforoBadgeCls(adecLip.estado)}`}>
                    {adecLip.pct}%
                  </span>
                </td>
                <td className="py-2.5 pl-2 pr-4 text-right">
                  <span className={`inline-block px-1.5 py-0.5 rounded border text-[11px] font-extrabold ${semaforoBadgeCls(adecHco.estado)}`}>
                    {adecHco.pct}%
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          COLUMNA DERECHA (5/12): BLOQUES A (DIETOSINTÉTICO), C (SEMÁFORO), D (MOTOR)
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="xl:col-span-5 space-y-5">

        {/* BLOQUE A: CUADRO DIETOSINTÉTICO */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">Cuadro Dietosintético</h3>
              <p className="text-xs text-slate-500">Define calorías meta y distribución HCO / LIP / PRO</p>
            </div>
            <div className="flex items-center gap-1.5 bg-teal-50 border border-teal-200 rounded-xl px-3 py-1.5">
              <Flame className="w-4 h-4 text-orange-500 shrink-0" />
              <input
                type="number"
                min="400"
                max="8000"
                step="10"
                value={kcalMeta}
                onChange={e => onChangeKcalMeta(Math.max(0, safeNum(e.target.value, 0)))}
                className="w-20 text-right font-black text-base text-slate-900 bg-transparent outline-none"
              />
              <span className="text-xs font-bold text-teal-700">kcal</span>
            </div>
          </div>

          {/* Presets */}
          <div>
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Presets HCO - LIP - PRO
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MACRO_PRESETS.map(p => {
                const isSelected = macroPcts.hco === p.hco && macroPcts.lip === p.lip && macroPcts.pro === p.pro
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChangeMacroPcts({ hco: p.hco, lip: p.lip, pro: p.pro })}
                    title={p.desc}
                    className={`px-2 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {p.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Tabla editable HCO / LIP / PRO */}
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                  <th className="py-2 px-3">Macro</th>
                  <th className="py-2 px-2 text-center w-20">%</th>
                  <th className="py-2 px-2 text-right">Kcal</th>
                  <th className="py-2 px-3 text-right">Gramos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  { key: 'hco', label: 'HCO (4 kcal/g)', color: 'text-teal-700',  data: metas.hco },
                  { key: 'lip', label: 'LIP (9 kcal/g)', color: 'text-amber-600', data: metas.lip },
                  { key: 'pro', label: 'PRO (4 kcal/g)', color: 'text-red-600',   data: metas.pro },
                ].map(row => (
                  <tr key={row.key} className="hover:bg-slate-50/50">
                    <td className={`py-2.5 px-3 font-bold ${row.color}`}>{row.label}</td>
                    <td className="py-2 px-2 text-center">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={macroPcts[row.key]}
                        onChange={e => onChangeMacroPcts({ ...macroPcts, [row.key]: Math.max(0, safeNum(e.target.value, 0)) })}
                        className="w-16 text-center py-1 px-1.5 border border-slate-200 rounded-lg font-bold text-slate-800 bg-white focus:outline-none focus:border-teal-500"
                      />
                    </td>
                    <td className="py-2.5 px-2 text-right font-semibold text-slate-700 tabular-nums">
                      {row.data.kcal}
                    </td>
                    <td className="py-2.5 px-3 text-right font-black text-slate-900 tabular-nums">
                      {row.data.g} g
                      {row.data.gKg != null && (
                        <span className="block text-[10px] font-medium text-slate-400">
                          {row.data.gKg} g/kg
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className={`border-t-2 font-bold ${pctValido ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-700'}`}>
                  <td className="py-2 px-3 flex items-center gap-1.5">
                    {pctValido ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                    Total %
                  </td>
                  <td className="py-2 px-2 text-center font-black">{metas.totalPct}%</td>
                  <td colSpan={2} className="py-2 px-3 text-right text-[11px]">
                    {pctValido ? 'Distribución válida (100%)' : 'Debe sumar 100%'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* BLOQUE C: RESUMEN DE ADECUACIÓN (SEMÁFORO CLÍNICO) */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Resumen de Adecuación</h3>
            <span className="text-[10px] text-slate-400 font-semibold">Óptimo: 95% – 105%</span>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-xs text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                  <th className="py-2 px-3 text-left">Indicador</th>
                  <th className="py-2 px-2">Kcal</th>
                  <th className="py-2 px-2 text-red-600">PRO</th>
                  <th className="py-2 px-2 text-amber-600">LIP</th>
                  <th className="py-2 px-3 text-teal-700">HCO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                <tr>
                  <td className="py-2 px-3 text-left font-semibold text-slate-500">Meta</td>
                  <td className="py-2 px-2 font-bold text-slate-700">{metas.kcal}</td>
                  <td className="py-2 px-2 font-bold text-slate-700">{metas.pro.g}g</td>
                  <td className="py-2 px-2 font-bold text-slate-700">{metas.lip.g}g</td>
                  <td className="py-2 px-3 font-bold text-slate-700">{metas.hco.g}g</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-left font-semibold text-slate-500">Suma Actual</td>
                  <td className="py-2 px-2 font-black text-slate-900">{totalesEq.kcal}</td>
                  <td className="py-2 px-2 font-black text-slate-900">{totalesEq.pro}g</td>
                  <td className="py-2 px-2 font-black text-slate-900">{totalesEq.lip}g</td>
                  <td className="py-2 px-3 font-black text-slate-900">{totalesEq.hco}g</td>
                </tr>
                <tr>
                  <td className="py-2 px-3 text-left font-semibold text-slate-500">Diferencia</td>
                  <td className="py-2 px-2 font-semibold text-slate-600">{formatDiff(adecKcal.diff)}</td>
                  <td className="py-2 px-2 font-semibold text-slate-600">{formatDiff(adecPro.diff)}g</td>
                  <td className="py-2 px-2 font-semibold text-slate-600">{formatDiff(adecLip.diff)}g</td>
                  <td className="py-2 px-3 font-semibold text-slate-600">{formatDiff(adecHco.diff)}g</td>
                </tr>
                <tr className="bg-slate-50/70">
                  <td className="py-2.5 px-3 text-left font-bold text-slate-800">% Adecuación</td>
                  {[adecKcal, adecPro, adecLip, adecHco].map((a, idx) => (
                    <td key={idx} className={`py-2.5 ${idx === 3 ? 'px-3' : 'px-2'}`}>
                      <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-black ${semaforoBadgeCls(a.estado)}`}>
                        {a.pct}%
                      </span>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 pt-1">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" /> 95–105% Óptimo</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> 90–94.9% / 105.1–110% Ajustar</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" /> &lt;90% o &gt;110% Fuera</span>
          </div>
        </div>

        {/* BLOQUE D: MOTOR DE CÁLCULO AUTOMÁTICO */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Motor de Cálculo Automático</h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Propone equivalentes en múltiplos de <b>0.5</b> para lograr 95–105% en todos los macros, respetando los grupos que fijes con el candado 🔒.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              disabled={!pctValido || metas.kcal <= 0}
              onClick={onCalcularAutomatico}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              Calcular Automático
            </button>
            <button
              type="button"
              onClick={onLimpiarEquivalentes}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition-colors cursor-pointer"
            >
              <Eraser className="w-4 h-4 text-slate-400" />
              Limpiar Equivalentes
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
