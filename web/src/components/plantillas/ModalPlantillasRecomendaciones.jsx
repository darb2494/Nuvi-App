import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  X, FileText, Search, Plus, Trash2, Loader2, AlertCircle, Check, Eye
} from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import { sanitizeRichTextHtml, getRichTextPlainText } from '../../lib/richTextSanitizer'

const CATEGORIAS = ['General', 'Pérdida de Grasa', 'Patologías', 'Deporte', 'Digestivo', 'Otro']

export default function ModalPlantillasRecomendaciones({
  isOpen,
  mode = 'cargar', // 'cargar' | 'guardar'
  onClose,
  tenantId,
  contenidoActualHtml = '',
  onApplyTemplate,
}) {
  const [tab, setTab] = useState(mode)
  const [plantillas, setPlantillas] = useState([])
  const [loading, setLoading] = useState(false)
  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState('Todas')
  const [error, setError] = useState(null)

  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState('General')
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [previewItem, setPreviewItem] = useState(null)
  const [pendingApply, setPendingApply] = useState(null)

  const fetchPlantillas = useCallback(async () => {
    if (!tenantId) return
    setLoading(true)
    setError(null)
    try {
      const { data, error: qErr } = await supabase
        .from('plantillas_recomendaciones')
        .select('*')
        .eq('tenant_id', tenantId)
        .order('created_at', { ascending: false })
      if (qErr) throw qErr
      setPlantillas(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Error cargando plantillas de recomendaciones:', err)
      setError(err?.message || 'No se pudieron cargar las plantillas.')
    } finally {
      setLoading(false)
    }
  }, [tenantId])

  useEffect(() => {
    if (isOpen) {
      setTab(mode)
      setQuery('')
      setCatFilter('Todas')
      setError(null)
      setSavedMsg(null)
      setPreviewItem(null)
      setPendingApply(null)
      fetchPlantillas()
    }
  }, [isOpen, mode, fetchPlantillas])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return plantillas.filter((p) => {
      const matchCat = catFilter === 'Todas' || (p.categoria || 'General') === catFilter
      const matchQ = !q ||
        String(p.titulo || '').toLowerCase().includes(q) ||
        getRichTextPlainText(p.contenido_html || '').toLowerCase().includes(q)
      return matchCat && matchQ
    })
  }, [plantillas, query, catFilter])

  if (!isOpen) return null

  const hasCurrentText = getRichTextPlainText(contenidoActualHtml || '').length > 0

  const handleGuardar = async (e) => {
    e.preventDefault()
    if (!tenantId) {
      setError('No se pudo identificar el consultorio.')
      return
    }
    if (!titulo.trim()) {
      setError('Escribe un título para la plantilla.')
      return
    }
    const cleanHtml = sanitizeRichTextHtml(contenidoActualHtml || '')
    if (getRichTextPlainText(cleanHtml).length === 0) {
      setError('El editor está vacío. Escribe recomendaciones antes de guardar como plantilla.')
      return
    }

    setSaving(true)
    setError(null)
    setSavedMsg(null)
    try {
      const { error: insErr } = await supabase.from('plantillas_recomendaciones').insert([{
        tenant_id: tenantId,
        titulo: titulo.trim(),
        categoria,
        contenido_html: cleanHtml,
      }])
      if (insErr) throw insErr

      setTitulo('')
      setSavedMsg('Plantilla de recomendaciones guardada.')
      await fetchPlantillas()
      setTab('cargar')
    } catch (err) {
      console.error('Error guardando plantilla de recomendaciones:', err)
      setError(err?.message || 'No se pudo guardar la plantilla.')
    } finally {
      setSaving(false)
    }
  }

  const handleEliminar = async (item) => {
    if (!window.confirm(`¿Eliminar la plantilla "${item.titulo}"?`)) return
    setDeletingId(item.id)
    setError(null)
    try {
      const { error: delErr } = await supabase
        .from('plantillas_recomendaciones')
        .delete()
        .eq('id', item.id)
        .eq('tenant_id', tenantId)
      if (delErr) throw delErr
      setPlantillas((prev) => prev.filter((p) => p.id !== item.id))
      if (previewItem?.id === item.id) setPreviewItem(null)
    } catch (err) {
      console.error('Error eliminando plantilla de recomendaciones:', err)
      setError(err?.message || 'No se pudo eliminar la plantilla.')
    } finally {
      setDeletingId(null)
    }
  }

  const handleClickAplicar = (item) => {
    if (hasCurrentText) {
      setPendingApply(item)
      return
    }
    onApplyTemplate?.(sanitizeRichTextHtml(item.contenido_html || ''), 'replace')
    onClose?.()
  }

  const confirmApply = (strategy) => {
    if (!pendingApply) return
    onApplyTemplate?.(sanitizeRichTextHtml(pendingApply.contenido_html || ''), strategy)
    setPendingApply(null)
    onClose?.()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-900">Plantillas de Recomendaciones</h2>
              <p className="text-xs text-slate-500">Guarda y reutiliza textos con formato y emojis.</p>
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
              tab === 'cargar' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Cargar Plantilla ({plantillas.length})
          </button>
          <button
            type="button"
            onClick={() => { setTab('guardar'); setError(null); setSavedMsg(null) }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'guardar' ? 'bg-teal-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Guardar Texto Actual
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

          {pendingApply && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3">
              <p className="text-xs font-bold text-amber-900">
                El editor ya tiene texto para este paciente. ¿Cómo deseas aplicar &ldquo;{pendingApply.titulo}&rdquo;?
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => confirmApply('append')}
                  className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Añadir al final
                </button>
                <button
                  type="button"
                  onClick={() => confirmApply('replace')}
                  className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                >
                  Reemplazar texto actual
                </button>
                <button
                  type="button"
                  onClick={() => setPendingApply(null)}
                  className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {tab === 'cargar' ? (
            <>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por título o contenido…"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                  />
                </div>
                <select
                  value={catFilter}
                  onChange={(e) => setCatFilter(e.target.value)}
                  className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 outline-none focus:border-teal-500"
                >
                  <option value="Todas">Todas</option>
                  {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              {loading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-teal-600" />
                  Cargando plantillas…
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-300 rounded-2xl bg-slate-50/50">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-600">
                    {query || catFilter !== 'Todas' ? 'Sin resultados para este filtro.' : 'Aún no tienes plantillas guardadas.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filtered.map((item) => {
                    const isPreview = previewItem?.id === item.id
                    return (
                      <div key={item.id} className="rounded-xl border border-slate-200 overflow-hidden">
                        <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900 truncate">{item.titulo}</h4>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                                {item.categoria || 'General'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 truncate mt-1">
                              {getRichTextPlainText(item.contenido_html || '').slice(0, 120)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => setPreviewItem(isPreview ? null : item)}
                              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50 cursor-pointer"
                              title="Vista previa"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleClickAplicar(item)}
                              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                            >
                              Aplicar
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleEliminar(item)}
                              className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                              title="Eliminar plantilla"
                            >
                              {deletingId === item.id
                                ? <Loader2 className="w-4 h-4 animate-spin" />
                                : <Trash2 className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isPreview && (
                          <div
                            className="px-4 py-3 bg-slate-50 border-t border-slate-100 text-xs text-slate-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
                            dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(item.contenido_html || '') }}
                          />
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleGuardar} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Título de la plantilla *</label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej. Pautas Resistencia a la Insulina, Hidratación y Sueño…"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Categoría</label>
                <select
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:border-teal-500"
                >
                  {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>

              <div>
                <p className="text-xs font-bold text-slate-700 mb-1">Vista previa del texto que se guardará</p>
                {hasCurrentText ? (
                  <div
                    className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
                    dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(contenidoActualHtml) }}
                  />
                ) : (
                  <p className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-xl p-3">
                    El editor está vacío. Escribe recomendaciones antes de guardar una plantilla.
                  </p>
                )}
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
                  disabled={saving || !hasCurrentText}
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
