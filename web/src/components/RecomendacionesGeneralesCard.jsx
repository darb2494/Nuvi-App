import { useState, useEffect, useRef, useCallback } from 'react'
import {
  FileText, Save, Loader2, Check, AlertCircle,
  Bold, Italic, Underline, List, ListOrdered, Smile, RemoveFormatting,
  LayoutTemplate, BookmarkPlus
} from 'lucide-react'
import ModalPlantillasRecomendaciones from './plantillas/ModalPlantillasRecomendaciones'
import {
  fetchDossierAnexosPaciente,
  saveRecomendacionesGenerales,
} from '../lib/dossierAnexos'
import {
  normalizeLegacyPlainTextToHtml,
  sanitizeRichTextHtml,
  getRichTextPlainText,
} from '../lib/richTextSanitizer'

const NUTRI_EMOJIS = [
  '💧', '🥗', '🍎', '🥑', '🥦',
  '🍗', '🥚', '🌾', '⏰', '✅',
  '⚠️', '❌', '💡', '📌', '🏃‍♀️',
  '😴', '💚', '⭐', '🔥', '🥤',
]

/**
 * Tarjeta reutilizable para redactar y guardar las Recomendaciones Generales
 * del paciente (almacenadas en public.dossier_anexos_paciente) con editor visual enriquecido.
 */
export default function RecomendacionesGeneralesCard({ pacienteId, tenantId = null, onSaved = null }) {
  const [htmlContent, setHtmlContent] = useState('')
  const [plainLength, setPlainLength] = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedOk, setSavedOk] = useState(false)
  const [error, setError] = useState(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [plantillasModal, setPlantillasModal] = useState({ open: false, mode: 'cargar' })
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    unorderedList: false,
    orderedList: false,
  })

  const editorRef = useRef(null)
  const emojiPopoverRef = useRef(null)
  const savedRangeRef = useRef(null)
  const latestHtmlRef = useRef('')

  const setEditorHtmlDirect = useCallback((html) => {
    const normalized = normalizeLegacyPlainTextToHtml(html || '')
    latestHtmlRef.current = normalized
    setHtmlContent(normalized)
    setPlainLength(getRichTextPlainText(normalized).length)
    if (editorRef.current) {
      editorRef.current.innerHTML = normalized
    }
  }, [])

  const updateToolbarState = useCallback(() => {
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        unorderedList: document.queryCommandState('insertUnorderedList'),
        orderedList: document.queryCommandState('insertOrderedList'),
      })
    } catch {
      // ignore in environments without command state
    }
  }, [])

  const saveSelectionRange = useCallback(() => {
    const sel = window.getSelection()
    if (!sel || sel.rangeCount === 0 || !editorRef.current) return
    const range = sel.getRangeAt(0)
    if (editorRef.current.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange()
    }
    updateToolbarState()
  }, [updateToolbarState])

  const syncFromEditorDom = useCallback(() => {
    if (!editorRef.current) return
    const rawHtml = editorRef.current.innerHTML
    const plain = getRichTextPlainText(rawHtml)
    latestHtmlRef.current = plain.length > 0 ? rawHtml : ''
    setHtmlContent(latestHtmlRef.current)
    setPlainLength(plain.length)
    if (savedOk) setSavedOk(false)
    saveSelectionRange()
  }, [savedOk, saveSelectionRange])

  useEffect(() => {
    if (!pacienteId) {
      setEditorHtmlDirect('')
      setError(null)
      setSavedOk(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError(null)
    setSavedOk(false)
    savedRangeRef.current = null

    fetchDossierAnexosPaciente(pacienteId)
      .then((anexos) => {
        if (cancelled) return
        setEditorHtmlDirect(anexos.recomendaciones_generales || '')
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
  }, [pacienteId, setEditorHtmlDirect])

  // Reaplicar HTML cuando termine de cargar y se monte editorRef
  useEffect(() => {
    if (!loading && editorRef.current && editorRef.current.innerHTML !== latestHtmlRef.current) {
      editorRef.current.innerHTML = latestHtmlRef.current
    }
  }, [loading])

  // Cerrar popover de emojis al hacer clic fuera
  useEffect(() => {
    if (!emojiOpen) return
    const handleOutside = (e) => {
      if (emojiPopoverRef.current && !emojiPopoverRef.current.contains(e.target)) {
        setEmojiOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [emojiOpen])

  if (!pacienteId) return null

  const focusAndRestoreRange = () => {
    if (!editorRef.current) return
    editorRef.current.focus()
    const sel = window.getSelection()
    if (!sel) return
    if (savedRangeRef.current && editorRef.current.contains(savedRangeRef.current.commonAncestorContainer)) {
      sel.removeAllRanges()
      sel.addRange(savedRangeRef.current)
    } else if (sel.rangeCount === 0 || !editorRef.current.contains(sel.anchorNode)) {
      const range = document.createRange()
      range.selectNodeContents(editorRef.current)
      range.collapse(false)
      sel.removeAllRanges()
      sel.addRange(range)
    }
  }

  const execFormat = (command) => {
    focusAndRestoreRange()
    try {
      document.execCommand(command, false, null)
    } catch (err) {
      console.warn('Error ejecutando comando de edición:', command, err)
    }
    syncFromEditorDom()
  }

  const handleClearFormatting = () => {
    focusAndRestoreRange()
    try {
      document.execCommand('removeFormat', false, null)
      if (document.queryCommandState('insertUnorderedList')) {
        document.execCommand('insertUnorderedList', false, null)
      }
      if (document.queryCommandState('insertOrderedList')) {
        document.execCommand('insertOrderedList', false, null)
      }
    } catch (err) {
      console.warn('No se pudo limpiar el formato:', err)
    }
    syncFromEditorDom()
  }

  const handleInsertEmoji = (emoji) => {
    focusAndRestoreRange()
    let inserted = false
    try {
      inserted = document.execCommand('insertText', false, emoji)
    } catch {
      inserted = false
    }

    if (!inserted && editorRef.current) {
      const sel = window.getSelection()
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0)
        range.deleteContents()
        const textNode = document.createTextNode(emoji)
        range.insertNode(textNode)
        range.setStartAfter(textNode)
        range.collapse(true)
        sel.removeAllRanges()
        sel.addRange(range)
      }
    }

    setEmojiOpen(false)
    syncFromEditorDom()
  }

  const handlePaste = (e) => {
    const pastedHtml = e.clipboardData?.getData('text/html')
    const pastedText = e.clipboardData?.getData('text/plain')
    if (!pastedHtml && !pastedText) return

    e.preventDefault()
    const cleanHtml = pastedHtml
      ? sanitizeRichTextHtml(pastedHtml)
      : normalizeLegacyPlainTextToHtml(pastedText)

    try {
      document.execCommand('insertHTML', false, cleanHtml)
    } catch {
      document.execCommand('insertText', false, pastedText || '')
    }
    syncFromEditorDom()
  }

  const handleGuardar = async () => {
    setSaving(true)
    setError(null)
    setSavedOk(false)
    try {
      const rawCurrent = editorRef.current ? editorRef.current.innerHTML : htmlContent
      const sanitizedToSave = sanitizeRichTextHtml(rawCurrent)
      const saved = await saveRecomendacionesGenerales(pacienteId, tenantId, sanitizedToSave)
      setEditorHtmlDirect(saved.recomendaciones_generales || sanitizedToSave)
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

  const toolbarButtons = [
    { id: 'bold', icon: Bold, label: 'Negrita', active: activeFormats.bold, onClick: () => execFormat('bold') },
    { id: 'italic', icon: Italic, label: 'Cursiva', active: activeFormats.italic, onClick: () => execFormat('italic') },
    { id: 'underline', icon: Underline, label: 'Subrayado', active: activeFormats.underline, onClick: () => execFormat('underline') },
    { type: 'divider', id: 'div-1' },
    { id: 'ul', icon: List, label: 'Lista con viñetas', active: activeFormats.unorderedList, onClick: () => execFormat('insertUnorderedList') },
    { id: 'ol', icon: ListOrdered, label: 'Lista numerada', active: activeFormats.orderedList, onClick: () => execFormat('insertOrderedList') },
  ]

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
        <div className="flex flex-wrap items-center gap-2">
          {savedOk && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <Check className="w-3.5 h-3.5" />
              Recomendaciones guardadas para el Dossier
            </span>
          )}
          <button
            type="button"
            disabled={!tenantId || loading}
            onClick={() => setPlantillasModal({ open: true, mode: 'cargar' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-teal-600" />
            Cargar plantilla
          </button>
          <button
            type="button"
            disabled={!tenantId || loading || plainLength === 0}
            onClick={() => setPlantillasModal({ open: true, mode: 'guardar' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-indigo-600" />
            Guardar como plantilla
          </button>
        </div>
      </div>

      <div className="p-5 space-y-3">
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-500 py-10 justify-center">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            Cargando recomendaciones guardadas…
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-visible bg-white focus-within:ring-2 focus-within:ring-teal-500/20 focus-within:border-teal-500 transition-all">
            {/* Barra de herramientas superior */}
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 rounded-t-xl flex flex-wrap items-center gap-1">
              {toolbarButtons.map((btn) => {
                if (btn.type === 'divider') {
                  return <div key={btn.id} className="w-px h-5 bg-slate-200 mx-1" />
                }
                const Icon = btn.icon
                return (
                  <button
                    key={btn.id}
                    type="button"
                    title={btn.label}
                    aria-label={btn.label}
                    aria-pressed={btn.active}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      btn.onClick()
                    }}
                    className={`p-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                      btn.active
                        ? 'bg-teal-100 text-teal-800 shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                )
              })}

              <div className="w-px h-5 bg-slate-200 mx-1" />

              {/* Selector rápido de Emojis */}
              <div ref={emojiPopoverRef} className="relative">
                <button
                  type="button"
                  title="Insertar emoji"
                  aria-label="Insertar emoji"
                  aria-expanded={emojiOpen}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    saveSelectionRange()
                    setEmojiOpen(v => !v)
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    emojiOpen
                      ? 'bg-teal-100 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  <Smile className="w-4 h-4" />
                  <span className="hidden sm:inline">Emojis</span>
                </button>

                {emojiOpen && (
                  <div className="absolute left-0 top-full mt-1.5 z-30 w-64 p-2.5 bg-white border border-slate-200 rounded-xl shadow-xl animate-in fade-in zoom-in-95 duration-150">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
                      Nutrición y Hábitos
                    </p>
                    <div className="grid grid-cols-5 gap-1">
                      {NUTRI_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault()
                            handleInsertEmoji(emoji)
                          }}
                          className="h-9 rounded-lg hover:bg-teal-50 flex items-center justify-center text-lg transition-transform hover:scale-110 cursor-pointer"
                          title={`Insertar ${emoji}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Limpiar formato */}
              <button
                type="button"
                title="Limpiar formato"
                aria-label="Limpiar formato"
                onMouseDown={(e) => {
                  e.preventDefault()
                  handleClearFormatting()
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer ml-auto"
              >
                <RemoveFormatting className="w-4 h-4" />
              </button>
            </div>

            {/* Área editable visual */}
            <div className="relative">
              {plainLength === 0 && (
                <div className="pointer-events-none absolute inset-x-4 top-3.5 text-sm text-slate-400 leading-relaxed select-none">
                  Escribe aquí pautas de hidratación, descanso, horarios, actividad física, suplementación o indicaciones clínicas generales para cerrar el Dossier del paciente…
                </div>
              )}
              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                role="textbox"
                aria-multiline="true"
                aria-label="Recomendaciones Generales para el Paciente"
                onInput={syncFromEditorDom}
                onBlur={saveSelectionRange}
                onKeyUp={saveSelectionRange}
                onMouseUp={saveSelectionRange}
                onPaste={handlePaste}
                className="min-h-[260px] max-h-[540px] overflow-y-auto px-4 py-3.5 text-sm text-slate-800 leading-relaxed focus:outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_li]:my-0.5 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-3.5 py-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <span className="text-[11px] text-slate-400">
            {plainLength > 0
              ? `${plainLength} caracteres redactados · Disponible en Exportar Dossier`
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

      <ModalPlantillasRecomendaciones
        isOpen={plantillasModal.open}
        mode={plantillasModal.mode}
        onClose={() => setPlantillasModal((prev) => ({ ...prev, open: false }))}
        tenantId={tenantId}
        contenidoActualHtml={editorRef.current ? editorRef.current.innerHTML : htmlContent}
        onApplyTemplate={(templateHtml, strategy) => {
          const currentHtml = editorRef.current ? editorRef.current.innerHTML : htmlContent
          const nextHtml = strategy === 'append' && getRichTextPlainText(currentHtml).length > 0
            ? `${currentHtml}<br><br>${templateHtml}`
            : templateHtml
          setEditorHtmlDirect(nextHtml)
          if (savedOk) setSavedOk(false)
        }}
      />
    </div>
  )
}
