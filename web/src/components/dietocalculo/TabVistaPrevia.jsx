import { useState } from 'react'
import { Copy, Check, Printer, Save, Trash2, FolderOpen, FileText, Plus, Database } from 'lucide-react'
import {
  SMAE_GRUPOS,
  TIEMPOS_COMIDA,
  calcularAdecuacion,
  round1,
  safeNum,
} from './smaeData'

export default function TabVistaPrevia({
  metas,
  totalesEq,
  equivalentes,
  activeMeals,
  distribucionComidas,
  borradores,
  onSaveDraft,
  onLoadDraft,
  onDeleteDraft,
  isExpedienteMode = false,
  pacienteNombre = '',
  controlNombre = '',
  fechaControlActivo = null,
  historialRegistros = [],
  registroActivoId = null,
  onSelectRegistro,
  onNuevoControl,
  onDeleteRegistro,
  onExportPDF,
}) {
  const [copiado, setCopiado]         = useState(false)
  const [copyError, setCopyError]     = useState(false)
  const [draftName, setDraftName]     = useState('')
  const [savedNotice, setSavedNotice] = useState(false)

  const gruposActivos  = SMAE_GRUPOS.filter(g => safeNum(equivalentes?.[g.id], 0) > 0)
  const tiemposActivos = TIEMPOS_COMIDA.filter(t => activeMeals.includes(t.key))

  const adecKcal = calcularAdecuacion(totalesEq.kcal, metas.kcal)
  const adecPro  = calcularAdecuacion(totalesEq.pro,  metas.pro.g)
  const adecLip  = calcularAdecuacion(totalesEq.lip,  metas.lip.g)
  const adecHco  = calcularAdecuacion(totalesEq.hco,  metas.hco.g)

  const fechaTexto = (fechaControlActivo ? new Date(fechaControlActivo) : new Date()).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  const handleCopiarWhatsApp = async () => {
    let txt = `📋 *PLAN DIETÉTICO SMAE${isExpedienteMode ? '' : ' (Nuvi Beta)'}*\n`
    if (isExpedienteMode && pacienteNombre) {
      txt += `👤 *Paciente:* ${pacienteNombre}\n`
    }
    if (isExpedienteMode && controlNombre) {
      txt += `🏷️ *Control:* ${controlNombre} (${fechaTexto})\n`
    }
    txt += `\n🔥 *Meta:* ${metas.kcal} kcal (${metas.hco.pct}% HCO · ${metas.lip.pct}% LIP · ${metas.pro.pct}% PRO)\n`
    txt += `🎯 *Aporte calculado:* ${totalesEq.kcal} kcal (${adecKcal.pct}%)\n`
    txt += `   • HCO: ${totalesEq.hco}g / ${metas.hco.g}g (${adecHco.pct}%)\n`
    txt += `   • LIP: ${totalesEq.lip}g / ${metas.lip.g}g (${adecLip.pct}%)\n`
    txt += `   • PRO: ${totalesEq.pro}g / ${metas.pro.g}g (${adecPro.pct}%)\n\n`

    txt += `🍽️ *Equivalentes Totales al Día:*\n`
    if (gruposActivos.length === 0) {
      txt += `   _(Sin equivalentes asignados)_\n`
    } else {
      gruposActivos.forEach(g => {
        txt += `   • ${g.nombre}: *${equivalentes[g.id]}* eq\n`
      })
    }

    if (gruposActivos.length > 0 && tiemposActivos.length > 0) {
      txt += `\n🕒 *Distribución por Tiempos de Comida:*\n`
      tiemposActivos.forEach(t => {
        const items = gruposActivos
          .map(g => ({ nombre: g.nombre, val: safeNum(distribucionComidas?.[g.id]?.[t.key], 0) }))
          .filter(x => x.val > 0)
        if (items.length === 0) return
        txt += `\n*${t.label}:*\n`
        items.forEach(x => {
          txt += `   - ${x.nombre}: ${x.val} eq\n`
        })
      })
    }

    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('Portapapeles no disponible')
      }
      await navigator.clipboard.writeText(txt)
      setCopyError(false)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch (err) {
      console.warn('No se pudo copiar resumen al portapapeles:', err)
      setCopiado(false)
      setCopyError(true)
      setTimeout(() => setCopyError(false), 3000)
    }
  }

  const handleSave = (e) => {
    e.preventDefault()
    onSaveDraft(draftName)
    setDraftName('')
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 2500)
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">

      {/* ── Columna Izquierda (8/12): Vista Previa Imprimible ──────────────── */}
      <div className="xl:col-span-8 space-y-5">

        {/* Barra de acciones de exportación */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Vista Previa de Consulta</h2>
            <p className="text-xs text-slate-500">Resumen listo para WhatsApp o impresión en PDF</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleCopiarWhatsApp}
              className={`flex items-center gap-2 px-4 py-2 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer ${
                copyError
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {copiado ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copyError ? 'Error al copiar' : copiado ? '¡Resumen Copiado!' : 'Copiar Resumen para WhatsApp'}
            </button>
            <button
              type="button"
              onClick={() => onExportPDF?.()}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Imprimir / Guardar PDF (Vista Previa)
            </button>
          </div>
        </div>

        {/* Hoja resumen imprimible */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 sm:p-8 space-y-6 print:shadow-none print:border-slate-300 print:p-4">

          {/* Cabecera del reporte */}
          <div className="flex items-center justify-between border-b-2 border-teal-600 pb-4 gap-4">
            <div>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Plan de Equivalentes SMAE
              </h1>
              <p className="text-xs text-teal-700 font-semibold mt-0.5">
                Nuvi · Dietocálculo & Cuadro Dietosintético
              </p>
              {isExpedienteMode && (pacienteNombre || controlNombre) && (
                <p className="text-xs text-slate-700 font-bold mt-1">
                  {pacienteNombre ? `Paciente: ${pacienteNombre}` : ''}
                  {pacienteNombre && controlNombre ? ' · ' : ''}
                  {controlNombre ? `Control: ${controlNombre}` : ''}
                </p>
              )}
            </div>
            <div className="text-right shrink-0">
              <p className="text-xs font-bold text-slate-700">{fechaTexto}</p>
              <p className="text-[11px] text-slate-400">Meta: {metas.kcal} kcal</p>
            </div>
          </div>

          {/* 1. Cuadro Dietosintético y Adecuación */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-3">
                Cuadro Dietosintético
              </h3>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-slate-900 pb-1 border-b border-slate-200">
                  <span>Calorías Totales Meta</span>
                  <span>{metas.kcal} kcal</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-teal-700 font-semibold">HCO ({metas.hco.pct}%)</span>
                  <span className="font-bold text-slate-800">{metas.hco.kcal} kcal · {metas.hco.g} g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-amber-600 font-semibold">LIP ({metas.lip.pct}%)</span>
                  <span className="font-bold text-slate-800">{metas.lip.kcal} kcal · {metas.lip.g} g</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-red-600 font-semibold">PRO ({metas.pro.pct}%)</span>
                  <span className="font-bold text-slate-800">{metas.pro.kcal} kcal · {metas.pro.g} g</span>
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:bg-white">
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-3">
                Adecuación Alcanzada
              </h3>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { label: 'Calorías', actual: `${totalesEq.kcal} kcal`, adec: adecKcal },
                  { label: 'PRO',      actual: `${totalesEq.pro} g`,    adec: adecPro },
                  { label: 'LIP',      actual: `${totalesEq.lip} g`,    adec: adecLip },
                  { label: 'HCO',      actual: `${totalesEq.hco} g`,    adec: adecHco },
                ].map(item => (
                  <div key={item.label} className="bg-white border border-slate-200 rounded-lg p-2.5 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 uppercase">{item.label}</p>
                      <p className="font-black text-slate-800">{item.actual}</p>
                    </div>
                    <span className="text-xs font-black text-teal-700">{item.adec.pct}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2. Equivalentes Totales */}
          <div>
            <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
              Resumen de Equivalentes Totales ({totalesEq.eq} eq)
            </h3>
            {gruposActivos.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No hay equivalentes asignados todavía.</p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                      <th className="py-2 px-3">Grupo</th>
                      <th className="py-2 px-2 text-center">Eq</th>
                      <th className="py-2 px-2 text-right">Kcal</th>
                      <th className="py-2 px-2 text-right">PRO</th>
                      <th className="py-2 px-2 text-right">LIP</th>
                      <th className="py-2 px-3 text-right">HCO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gruposActivos.map(g => {
                      const eq = equivalentes[g.id]
                      return (
                        <tr key={g.id}>
                          <td className="py-1.5 px-3 font-bold text-slate-800">{g.nombre}</td>
                          <td className="py-1.5 px-2 text-center font-black text-teal-700">{eq}</td>
                          <td className="py-1.5 px-2 text-right">{round1(eq * g.kcal)}</td>
                          <td className="py-1.5 px-2 text-right">{round1(eq * g.pro)}g</td>
                          <td className="py-1.5 px-2 text-right">{round1(eq * g.lip)}g</td>
                          <td className="py-1.5 px-3 text-right">{round1(eq * g.hco)}g</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 3. Tabla de Distribución por Tiempos de Comida */}
          {gruposActivos.length > 0 && tiemposActivos.length > 0 && (
            <div>
              <h3 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2">
                Distribución por Tiempos de Comida
              </h3>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-500 uppercase">
                      <th className="py-2 px-3">Grupo</th>
                      <th className="py-2 px-2 text-center">Total</th>
                      {tiemposActivos.map(t => (
                        <th key={t.key} className="py-2 px-2 text-center">{t.label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gruposActivos.map(g => (
                      <tr key={g.id}>
                        <td className="py-1.5 px-3 font-bold text-slate-800">{g.nombre}</td>
                        <td className="py-1.5 px-2 text-center font-black text-teal-700">{equivalentes[g.id]}</td>
                        {tiemposActivos.map(t => {
                          const v = safeNum(distribucionComidas?.[g.id]?.[t.key], 0)
                          return (
                            <td key={t.key} className="py-1.5 px-2 text-center font-semibold">
                              {v > 0 ? v : <span className="text-slate-300">—</span>}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Columna Derecha (4/12): Historial Supabase (Expediente) O Borradores localStorage (Sandbox) ── */}
      {isExpedienteMode ? (
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4 print:hidden">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Historial en Expediente</h3>
                <p className="text-[11px] text-slate-500">Controles SMAE guardados en Supabase</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onNuevoControl}
              className="px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nuevo
            </button>
          </div>

          {historialRegistros.length === 0 ? (
            <div className="p-5 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-400">
              Aún no hay dietocálculos SMAE guardados para este paciente. Usa el botón <b>Guardar en Expediente</b> arriba.
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {historialRegistros.map(reg => {
                const active = reg.id === registroActivoId
                const kcalReg = reg.dietosintetico?.kcalMeta ?? reg.dietosintetico?.metas?.kcal ?? '--'
                return (
                  <div
                    key={reg.id}
                    className={`p-3 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                      active ? 'border-teal-400 bg-teal-50/50' : 'border-slate-200 bg-slate-50/50 hover:bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{reg.nombre || 'Control SMAE'}</p>
                      <p className="text-[10px] text-slate-500">
                        {kcalReg} kcal · {new Date(reg.fecha_creacion).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectRegistro?.(reg.id)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer border ${
                          active
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'text-teal-700 bg-white hover:bg-teal-50 border-teal-200'
                        }`}
                      >
                        <FolderOpen className="w-3 h-3" /> {active ? 'Activo' : 'Abrir'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRegistro?.(reg)}
                        title="Eliminar control"
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-5 print:hidden">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Borradores Locales (Sandbox)</h3>
              <p className="text-[11px] text-slate-500">Guardados en tu navegador con localStorage</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-2.5">
            <label className="block text-xs font-semibold text-slate-700">Nombre de la prueba</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={draftName}
                onChange={e => setDraftName(e.target.value)}
                placeholder="Ej. Dieta 1800 Deportista"
                className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Guardar
              </button>
            </div>
            {savedNotice && (
              <p className="text-xs font-semibold text-emerald-700">✓ Borrador guardado localmente.</p>
            )}
          </form>

          <div className="space-y-2">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Borradores Guardados ({borradores.length})
            </p>
            {borradores.length === 0 ? (
              <div className="p-5 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-xs text-slate-400">
                Aún no has guardado borradores con nombre.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {borradores.map(b => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{b.nombre}</p>
                      <p className="text-[10px] text-slate-400">
                        {b.kcalMeta} kcal · {new Date(b.fecha).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLoadDraft(b)}
                        title="Cargar borrador"
                        className="px-2.5 py-1 text-[11px] font-bold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <FolderOpen className="w-3 h-3" /> Cargar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDraft(b.id)}
                        title="Eliminar borrador"
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  )
}
