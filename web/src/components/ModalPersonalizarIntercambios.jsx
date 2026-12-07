import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  X, Search, RotateCcw, Check, Save, Loader2, AlertCircle,
  SlidersHorizontal, FileText, ArrowLeftRight, Minus
} from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import {
  LISTAS_INTERCAMBIOS_UCV,
  ALL_ALIMENTOS_INTERCAMBIOS_IDS,
  TOTAL_ALIMENTOS_INTERCAMBIOS,
  getListaAlimentoIds,
  getListaColorPalette,
} from '../data/listaIntercambiosUCV'

const VALID_FOOD_IDS_SET = new Set(ALL_ALIMENTOS_INTERCAMBIOS_IDS)

const GROUP_NOTE_PLACEHOLDERS = {
  'lista-1-leche': 'Ej. Preferir opciones descremadas o deslactosadas según tolerancia digestiva.',
  'lista-2-hortalizas': 'Ej. Priorizar vegetales crudos y evitar aderezos altos en sodio o grasa.',
  'lista-3-frutas': 'Ej. Preferir frutas enteras poco maduras con cáscara y evitar jugos o frutas deshidratadas.',
  'lista-4-almidones': 'Ej. Priorizar cereales integrales y leguminosas; controlar el tamaño de porción cocida.',
  'lista-5-carnes': 'Ej. Preferir cortes magros a la plancha, horno o vapor; evitar embutidos y carnes gordas.',
  'lista-6-grasas': 'Ej. Priorizar grasas monoinsaturadas (aceite de oliva, aguacate, nueces) y limitar saturadas.',
}

function sanitizeExcluidos(raw) {
  if (!Array.isArray(raw)) return []
  const seen = new Set()
  const out = []
  for (const id of raw) {
    if (typeof id === 'string' && VALID_FOOD_IDS_SET.has(id) && !seen.has(id)) {
      seen.add(id)
      out.push(id)
    }
  }
  return out
}

function sanitizeNotasPorGrupo(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out = {}
  for (const lista of LISTAS_INTERCAMBIOS_UCV) {
    const val = raw[lista.id]
    if (typeof val === 'string' && val.length > 0) {
      out[lista.id] = val
    }
  }
  return out
}

/**
 * Checkbox visual con soporte para estado checked / indeterminate / unchecked.
 */
function TriStateCheckbox({ checked, indeterminate = false, onChange, ariaLabel, accentColor = '#0d9488' }) {
  const isActive = checked || indeterminate
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      onClick={(e) => {
        e.stopPropagation()
        onChange(!checked)
      }}
      className={`w-4.5 h-4.5 rounded-md border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
        isActive
          ? 'text-white'
          : 'bg-white border-slate-300 text-transparent'
      }`}
      style={
        isActive
          ? { backgroundColor: accentColor, borderColor: accentColor }
          : undefined
      }
    >
      {indeterminate ? (
        <Minus className="w-3 h-3 stroke-[3]" />
      ) : checked ? (
        <Check className="w-3 h-3 stroke-[3]" />
      ) : null}
    </button>
  )
}

export default function ModalPersonalizarIntercambios({
  isOpen,
  onClose,
  pacienteId,
  tenantId,
  pacienteNombre = '',
  initialConfig = null,
  onSaved,
}) {
  const [activeTabId, setActiveTabId] = useState(LISTAS_INTERCAMBIOS_UCV[0].id)
  const [searchQuery, setSearchQuery] = useState('')
  const [excluidos, setExcluidos] = useState([])
  const [notasPorGrupo, setNotasPorGrupo] = useState({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState(null)

  // Cargar configuración del paciente desde Supabase o estado inicial
  const loadPatientIntercambios = useCallback(async () => {
    if (!pacienteId) {
      setExcluidos([])
      setNotasPorGrupo({})
      return
    }
    setLoading(true)
    setErrorMsg(null)
    try {
      const { data, error } = await supabase
        .from('intercambios_paciente')
        .select('excluidos, notas_por_grupo')
        .eq('paciente_id', pacienteId)
        .maybeSingle()

      if (error) throw error

      if (data) {
        setExcluidos(sanitizeExcluidos(data.excluidos))
        setNotasPorGrupo(sanitizeNotasPorGrupo(data.notas_por_grupo))
      } else {
        setExcluidos([])
        setNotasPorGrupo({})
      }
    } catch (err) {
      console.error('Error cargando personalización de intercambios:', err)
      if (initialConfig) {
        setExcluidos(sanitizeExcluidos(initialConfig.excluidos))
        setNotasPorGrupo(sanitizeNotasPorGrupo(initialConfig.notas_por_grupo))
      } else {
        setErrorMsg(err?.message || 'No se pudo cargar la configuración actual del paciente.')
      }
    } finally {
      setLoading(false)
    }
  }, [pacienteId, initialConfig])

  useEffect(() => {
    if (!isOpen) return
    setSearchQuery('')
    setErrorMsg(null)
    if (initialConfig && typeof initialConfig === 'object' && initialConfig._loaded) {
      setExcluidos(sanitizeExcluidos(initialConfig.excluidos))
      setNotasPorGrupo(sanitizeNotasPorGrupo(initialConfig.notas_por_grupo))
      setLoading(false)
    } else {
      loadPatientIntercambios()
    }
  }, [isOpen, initialConfig, loadPatientIntercambios])

  const excluidosSet = useMemo(() => new Set(excluidos), [excluidos])
  const activosCount = TOTAL_ALIMENTOS_INTERCAMBIOS - excluidos.length

  const toggleItem = useCallback((itemId, shouldBeActive) => {
    setExcluidos(prev => {
      const has = prev.includes(itemId)
      if (shouldBeActive) {
        return has ? prev.filter(id => id !== itemId) : prev
      }
      return has ? prev : [...prev, itemId]
    })
  }, [])

  const toggleManyItems = useCallback((ids, shouldBeActive) => {
    if (!Array.isArray(ids) || ids.length === 0) return
    const targetSet = new Set(ids)
    setExcluidos(prev => {
      if (shouldBeActive) {
        return prev.filter(id => !targetSet.has(id))
      }
      const next = [...prev]
      const currentSet = new Set(prev)
      for (const id of ids) {
        if (!currentSet.has(id)) {
          next.push(id)
          currentSet.add(id)
        }
      }
      return next
    })
  }, [])

  const handleRestoreAll = () => {
    setExcluidos([])
  }

  const handleNoteChange = (grupoId, text) => {
    setNotasPorGrupo(prev => ({
      ...prev,
      [grupoId]: text,
    }))
  }

  const resolveTenantId = async () => {
    if (tenantId) return tenantId
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.id) return null
    const { data: prof } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle()
    return prof?.tenant_id || null
  }

  const handleSave = async () => {
    if (!pacienteId) {
      setErrorMsg('No se identificó el paciente actual.')
      return
    }
    setSaving(true)
    setErrorMsg(null)
    try {
      const resolvedTenantId = await resolveTenantId()
      if (!resolvedTenantId) {
        throw new Error('No se pudo determinar el consultorio activo (tenant_id).')
      }

      const cleanExcluidos = sanitizeExcluidos(excluidos)
      const cleanNotas = {}
      for (const lista of LISTAS_INTERCAMBIOS_UCV) {
        const val = notasPorGrupo[lista.id]
        if (typeof val === 'string' && val.trim().length > 0) {
          cleanNotas[lista.id] = val
        }
      }

      const payload = {
        paciente_id: pacienteId,
        tenant_id: resolvedTenantId,
        excluidos: cleanExcluidos,
        notas_por_grupo: cleanNotas,
        updated_at: new Date().toISOString(),
      }

      const { data, error } = await supabase
        .from('intercambios_paciente')
        .upsert(payload, { onConflict: 'paciente_id' })
        .select('excluidos, notas_por_grupo')
        .single()

      if (error) throw error

      const savedResult = {
        excluidos: sanitizeExcluidos(data?.excluidos ?? cleanExcluidos),
        notas_por_grupo: sanitizeNotasPorGrupo(data?.notas_por_grupo ?? cleanNotas),
        _loaded: true,
      }
      onSaved?.(savedResult)
      onClose?.()
    } catch (err) {
      console.error('Error guardando intercambios_paciente:', err)
      setErrorMsg(err?.message || 'Error al guardar la personalización en Supabase.')
    } finally {
      setSaving(false)
    }
  }

  const qNorm = searchQuery.trim().toLowerCase()
  const isSearching = qNorm.length > 0

  // Resultados filtrados cuando hay búsqueda activa (a través de las 6 listas)
  const searchGroups = useMemo(() => {
    if (!isSearching) return []
    const out = []
    for (const lista of LISTAS_INTERCAMBIOS_UCV) {
      if (lista.tipoTabla === 'lista_simple') {
        const matches = (lista.alimentosSimples || []).filter(item =>
          item.nombre.toLowerCase().includes(qNorm)
        )
        if (matches.length > 0) {
          out.push({
            lista,
            subgrupos: [{
              id: `${lista.id}-simple`,
              nombre: 'Hortalizas y Vegetales',
              items: matches.map(m => ({
                id: m.id,
                alimento: m.nombre,
                medidaPractica: '½ taza cocidos / 1 taza crudos',
                gramosCc: '-',
              })),
            }],
          })
        }
      } else {
        const matchedSubgrupos = []
        for (const sg of lista.subgrupos || []) {
          const items = (sg.items || []).filter(it =>
            it.alimento.toLowerCase().includes(qNorm) ||
            sg.nombre.toLowerCase().includes(qNorm)
          )
          if (items.length > 0) {
            matchedSubgrupos.push({ ...sg, items })
          }
        }
        if (matchedSubgrupos.length > 0) {
          out.push({ lista, subgrupos: matchedSubgrupos })
        }
      }
    }
    return out
  }, [isSearching, qNorm])

  if (!isOpen) return null

  const activeLista = LISTAS_INTERCAMBIOS_UCV.find(l => l.id === activeTabId) || LISTAS_INTERCAMBIOS_UCV[0]
  const activePalette = getListaColorPalette(activeLista)

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ── CABECERA FIJA ────────────────────────────────────────────────── */}
        <div className="shrink-0 px-6 py-4 border-b border-slate-100 bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm shadow-teal-200 shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight truncate">
                Personalizar Lista de Intercambios de Alimentos
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5 truncate">
                {pacienteNombre
                  ? <>Exclusiones y notas clínicas para <span className="font-bold text-slate-700">{pacienteNombre}</span></>
                  : 'Desmarca los alimentos no indicados y añade notas por grupo para el PDF'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ── BARRA DE BÚSQUEDA + CONTADOR + TABS FIJAS ────────────────────── */}
        <div className="shrink-0 px-6 pt-4 pb-3 border-b border-slate-100 bg-slate-50/70 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Buscador instantáneo en las 6 listas */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar alimento en las 6 listas (ej. cambur, queso, papa, aceite)..."
                className="w-full pl-10 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Contador en vivo + Restaurar todos */}
            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
              <div className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 shadow-2xs">
                <span className="text-teal-700">{activosCount}</span> de {TOTAL_ALIMENTOS_INTERCAMBIOS} alimentos activos
                <span className="mx-1.5 text-slate-300">·</span>
                <span className={excluidos.length > 0 ? 'text-rose-600' : 'text-slate-400'}>
                  {excluidos.length} {excluidos.length === 1 ? 'excluido' : 'excluidos'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleRestoreAll}
                disabled={excluidos.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-teal-700 hover:bg-teal-50 border border-slate-200 bg-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                title="Volver a activar los 218 alimentos"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar todos
              </button>
            </div>
          </div>

          {/* Tabs de las 6 listas (ocultas solo como filtro cuando se busca globalmente, o siempre visibles para saltar rápido) */}
          {!isSearching && (
            <div className="flex flex-wrap gap-1.5">
              {LISTAS_INTERCAMBIOS_UCV.map((lista) => {
                const allIds = getListaAlimentoIds(lista)
                const activeInList = allIds.filter(id => !excluidosSet.has(id)).length
                const hasNote = Boolean((notasPorGrupo[lista.id] || '').trim())
                const selected = lista.id === activeTabId
                const palette = getListaColorPalette(lista)
                return (
                  <button
                    key={lista.id}
                    type="button"
                    onClick={() => setActiveTabId(lista.id)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      selected ? 'shadow-xs' : 'bg-white text-slate-700 hover:opacity-95'
                    }`}
                    style={
                      selected
                        ? { backgroundColor: palette.headerBg, borderColor: palette.accent, color: '#ffffff' }
                        : { backgroundColor: '#ffffff', borderColor: palette.border, color: '#334155' }
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: selected ? '#ffffff' : palette.accent }}
                    />
                    <span>{lista.tituloCorto || lista.titulo}</span>
                    <span
                      className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold"
                      style={
                        selected
                          ? { backgroundColor: 'rgba(255,255,255,0.22)', color: '#ffffff' }
                          : activeInList < allIds.length
                            ? { backgroundColor: '#fef3c7', color: '#92400e' }
                            : { backgroundColor: palette.softBg, color: palette.text }
                      }
                    >
                      {activeInList}/{allIds.length}
                    </span>
                    {hasNote && (
                      <span
                        title="Este grupo tiene nota clínica"
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: selected ? '#fde68a' : palette.accent }}
                      />
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* ── CUERPO SCROLLABLE ────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-white">
          {errorMsg && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-center gap-2.5 text-sm text-red-700 font-medium">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
              <p className="text-sm font-medium">Cargando configuración de intercambios del paciente...</p>
            </div>
          ) : isSearching ? (
            /* ── MODO BÚSQUEDA EN VIVO A TRAVÉS DE LAS 6 LISTAS ──────────── */
            searchGroups.length === 0 ? (
              <div className="py-14 text-center space-y-2 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
                <Search className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-600">
                  No se encontraron alimentos para &ldquo;{searchQuery.trim()}&rdquo;
                </p>
                <p className="text-xs text-slate-400">
                  Prueba con otro término o limpia el buscador para navegar por las 6 listas.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {searchGroups.map(({ lista, subgrupos }) => {
                  const palette = getListaColorPalette(lista)
                  return (
                  <div key={lista.id} className="space-y-2.5">
                    <div
                      className="flex items-center justify-between px-3 py-2 rounded-xl border"
                      style={{
                        backgroundColor: palette.softBg,
                        borderColor: palette.border,
                        borderLeftWidth: '4px',
                        borderLeftColor: palette.accent,
                      }}
                    >
                      <span
                        className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5"
                        style={{ color: palette.text }}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" style={{ color: palette.accent }} />
                        {lista.titulo}
                      </span>
                    </div>
                    {subgrupos.map((sg) => {
                      const sgIds = sg.items.map(i => i.id)
                      const activeCount = sgIds.filter(id => !excluidosSet.has(id)).length
                      const allChecked = sgIds.length > 0 && activeCount === sgIds.length
                      const indeterminate = activeCount > 0 && activeCount < sgIds.length
                      return (
                        <div key={sg.id} className="border rounded-xl overflow-hidden" style={{ borderColor: palette.border }}>
                          <div
                            onClick={() => toggleManyItems(sgIds, !allChecked)}
                            className="px-4 py-2.5 border-b flex items-center justify-between gap-3 cursor-pointer transition-colors"
                            style={{ backgroundColor: palette.softBg, borderBottomColor: palette.border }}
                          >
                            <div className="flex items-center gap-2.5">
                              <TriStateCheckbox
                                checked={allChecked}
                                indeterminate={indeterminate}
                                accentColor={palette.accent}
                                onChange={(next) => toggleManyItems(sgIds, next)}
                                ariaLabel={`Marcar o desmarcar ${sg.nombre}`}
                              />
                              <span className="text-xs font-extrabold uppercase tracking-wide" style={{ color: palette.text }}>{sg.nombre}</span>
                            </div>
                            <span
                              className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/80"
                              style={{ color: palette.text }}
                            >
                              {activeCount}/{sgIds.length} activos
                            </span>
                          </div>
                          <div className="divide-y divide-slate-100">
                            {sg.items.map((item) => {
                              const checked = !excluidosSet.has(item.id)
                              return (
                                <div
                                  key={item.id}
                                  onClick={() => toggleItem(item.id, !checked)}
                                  className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                                    checked ? 'bg-white hover:bg-slate-50' : 'bg-rose-50/30 hover:bg-rose-50/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <TriStateCheckbox
                                      checked={checked}
                                      accentColor={palette.accent}
                                      onChange={(next) => toggleItem(item.id, next)}
                                      ariaLabel={item.alimento}
                                    />
                                    <span className={`text-sm font-medium truncate ${checked ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                                      {item.alimento}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3 text-xs shrink-0">
                                    <span className="text-slate-500">{item.medidaPractica}</span>
                                    <span className="font-bold text-slate-700 w-14 text-right">
                                      {item.gramosCc && item.gramosCc !== '-' ? `${item.gramosCc} g/cc` : '—'}
                                    </span>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  )
                })}
              </div>
            )
          ) : (
            /* ── VISTA POR PESTAÑA DEL GRUPO SELECCIONADO ────────────────── */
            <div className="space-y-4">
              {/* Info rápida del grupo */}
              <div
                className="rounded-xl border p-3.5 text-xs text-slate-700 space-y-1"
                style={{
                  backgroundColor: activePalette.softBg,
                  borderColor: activePalette.border,
                  borderLeftWidth: '4px',
                  borderLeftColor: activePalette.accent,
                }}
              >
                <p className="font-black uppercase tracking-wider" style={{ color: activePalette.text }}>
                  {activeLista.titulo}
                </p>
                {activeLista.aporteResumen && <p className="leading-relaxed">{activeLista.aporteResumen}</p>}
                {activeLista.medidasGenerales && (
                  <p className="text-slate-600">
                    {activeLista.medidasGenerales.join(' · ')}
                  </p>
                )}
              </div>

              {/* Lista simple (Grupo 2: Hortalizas y Vegetales) */}
              {activeLista.tipoTabla === 'lista_simple' ? (() => {
                const items = (activeLista.alimentosSimples || []).map(it => ({
                  id: it.id,
                  alimento: it.nombre,
                  medidaPractica: '½ taza cocidos / 1 taza crudos',
                  gramosCc: '-',
                }))
                const allIds = items.map(i => i.id)
                const activeCount = allIds.filter(id => !excluidosSet.has(id)).length
                const allChecked = allIds.length > 0 && activeCount === allIds.length
                const indeterminate = activeCount > 0 && activeCount < allIds.length
                return (
                  <div className="border rounded-xl overflow-hidden" style={{ borderColor: activePalette.border }}>
                    <div
                      onClick={() => toggleManyItems(allIds, !allChecked)}
                      className="px-4 py-2.5 border-b flex items-center justify-between gap-3 cursor-pointer transition-colors"
                      style={{ backgroundColor: activePalette.softBg, borderBottomColor: activePalette.border }}
                    >
                      <div className="flex items-center gap-2.5">
                        <TriStateCheckbox
                          checked={allChecked}
                          indeterminate={indeterminate}
                          accentColor={activePalette.accent}
                          onChange={(next) => toggleManyItems(allIds, next)}
                          ariaLabel="Marcar o desmarcar grupo completo"
                        />
                        <span className="text-xs font-extrabold" style={{ color: activePalette.text }}>
                          Marcar / Desmarcar grupo completo ({activeCount}/{allIds.length})
                        </span>
                      </div>
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/80"
                        style={{ color: activePalette.text }}
                      >
                        Porción estándar
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:gap-px bg-slate-100">
                      {items.map((item) => {
                        const checked = !excluidosSet.has(item.id)
                        return (
                          <div
                            key={item.id}
                            onClick={() => toggleItem(item.id, !checked)}
                            className={`px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              checked ? 'bg-white hover:bg-slate-50' : 'bg-rose-50/40 hover:bg-rose-50/70'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <TriStateCheckbox
                                checked={checked}
                                accentColor={activePalette.accent}
                                onChange={(next) => toggleItem(item.id, next)}
                                ariaLabel={item.alimento}
                              />
                              <span className={`text-sm font-medium truncate ${checked ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                                {item.alimento}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )
              })() : (
                /* Subgrupos estándar */
                <div className="space-y-4">
                  {(activeLista.subgrupos || []).map((sg) => {
                    const sgIds = sg.items.map(i => i.id)
                    const activeCount = sgIds.filter(id => !excluidosSet.has(id)).length
                    const allChecked = sgIds.length > 0 && activeCount === sgIds.length
                    const indeterminate = activeCount > 0 && activeCount < sgIds.length

                    return (
                      <div key={sg.id} className="border rounded-xl overflow-hidden" style={{ borderColor: activePalette.border }}>
                        {/* Cabecera del subgrupo con toggle completo */}
                        <div
                          onClick={() => toggleManyItems(sgIds, !allChecked)}
                          className="px-4 py-2.5 border-b flex items-center justify-between gap-3 cursor-pointer transition-colors"
                          style={{ backgroundColor: activePalette.softBg, borderBottomColor: activePalette.border }}
                        >
                          <div className="flex items-center gap-2.5">
                            <TriStateCheckbox
                              checked={allChecked}
                              indeterminate={indeterminate}
                              accentColor={activePalette.accent}
                              onChange={(next) => toggleManyItems(sgIds, next)}
                              ariaLabel={`Marcar o desmarcar subgrupo ${sg.nombre}`}
                            />
                            <span className="text-xs font-black uppercase tracking-wide" style={{ color: activePalette.text }}>
                              {sg.nombre}
                            </span>
                          </div>
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/80"
                            style={{ color: activePalette.text }}
                          >
                            Marcar / Desmarcar subgrupo completo ({activeCount}/{sgIds.length})
                          </span>
                        </div>

                        {/* Filas de alimentos */}
                        <div className="divide-y divide-slate-100">
                          {sg.items.map((item) => {
                            const checked = !excluidosSet.has(item.id)
                            return (
                              <div
                                key={item.id}
                                onClick={() => toggleItem(item.id, !checked)}
                                className={`px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 cursor-pointer transition-colors ${
                                  checked ? 'bg-white hover:bg-slate-50' : 'bg-rose-50/30 hover:bg-rose-50/60'
                                }`}
                              >
                                <div className="flex items-start sm:items-center gap-3 min-w-0">
                                  <div className="mt-0.5 sm:mt-0">
                                    <TriStateCheckbox
                                      checked={checked}
                                      accentColor={activePalette.accent}
                                      onChange={(next) => toggleItem(item.id, next)}
                                      ariaLabel={item.alimento}
                                    />
                                  </div>
                                  <span className={`text-sm font-medium leading-snug ${checked ? 'text-slate-800' : 'text-slate-400 line-through'}`}>
                                    {item.alimento}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between sm:justify-end gap-3 text-xs shrink-0 pl-7 sm:pl-0">
                                  <span className="text-slate-500">{item.medidaPractica}</span>
                                  <span className="font-bold text-slate-700 w-16 text-right">
                                    {item.gramosCc && item.gramosCc !== '-' ? `${item.gramosCc} g/cc` : '—'}
                                  </span>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Campo de Nota clínica para ESTE grupo */}
              <div
                className="border rounded-2xl p-4 space-y-2"
                style={{
                  backgroundColor: activePalette.softBg,
                  borderColor: activePalette.border,
                }}
              >
                <label
                  htmlFor={`nota-grupo-${activeLista.id}`}
                  className="flex items-center gap-2 text-xs font-extrabold"
                  style={{ color: activePalette.text }}
                >
                  <FileText className="w-4 h-4 shrink-0" style={{ color: activePalette.accent }} />
                  Nota clínica para este grupo (aparecerá al final de esta tabla en el PDF)
                </label>
                <textarea
                  id={`nota-grupo-${activeLista.id}`}
                  rows={2}
                  value={notasPorGrupo[activeLista.id] || ''}
                  onChange={(e) => handleNoteChange(activeLista.id, e.target.value)}
                  placeholder={GROUP_NOTE_PLACEHOLDERS[activeLista.id] || 'Escribe indicaciones clínicas específicas para este grupo de alimentos...'}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/20 resize-y"
                />
              </div>
            </div>
          )}
        </div>

        {/* ── PIE FIJO ─────────────────────────────────────────────────────── */}
        <div className="shrink-0 px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Los alimentos desmarcados y sus notas por grupo se omitirán o mostrarán al generar el Dossier PDF del paciente.
          </p>
          <div className="flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading || !pacienteId}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold rounded-xl shadow-sm shadow-teal-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? 'Guardando...' : 'Guardar para este paciente'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
