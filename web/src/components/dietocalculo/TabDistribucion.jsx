import { Wand2, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import {
  SMAE_GRUPOS,
  TIEMPOS_COMIDA,
  roundHalf,
  round1,
  safeNum,
} from './smaeData'

export default function TabDistribucion({
  equivalentes,
  activeMeals,
  onToggleMeal,
  distribucionComidas,
  onChangeCelda,
  onAutoDistribuir,
}) {
  const gruposActivos = SMAE_GRUPOS.filter(g => safeNum(equivalentes?.[g.id], 0) > 0)
  const tiemposActivos = TIEMPOS_COMIDA.filter(t => activeMeals.includes(t.key))

  // Totales por tiempo de comida
  const totalesPorTiempo = Object.fromEntries(
    tiemposActivos.map(t => {
      const sum = gruposActivos.reduce(
        (acc, g) => {
          const val = safeNum(distribucionComidas?.[g.id]?.[t.key], 0)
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
    <div className="space-y-5">

      {/* ── Barra superior: Toggles de Tiempos de Comida + Auto-distribuir ── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-teal-600" /> Tiempos de Comida Activos
          </p>
          <div className="flex flex-wrap gap-2">
            {TIEMPOS_COMIDA.map(t => {
              const isOn = activeMeals.includes(t.key)
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onToggleMeal(t.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    isOn
                      ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {isOn ? '✓ ' : '+ '}{t.label}
                </button>
              )
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onAutoDistribuir}
          disabled={gruposActivos.length === 0 || tiemposActivos.length === 0}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
        >
          <Wand2 className="w-4 h-4" />
          Auto-distribuir
        </button>
      </div>

      {/* ── Matriz Interactiva ────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {gruposActivos.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <AlertCircle className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">Aún no hay equivalentes asignados</h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              Ve a la pestaña <b>2. Dietocálculo</b> y asigna equivalentes manualmente o usa <b>Calcular Automático</b> para distribuirlos aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 pl-5 pr-3">Grupo</th>
                  <th className="py-3 px-3 text-center">Total Diario (Eq)</th>
                  {tiemposActivos.map(t => (
                    <th key={t.key} className="py-3 px-2 text-center min-w-[105px]">
                      {t.label}
                    </th>
                  ))}
                  <th className="py-3 pl-3 pr-5 text-center">Por Asignar / Restante</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {gruposActivos.map(g => {
                  const totalDiario = roundHalf(equivalentes?.[g.id])
                  const asignado = round1(
                    tiemposActivos.reduce((s, t) => s + safeNum(distribucionComidas?.[g.id]?.[t.key], 0), 0)
                  )
                  const restante = round1(totalDiario - asignado)
                  const exacto   = Math.abs(restante) < 0.01
                  const excedido = restante < -0.01

                  return (
                    <tr key={g.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 pl-5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className={`w-1.5 h-6 rounded-full shrink-0 ${g.color}`} />
                          <span className="font-bold text-slate-800">{g.nombre}</span>
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-center font-black text-slate-900">
                        {totalDiario}
                      </td>

                      {tiemposActivos.map(t => {
                        const val = safeNum(distribucionComidas?.[g.id]?.[t.key], 0)
                        return (
                          <td key={t.key} className="py-2 px-2 text-center">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={val}
                              onChange={e => onChangeCelda(g.id, t.key, Math.max(0, roundHalf(e.target.value)))}
                              className={`w-16 text-center py-1.5 px-1 rounded-lg border text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 ${
                                val > 0 ? 'border-teal-300 bg-teal-50/40 text-teal-900' : 'border-slate-200 bg-white text-slate-400'
                              }`}
                            />
                          </td>
                        )
                      })}

                      <td className="py-2.5 pl-3 pr-5 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                            exacto
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : excedido
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {exacto && <CheckCircle2 className="w-3 h-3" />}
                          {exacto ? '0 (Listo)' : excedido ? `${restante} (Excedido)` : `+${restante} faltan`}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>

              {/* Totales por tiempo de comida */}
              <tfoot>
                <tr className="bg-slate-100 border-t-2 border-slate-200 font-bold text-slate-800">
                  <td colSpan={2} className="py-3 pl-5 pr-3 text-[11px] uppercase tracking-wider">
                    Totales por Comida
                  </td>
                  {tiemposActivos.map(t => {
                    const tot = totalesPorTiempo[t.key]
                    const pct = totalKcalDia > 0 ? round1((tot.kcal / totalKcalDia) * 100) : 0
                    return (
                      <td key={t.key} className="py-3 px-2 text-center align-top">
                        <div className="space-y-1">
                          <p className="text-sm font-black text-slate-900">{tot.kcal} kcal</p>
                          <p className="text-[10px] font-bold text-teal-700">{pct}% del día</p>
                          <div className="flex flex-col text-[10px] text-slate-600 font-semibold pt-0.5">
                            <span className="text-red-600">{tot.pro}g PRO</span>
                            <span className="text-amber-600">{tot.lip}g LIP</span>
                            <span className="text-teal-700">{tot.hco}g HCO</span>
                          </div>
                        </div>
                      </td>
                    )
                  })}
                  <td className="py-3 pl-3 pr-5 text-center text-[11px] text-slate-500">
                    {totalKcalDia} kcal distribuidas
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

    </div>
  )
}
