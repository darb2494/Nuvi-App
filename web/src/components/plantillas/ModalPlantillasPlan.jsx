import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  X, LayoutTemplate, Search, Plus, Trash2, Loader2, AlertCircle, Check, Flame, Utensils
} from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'

function cloneDeep(obj) {
  try {
    return JSON.parse(JSON.stringify(obj))
  } catch {
    return obj
  }
}

export default function ModalPlantillasPlan({
  isOpen,
  onClose,
  tenantId,
  menusActuales = [],
  bloquesActivosActuales = [],
  macrosConfigActual = null,
  kcalReferenciaActual = 0,
  totalItemsActual = 0,
  onLoadTemplate,
}) {
  const [tab, setTab] = useState('cargar') // cargar | guardar
  const [plantillas, setPlantillas] = useState([])
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState(null)

  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState(null)
  const [deletingId, setDeletingId] = useState(null)

  const fetchPlantillas = useCallback(async () => {
    if (!tenantId) return
    setLoading(true)
    setError(null)
    try {
      const { data, error: qErr } = await supabase
        .from('plantillas_planes')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false })
      if (qErr) throw qErr
      setPlantillas(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error cargando plantillas de planes:', err)
      setError(err?.message || 'No se pudieron cargar las plantillas.')
    } finally {
      setLoading(false)
    }
  }, [tenantId])

  useEffect(() => {
    if (isOpen) {
      setSavedMsg(null)
      setError(null)
      setQuery('')
      fetchPlantillas()
    }
  }, [isOpen, fetchPlantillas])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return plantillas
    return plantillas.filter((p) =>
      String(p.nombre || '').toLowerCase().includes(q) ||
      String(p.descripcion || '').toLowerCase().includes(q)
    )
  }, [plantillas, query])

  if (!isOpen) return null

  const handleGuardar = async (e) => {
    e.preventDefault()
    if (!tenantId) {
      setError('No se pudo identificar el consultorio.')
      return
    }
    if (!nombre.trim()) {
      setError('Escribe un nombre para la plantilla.')
      return
    }
    if (totalItemsActual === 0) {
      setError('Agrega al menos un alimento antes de guardar como plantilla.')
      return
    }

    setSaving(true)
    setError(null)
    setSavedMsg(null)
    try {
      const payload = {
        tenant_id: tenantId,
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        kcal_referencia: Math.round(Number(kcalReferenciaActual) || 0),
        bloques_activos: cloneDeep(bloquesActivosActuales),
        macros_config: macrosConfigActual ? cloneDeep(macrosConfigActual) : null,
        menus: cloneDeep(menusActuales),
      }
      const { error: insErr } = await supabase.from('plantillas_planes').insert([payload])
      if (insErr) throw insErr

      setNombre('')
      setDescripcion('')
      setSavedMsg('Plantilla guardada correctamente.')
      await fetchPlantillas()
      setTab('cargar')
    } catch (err) {
      console.error('Error guardando plantilla de plan:', err)
      setError(err?.message || 'No se pudo guardar la plantilla.')
    } finally {
      setSaving(false)
    }
  }

  const handleEliminar = async (plantilla) => {
    if (!window.confirm(`¿Eliminar la plantilla "${plantilla.nombre}"?`)) return
    setDeletingId(plantilla.id)
    setError(null)
    try {
      const { error: delErr } = await supabase
        .from('plantillas_planes')
        .delete()
        .eq('id', plantilla.id)
        .eq('tenant_id', tenantId)
      if (delErr) throw delErr
      setPlantillas((prev) => prev.filter((p) => p.id !== plantilla.id))
    } catch (err) {
      console.error('Error eliminando plantilla de plan:', err)
      setError(err?.message || 'No se pudo eliminar la plantilla.')
    } finally {
      setDeletingId(null)
    }
  }

  const handleAplicar = (plantilla) => {
    if (totalItemsActual > 0) {
      const ok = window.confirm(
        `Este paciente ya tiene ${totalItemsActual} alimento(s) en pantalla. ¿Reemplazar los menús actuales con la plantilla "${plantilla.nombre}"?\n\nNota: se conservarán el peso, talla, edad, sexo y calorías calculadas del paciente.`
      )
      if (!ok) return
    }
    onLoadTemplate?.(plantilla)
    onClose?.()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Plantillas de Planes</h2>
              <p className="text-xs text-slate-500">Reutiliza menús base sin sobrescribir los datos del paciente.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="px-6 pt-3 pb-2 border-b border-slate-100 flex gap-2">
          <button
            type="button"
            onClick={() => { setTab('cargar'); setError(null) }}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'cargar'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Cargar Plantilla ({plantillas.length})
          </button>
          <button
            type="button"
            onClick={() => { setTab('guardar'); setError(null); setSavedMsg(null) }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'guardar'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Guardar Plan Actual
          </button>
        </div>

        {/* Cuerpo */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {savedMsg && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-xs font-bold">
              <Check className="w-4 h-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          {tab === 'cargar' ? (
            <>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar plantilla por nombre…"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                />
              </div>

              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
                  Cargando plantillas…
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-300 rounded-2xl bg-slate-50/50">
                  <LayoutTemplate className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-600">
                    {query ? 'No hay plantillas que coincidan.' : 'Aún no tienes plantillas guardadas.'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Usa la pestaña &ldquo;Guardar Plan Actual&rdquo; para crear tu primera plantilla reutilizable.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filtered.map((p) => {
                    const menusCount = Array.isArray(p.menus) ? p.menus.length : 0
                    const kcal = Math.round(Number(p.kcal_referencia) || 0)
                    return (
                      <div
                        key={p.id}
                        className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-teal-200 hover:bg-teal-50/20 transition-colors"
                      >
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-slate-900 truncate">{p.nombre}</h4>
                          {p.descripcion && (
                            <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{p.descripcion}</p>
                          )}
                          <div className="flex flex-wrap items-center gap-2 mt-2">
                            {kcal > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                                <Flame className="w-3 h-3" /> {kcal.toLocaleString('es-ES')} kcal ref.
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                              <Utensils className="w-3 h-3" /> {menusCount} {menusCount === 1 ? 'menú' : 'menús'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleAplicar(p)}
                            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            Cargar en este paciente
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === p.id}
                            onClick={() => handleEliminar(p)}
                            className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                            title="Eliminar plantilla"
                          >
                            {deletingId === p.id
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Trash2 className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleGuardar} className="space-y-4">
              <div className="bg-teal-50/70 border border-teal-100 rounded-xl p-3.5 text-xs text-teal-800">
                Se guardará una copia limpia de <strong>{menusActuales.length}</strong>{' '}
                {menusActuales.length === 1 ? 'menú' : 'menús'} ({totalItemsActual} alimentos) con{' '}
                <strong>{Math.round(Number(kcalReferenciaActual) || 0).toLocaleString('es-ES')} kcal</strong> de referencia.
                No se incluye ningún dato personal del paciente.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nombre de la plantilla *</label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. 1500 kcal Déficit, 2200 kcal Masa Muscular…"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Descripción (opcional)</label>
                <textarea
                  rows={3}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Ej. Distribución de 4 comidas rica en fibra y proteínas magras."
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20 resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || totalItemsActual === 0}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  {saving ? 'Guardando…' : 'Guardar Plantilla'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
