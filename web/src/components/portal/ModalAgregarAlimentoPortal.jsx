import { useState, useEffect, useMemo, useRef } from 'react'
import { X, Search, Loader2, Plus, Minus, ArrowLeftRight, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react'
import { supabase } from '../../lib/supabaseClient'
import {
  LISTAS_INTERCAMBIOS_UCV,
  getListaColorPalette,
} from '../../data/listaIntercambiosUCV'
import { obtenerMedidasPracticas, formatMedidaTexto } from '../../lib/medidasPracticasHelper'
import { EXCHANGE_MACROS_BY_LIST, PORTAL_BRAND, round1 } from './portalUtils'

const PORCION_PRESETS = [0.5, 1, 1.5, 2, 3]

export default function ModalAgregarAlimentoPortal({
  isOpen,
  onClose,
  bloque,
  bloqueLabel,
  token,
  pin = null,
  excluidosSet,
  onAddItem,
}) {
  const [tab, setTab] = useState('buscar') // 'buscar' | 'intercambios'

  // Estado tab "Buscar Alimento"
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [selectedFood, setSelectedFood] = useState(null)
  const [medidaId, setMedidaId] = useState('gramos')
  const [cantidadMedida, setCantidadMedida] = useState(1)
  const [gramos, setGramos] = useState('100')
  const debounceRef = useRef(null)

  // Estado tab "Mis Intercambios"
  const [exQuery, setExQuery] = useState('')
  const [openGroupId, setOpenGroupId] = useState(LISTAS_INTERCAMBIOS_UCV[0]?.id || null)
  const [selectedExchange, setSelectedExchange] = useState(null) // { lista, itemNombre, medida }
  const [porciones, setPorciones] = useState(1)

  useEffect(() => {
    if (!isOpen) return
    setTab('buscar')
    setQuery('')
    setResults([])
    setSearchError(null)
    setSelectedFood(null)
    setMedidaId('gramos')
    setCantidadMedida(1)
    setGramos('100')
    setExQuery('')
    setSelectedExchange(null)
    setPorciones(1)
  }, [isOpen, bloque])

  // Búsqueda con debounce vía RPC segura
  useEffect(() => {
    if (!isOpen || tab !== 'buscar') return
    clearTimeout(debounceRef.current)
    const trimmed = query.trim()
    if (trimmed.length < 2) {
      setResults([])
      setSearching(false)
      setSearchError(null)
      return
    }
    setSearching(true)
    setSearchError(null)
    debounceRef.current = setTimeout(async () => {
      try {
        const { data, error } = await supabase.rpc('fn_buscar_alimentos_portal', {
          p_token: token,
          p_query: trimmed,
          p_pin: pin || null,
        })
        if (error) throw error
        if (data?.error) {
          setSearchError('No se pudo validar tu enlace.')
          setResults([])
          return
        }
        setResults(Array.isArray(data?.items) ? data.items : [])
      } catch (err) {
        console.error('Error buscando alimentos en portal:', err)
        setSearchError('Error al buscar alimentos. Intenta de nuevo.')
        setResults([])
      } finally {
        setSearching(false)
      }
    }, 280)

    return () => clearTimeout(debounceRef.current)
  }, [isOpen, tab, query, token, pin])

  // Grupos filtrados de intercambios (respetando excluidos)
  const exchangeGroups = useMemo(() => {
    const q = exQuery.trim().toLowerCase()
    const out = []
    for (const lista of LISTAS_INTERCAMBIOS_UCV) {
      if (lista.tipoTabla === 'lista_simple') {
        const items = (lista.alimentosSimples || [])
          .filter((it) => {
            const id = typeof it === 'string' ? it : it.id
            const nombre = typeof it === 'string' ? it : it.nombre
            return !excluidosSet.has(id) && (!q || nombre.toLowerCase().includes(q))
          })
          .map((it) => ({
            id: typeof it === 'string' ? it : it.id,
            nombre: typeof it === 'string' ? it : it.nombre,
            medida: '½ taza cocidos / 1 taza crudos',
          }))
        if (items.length > 0) out.push({ lista, items })
      } else {
        const items = []
        for (const sg of lista.subgrupos || []) {
          for (const it of sg.items || []) {
            if (excluidosSet.has(it.id)) continue
            if (!q || it.alimento.toLowerCase().includes(q) || sg.nombre.toLowerCase().includes(q)) {
              items.push({
                id: it.id,
                nombre: it.alimento,
                medida: it.medidaPractica || '',
                gramosCc: it.gramosCc,
              })
            }
          }
        }
        if (items.length > 0) out.push({ lista, items })
      }
    }
    return out
  }, [excluidosSet, exQuery])

  if (!isOpen) return null

  const medidasDisponibles = selectedFood ? obtenerMedidasPracticas(selectedFood.nombre) : []
  const medidaActiva = medidasDisponibles.find((m) => m.id === medidaId) || medidasDisponibles[medidasDisponibles.length - 1] || { id: 'gramos', label: 'Gramos / ml', gramosPorUnidad: 1 }
  const esMedidaPractica = medidaActiva.id !== 'gramos'
  const gramosNum = esMedidaPractica
    ? Math.max(0, round1((Number(cantidadMedida) || 0) * medidaActiva.gramosPorUnidad))
    : Math.max(0, parseFloat(gramos) || 0)
  const medidaTextoPreview = selectedFood
    ? formatMedidaTexto(esMedidaPractica ? cantidadMedida : gramosNum, medidaActiva, gramosNum)
    : ''

  const handleSelectFood = (item) => {
    const medidas = obtenerMedidasPracticas(item.nombre)
    const defaultMedida = medidas[0] || { id: 'gramos', label: 'Gramos / ml', gramosPorUnidad: 1 }
    setSelectedFood(item)
    setMedidaId(defaultMedida.id)
    setCantidadMedida(1)
    setGramos('100')
  }

  const handleChangeMedida = (m) => {
    setMedidaId(m.id)
    if (m.id === 'gramos') {
      setGramos(String(Math.max(10, Math.round(gramosNum || 100))))
    } else {
      setCantidadMedida(1)
    }
  }

  const foodPreview = selectedFood
    ? {
        calorias: round1((Number(selectedFood.calorias) || 0) * (gramosNum / 100)),
        proteina: round1((Number(selectedFood.proteina) || 0) * (gramosNum / 100)),
        grasa: round1((Number(selectedFood.grasa) || 0) * (gramosNum / 100)),
        carbohidratos: round1((Number(selectedFood.carbohidratos) || 0) * (gramosNum / 100)),
        fibra: round1((Number(selectedFood.fibra) || 0) * (gramosNum / 100)),
      }
    : null

  const handleConfirmFood = () => {
    if (!selectedFood || gramosNum <= 0 || !foodPreview) return
    onAddItem({
      id: `al_${selectedFood.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bloque,
      nombre: selectedFood.nombre,
      gramos: round1(gramosNum),
      porciones: esMedidaPractica ? round1(cantidadMedida) : 1,
      medida_texto: medidaTextoPreview,
      origen: 'alimento',
      ...foodPreview,
      cumplido: true,
    })
    onClose()
  }

  const exchangeBase = selectedExchange
    ? (EXCHANGE_MACROS_BY_LIST[selectedExchange.lista.id] || EXCHANGE_MACROS_BY_LIST['lista-4-almidones'])
    : null
  const exchangePreview = exchangeBase
    ? {
        calorias: round1(exchangeBase.calorias * porciones),
        proteina: round1(exchangeBase.proteina * porciones),
        grasa: round1(exchangeBase.grasa * porciones),
        carbohidratos: round1(exchangeBase.carbohidratos * porciones),
        fibra: round1(exchangeBase.fibra * porciones),
      }
    : null

  const handleConfirmExchange = () => {
    if (!selectedExchange || porciones <= 0 || !exchangePreview) return
    onAddItem({
      id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bloque,
      nombre: selectedExchange.nombre,
      gramos: Number(selectedExchange.gramosCc) > 0 ? round1(Number(selectedExchange.gramosCc) * porciones) : 0,
      porciones: round1(porciones),
      origen: 'intercambio',
      ...exchangePreview,
      cumplido: true,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: PORTAL_BRAND }}>
              Agregar a {bloqueLabel}
            </p>
            <h3 className="text-base font-black text-slate-900">¿Qué comiste?</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selector de pestaña */}
        <div className="shrink-0 px-5 pt-3 pb-2">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-2xl">
            <button
              type="button"
              onClick={() => { setTab('buscar'); setSelectedExchange(null) }}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'buscar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <Search className="w-3.5 h-3.5" /> Buscar Alimento
            </button>
            <button
              type="button"
              onClick={() => { setTab('intercambios'); setSelectedFood(null) }}
              className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tab === 'intercambios' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5" /> Mis Intercambios
            </button>
          </div>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-3">
          {tab === 'buscar' ? (
            selectedFood ? (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-black text-slate-900">{selectedFood.nombre}</p>
                      <p className="text-[11px] text-slate-500">Valores por cada 100 g: {selectedFood.calorias} kcal</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFood(null)}
                      className="text-xs font-bold text-teal-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    <label className="text-xs font-bold text-slate-700 block">¿Cómo quieres medirlo?</label>
                    <div className="flex flex-wrap gap-1.5">
                      {medidasDisponibles.map((m) => {
                        const active = m.id === medidaActiva.id
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleChangeMedida(m)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                              active
                                ? 'text-white border-transparent shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                            style={active ? { backgroundColor: PORTAL_BRAND } : undefined}
                          >
                            {m.id === 'gramos' ? m.label : `${m.label} (${m.gramosPorUnidad}g)`}
                          </button>
                        )
                      })}
                    </div>

                    {esMedidaPractica ? (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setCantidadMedida((v) => Math.max(0.5, round1((Number(v) || 1) - 0.5)))}
                            className="w-12 h-11 rounded-xl bg-white border border-slate-200 text-slate-700 flex items-center justify-center hover:bg-slate-100 cursor-pointer shrink-0"
                            aria-label="Restar media unidad"
                          >
                            <Minus className="w-5 h-5" />
                          </button>

                          <div className="text-center flex-1">
                            <p className="text-2xl font-black text-slate-900 leading-none">
                              {Number.isInteger(cantidadMedida) ? cantidadMedida : cantidadMedida.toFixed(1)}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500 mt-1">
                              Equivale a <span className="font-bold text-slate-700">{Math.round(gramosNum)} g</span>
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setCantidadMedida((v) => round1((Number(v) || 0) + 0.5))}
                            className="w-12 h-11 rounded-xl text-white flex items-center justify-center cursor-pointer shrink-0"
                            style={{ backgroundColor: PORTAL_BRAND }}
                            aria-label="Sumar media unidad"
                          >
                            <Plus className="w-5 h-5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap justify-center gap-1.5">
                          {PORCION_PRESETS.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => setCantidadMedida(p)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                cantidadMedida === p
                                  ? 'bg-teal-50 border-teal-400 text-teal-800'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="1"
                          step="1"
                          value={gramos}
                          onChange={(e) => setGramos(e.target.value)}
                          className="w-28 px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-center text-base font-black text-slate-900 focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                        />
                        <span className="text-sm font-semibold text-slate-500">g</span>
                        <div className="flex gap-1 ml-auto">
                          {[50, 100, 150].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setGramos(String(preset))}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-600 cursor-pointer"
                            >
                              {preset}g
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {foodPreview && (
                    <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-slate-200 text-center">
                      <div className="bg-amber-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-amber-700 uppercase">kcal</p>
                        <p className="text-xs font-black text-amber-900">{Math.round(foodPreview.calorias)}</p>
                      </div>
                      <div className="bg-rose-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-rose-700 uppercase">Prot</p>
                        <p className="text-xs font-black text-rose-900">{foodPreview.proteina}g</p>
                      </div>
                      <div className="bg-orange-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-orange-700 uppercase">Gras</p>
                        <p className="text-xs font-black text-orange-900">{foodPreview.grasa}g</p>
                      </div>
                      <div className="bg-lime-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-lime-700 uppercase">Carb</p>
                        <p className="text-xs font-black text-lime-900">{foodPreview.carbohidratos}g</p>
                      </div>
                      <div className="bg-emerald-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-emerald-700 uppercase">Fib</p>
                        <p className="text-xs font-black text-emerald-900">{foodPreview.fibra}g</p>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmFood}
                  disabled={gramosNum <= 0}
                  className="w-full py-3.5 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: PORTAL_BRAND }}
                >
                  <Plus className="w-4 h-4" /> Agregar a {bloqueLabel}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ej. pollo, arroz, cambur, huevo…"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                  />
                  {searching && (
                    <Loader2 className="w-4 h-4 animate-spin text-teal-600 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                {searchError && (
                  <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{searchError}</span>
                  </div>
                )}

                {query.trim().length < 2 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    Escribe al menos 2 letras para buscar en la base de alimentos.
                  </p>
                ) : !searching && results.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-8">
                    No encontramos alimentos para &ldquo;{query.trim()}&rdquo;. Prueba también en &ldquo;Mis Intercambios&rdquo;.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    {results.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => handleSelectFood(item)}
                          className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-800 truncate">{item.nombre}</p>
                            <p className="text-[11px] text-slate-400">
                              {item.proteina}P · {item.grasa}G · {item.carbohidratos}C · {item.fibra}F / 100g
                            </p>
                          </div>
                          <span className="text-xs font-black text-amber-700 bg-amber-50 px-2 py-1 rounded-lg shrink-0">
                            {Math.round(item.calorias)} kcal
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )
          ) : (
            /* Tab Mis Intercambios */
            selectedExchange ? (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: getListaColorPalette(selectedExchange.lista).text }}>
                        {selectedExchange.lista.tituloCorto || selectedExchange.lista.titulo}
                      </p>
                      <p className="text-sm font-black text-slate-900 mt-0.5">{selectedExchange.nombre}</p>
                      {selectedExchange.medida && (
                        <p className="text-[11px] text-slate-500">1 porción ≈ {selectedExchange.medida}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedExchange(null)}
                      className="text-xs font-bold text-teal-700 hover:underline shrink-0 cursor-pointer"
                    >
                      Cambiar
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-700">Número de porciones</label>
                    <div className="flex flex-wrap gap-1.5">
                      {PORCION_PRESETS.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPorciones(p)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-colors cursor-pointer ${
                            porciones === p
                              ? 'text-white border-transparent'
                              : 'bg-white text-slate-700 border-slate-200'
                          }`}
                          style={porciones === p ? { backgroundColor: getListaColorPalette(selectedExchange.lista).headerBg } : undefined}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  {exchangePreview && (
                    <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-slate-200 text-center">
                      <div className="bg-amber-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-amber-700 uppercase">kcal</p>
                        <p className="text-xs font-black text-amber-900">{Math.round(exchangePreview.calorias)}</p>
                      </div>
                      <div className="bg-rose-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-rose-700 uppercase">Prot</p>
                        <p className="text-xs font-black text-rose-900">{exchangePreview.proteina}g</p>
                      </div>
                      <div className="bg-orange-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-orange-700 uppercase">Gras</p>
                        <p className="text-xs font-black text-orange-900">{exchangePreview.grasa}g</p>
                      </div>
                      <div className="bg-lime-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-lime-700 uppercase">Carb</p>
                        <p className="text-xs font-black text-lime-900">{exchangePreview.carbohidratos}g</p>
                      </div>
                      <div className="bg-emerald-50 rounded-xl py-1.5 px-1">
                        <p className="text-[9px] font-bold text-emerald-700 uppercase">Fib</p>
                        <p className="text-xs font-black text-emerald-900">{exchangePreview.fibra}g</p>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmExchange}
                  className="w-full py-3.5 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  style={{ backgroundColor: PORTAL_BRAND }}
                >
                  <Plus className="w-4 h-4" /> Agregar {porciones} {porciones === 1 ? 'porción' : 'porciones'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={exQuery}
                    onChange={(e) => setExQuery(e.target.value)}
                    placeholder="Filtrar en tus intercambios…"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
                  />
                </div>

                {exchangeGroups.map(({ lista, items }) => {
                  const pal = getListaColorPalette(lista)
                  const open = Boolean(exQuery.trim()) || openGroupId === lista.id
                  return (
                    <div key={lista.id} className="rounded-2xl border overflow-hidden" style={{ borderColor: pal.border }}>
                      <button
                        type="button"
                        onClick={() => setOpenGroupId(open ? null : lista.id)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-white cursor-pointer"
                        style={{ backgroundColor: pal.headerBg }}
                      >
                        <span className="text-xs font-black">{lista.tituloCorto || lista.titulo}</span>
                        <span className="flex items-center gap-1.5 text-[10px] font-bold opacity-90">
                          {items.length}
                          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </span>
                      </button>
                      {open && (
                        <ul className="divide-y divide-slate-100 max-h-56 overflow-y-auto bg-white">
                          {items.map((it) => (
                            <li key={it.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedExchange({ lista, nombre: it.nombre, medida: it.medida, gramosCc: it.gramosCc })
                                  setPorciones(1)
                                }}
                                className="w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-800 truncate">{it.nombre}</p>
                                  <p className="text-[10px] text-slate-500 truncate">{it.medida}</p>
                                </div>
                                <Plus className="w-4 h-4 shrink-0" style={{ color: pal.accent }} />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  )
}
