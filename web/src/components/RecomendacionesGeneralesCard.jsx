import { useState, useEffect } from 'react'
import { FileText, Save, Loader2, Check, AlertCircle } from 'lucide-react'
import {
  fetchDossierAnexosPaciente,
  saveRecomendacionesGenerales,
} from '../lib/dossierAnexos'

/**
 * Tarjeta reutilizable para redactar y guardar las Recomendaciones Generales
 * del paciente (almacenadas en public.dossier_anexos_paciente).
 * Sincronizada entre DietocalculoSMAE.jsx y HistorialEvolucion.jsx.
 */
export default function RecomendacionesGeneralesCard({ pacienteId, tenantId = null, rows = 10, onSaved = null }) {
  const [texto, setTexto] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedOk, setSavedOk] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!pacienteId) {
      setTexto('')
      setError(null)
      setSavedOk(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    setSavedOk(false)

    fetchDossierAnexosPaciente(pacienteId)
      .then((anexos) => {
        if (cancelled) return
        setTexto(anexos.recomendaciones_generales || '')
      })
      .catch((err) => {
        if (cancelled) return
        console.error('Error al cargar recomendaciones generales:', err)
        setError(err?.message || 'No se pudieron cargar las recomendaciones guardadas.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [pacienteId])

  if (!pacienteId) return null

  const handleGuardar = async () => {
    setSaving(true)
    setError(null)
    setSavedOk(false)
    try {
      const saved = await saveRecomendacionesGenerales(pacienteId, tenantId, texto)
      setTexto(saved.recomendaciones_generales || '')
      onSaved?.(saved)
      setSavedOk(true)
      setTimeout(() => setSavedOk(false), 3500)
    } catch (err) {
      console.error('Error al guardar recomendaciones generales:', err)
      setError(err?.message || 'No se pudieron guardar las recomendaciones en Supabase.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-100 shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900">
              Recomendaciones Generales para el Paciente
            </h3>
            <p className="text-xs text-slate-500">
              Se imprimirá como la última página del Dossier PDF
            </p>
          </div>
        </div>
        {savedOk && (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-auto">
            <Check className="w-3.5 h-3.5" />
            Recomendaciones guardadas para el Dossier
          </span>
        )}
      </div>

      <div className="p-5 space-y-3">
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 py-6 justify-center">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            Cargando recomendaciones guardadas…
          </div>
        ) : (
          <textarea
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              if (savedOk) setSavedOk(false)
            }}
            rows={rows}
            placeholder="Escribe aquí pautas de hidratación, descanso, horarios, actividad física, suplementación o indicaciones clínicas generales para cerrar el Dossier del paciente…"
            className="w-full px-4 py-3 text-sm text-slate-800 bg-slate-50/70 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:bg-white transition-all resize-y leading-relaxed"
          />
        )}

        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-3.5 py-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-slate-400">
            {texto.trim().length > 0
              ? `${texto.trim().length} caracteres redactados · Disponible en Exportar Dossier`
              : 'Deja vacío si no deseas incluir esta hoja al final del Dossier'}
          </span>
          <button
            type="button"
            onClick={handleGuardar}
            disabled={saving || loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-sm transition-colors cursor-pointer self-end sm:self-auto"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Guardando...' : 'Guardar recomendaciones'}
          </button>
        </div>
      </div>
    </div>
  )
}
