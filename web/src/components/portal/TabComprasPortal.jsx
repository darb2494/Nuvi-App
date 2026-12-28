import { useState, useEffect, useMemo } from 'react'
import {
  ShoppingCart, ArrowLeftRight, Utensils, Plus, Minus, Copy, Check,
  Trash2, ChevronDown, ChevronUp, RotateCcw
} from 'lucide-react'
import { generarListaCompras } from '../../lib/listaComprasHelper'
import {
  LISTAS_INTERCAMBIOS_UCV,
  getListaColorPalette,
} from '../../data/listaIntercambiosUCV'
import { PORTAL_BRAND, getMenusFromPlan, round1 } from './portalUtils'

const DAY_PRESETS = [3, 5, 7, 15]

function safeNum(v) {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function getDailyQuotaForLista(listaId, eq) {
  if (!eq || typeof eq !== 'object') return 0
  switch (listaId) {
    case 'lista-1-leche':
      return round1(safeNum(eq.leche_des) + safeNum(eq.leche_semi) + safeNum(eq.leche_ent) + safeNum(eq.leche_az))
    case 'lista-2-hortalizas':
      return round1(safeNum(eq.verduras))
    case 'lista-3-frutas':
      return round1(safeNum(eq.frutas))
    case 'lista-4-almidones':
      return round1(safeNum(eq.cereales_sg) + safeNum(eq.cereales_cg) + safeNum(eq.leguminosas))
    case 'lista-5-carnes':
      return round1(safeNum(eq.aoa_mbag) + safeNum(eq.aoa_bag) + safeNum(eq.aoa_mag) + safeNum(eq.aoa_ag))
    case 'lista-6-grasas':
      return round1(safeNum(eq.grasas_sp) + safeNum(eq.grasas_cp))
    default:
      return 0
  }
}

function extractListaItems(lista, excluidosSet) {
  const items = []
  if (lista.tipoTabla === 'lista_simple') {
    for (const raw of lista.alimentosSimples || []) {
      const id = typeof raw === 'string' ? raw : raw?.id
      const nombre = typeof raw === 'string' ? raw : raw?.nombre
      if (!id || !nombre || excluidosSet.has(id)) continue
      items.push({ id, nombre, medidaPractica: '1 taza / porción', gramosCc: '' })
    }
  } else {
    for (const sg of lista.subgrupos || []) {
      for (const it of sg.items || []) {
        if (!it?.id || !it?.alimento || excluidosSet.has(it.id)) continue
        items.push({
          id: it.id,
          nombre: it.alimento,
          medidaPractica: it.medidaPractica || '1 porción',
          gramosCc: it.gramosCc && it.gramosCc !== '-' ? String(it.gramosCc) : '',
        })
      }
    }
  }
  return items
}

function formatTotalCantidad(item, qty) {
  const gNum = parseFloat(String(item.gramosCc || '').replace(',', '.'))
  if (Number.isFinite(gNum) && gNum > 0) {
    const totalG = Math.round(gNum * qty)
    return totalG >= 1000
      ? `${(totalG / 1000).toFixed(2).replace(/\.?0+$/, '')} kg/L (${qty} porc.)`
      : `${totalG} g/cc (${qty} porc.)`
  }
  return `${qty} porc. · ${item.medidaPractica}`
}

function readStoredState(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export default function TabComprasPortal({ data, token }) {
  const storageKey = `nuvi_portal_compras_${token || 'default'}`
  const menus = useMemo(() => getMenusFromPlan(data.plan_nutricional), [data.plan_nutricional])
  const eqRaw = data.dietocalculo?.equivalentes || {}
  const eq = (eqRaw.valores && typeof eqRaw.valores === 'object') ? eqRaw.valores : eqRaw
  const hasDieto = Object.values(eq).some((v) => safeNum(v) > 0)

  const initialStored = useMemo(() => readStoredState(storageKey), [storageKey])

  const [mode, setMode] = useState(() => {
    if (initialStored?.mode === 'plan' || initialStored?.mode === 'intercambios') {
      return initialStored.mode
    }
    return hasDieto ? 'intercambios' : menus.length > 0 ? 'plan' : 'intercambios'
  })
  const [diasEx, setDiasEx] = useState(() => {
    const d = Number(initialStored?.diasEx)
    return Number.isFinite(d) && d > 0 ? d : 7
  })
  const [selecciones, setSelecciones] = useState(() =>
    (initialStored?.selecciones && typeof initialStored.selecciones === 'object') ? initialStored.selecciones : {}
  )
  const [menuMultipliers, setMenuMultipliers] = useState(() => {
    if (initialStored?.menuMultipliers && typeof initialStored.menuMultipliers === 'object') {
      return initialStored.menuMultipliers
    }
    const init = {}
    if (menus.length === 1) {
      init[0] = 7
    } else if (menus.length > 1) {
      let rem = 7
      menus.forEach((_, i) => {
        if (i === menus.length - 1) init[i] = rem
        else {
          const share = Math.ceil(rem / (menus.length - i))
          init[i] = share
          rem -= share
        }
      })
    }
    return init
  })
  const [checkedMap, setCheckedMap] = useState(() =>
    (initialStored?.checkedMap && typeof initialStored.checkedMap === 'object') ? initialStored.checkedMap : {}
  )
  const [openGrupos, setOpenGrupos] = useState(() => new Set())
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ mode, diasEx, selecciones, menuMultipliers, checkedMap })
      )
    } catch {
      // localStorage no disponible
    }
  }, [storageKey, mode, diasEx, selecciones, menuMultipliers, checkedMap])

  const excluidosSet = useMemo(
    () => new Set(Array.isArray(data.intercambios?.excluidos) ? data.intercambios.excluidos : []),
    [data.intercambios]
  )

  const gruposData = useMemo(() => {
    return LISTAS_INTERCAMBIOS_UCV.map((lista) => {
      const items = extractListaItems(lista, excluidosSet)
      const cupoDiario = getDailyQuotaForLista(lista.id, eq)
      const cupoTotal = round1(cupoDiario * diasEx)
      const elegidas = round1(
        items.reduce((acc, it) => acc + safeNum(selecciones[it.id]), 0)
      )
      return {
        lista,
        pal: getListaColorPalette(lista),
        items,
        cupoDiario,
        cupoTotal,
        elegidas,
      }
    }).filter((g) => g.items.length > 0)
  }, [excluidosSet, eq, diasEx, selecciones])

  const listaConsolidadaIntercambios = useMemo(() => {
    const rows = []
    for (const g of gruposData) {
      for (const it of g.items) {
        const qty = safeNum(selecciones[it.id])
        if (qty <= 0) continue
        rows.push({
          key: `ex_${it.id}`,
          nombre: it.nombre,
          grupoTitulo: g.lista.titulo.replace(/^LISTA\s*\d+:\s*/i, ''),
          accent: g.pal.accent,
          cantidadTexto: formatTotalCantidad(it, qty),
        })
      }
    }
    return rows
  }, [gruposData, selecciones])

  const listaMenuPlan = useMemo(() => {
    if (menus.length === 0) return []
    return generarListaCompras(menus, null, menuMultipliers).map((it) => ({
      key: `pl_${it.nombre}`,
      nombre: it.nombre,
      cantidadTexto: it.cantidad >= 1000
        ? `${(it.cantidad / 1000).toFixed(2).replace(/\.?0+$/, '')} kg`
        : `${it.cantidad} g`,
    }))
  }, [menus, menuMultipliers])

  const totalDiasMenu = Object.values(menuMultipliers).reduce((a, b) => a + safeNum(b), 0)

  const activeList = mode === 'intercambios' ? listaConsolidadaIntercambios : listaMenuPlan
  const checkedCount = activeList.filter((it) => checkedMap[it.key]).length

  const updatePorcion = (itemId, delta) => {
    setSelecciones((prev) => {
      const nextVal = Math.max(0, round1(safeNum(prev[itemId]) + delta))
      const next = { ...prev }
      if (nextVal <= 0) delete next[itemId]
      else next[itemId] = nextVal
      return next
    })
  }

  const toggleChecked = (key) => {
    setCheckedMap((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const handleLimpiarTachados = () => {
    setCheckedMap((prev) => {
      const next = { ...prev }
      for (const it of activeList) {
        delete next[it.key]
      }
      return next
    })
  }

  const handleLimpiarSeleccion = () => {
    setSelecciones({})
  }

  const handleCopiarLista = async () => {
    if (activeList.length === 0) return
    const titulo = mode === 'intercambios'
      ? `🛒 Mi Lista de Compras (${diasEx} días · Intercambios)`
      : `🛒 Mi Lista de Compras (${totalDiasMenu} días · Plan)`
    const body = activeList
      .map((it) => `${checkedMap[it.key] ? '☑' : '☐'} ${it.nombre} — ${it.cantidadTexto}`)
      .join('\n')
    try {
      await navigator.clipboard.writeText(`${titulo}\n\n${body}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      // Silencioso en caso de permisos denegados
    }
  }

  const toggleGrupoOpen = (id) => {
    setOpenGrupos((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="p-4 space-y-4">
      {/* Switcher de modo */}
      <div className="bg-white border border-slate-200 rounded-2xl p-1 grid grid-cols-2 gap-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setMode('intercambios')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
            mode === 'intercambios' ? 'text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
          style={mode === 'intercambios' ? { backgroundColor: PORTAL_BRAND } : undefined}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Por Intercambios
        </button>
        <button
          type="button"
          onClick={() => setMode('plan')}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
            mode === 'plan' ? 'text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
          }`}
          style={mode === 'plan' ? { backgroundColor: PORTAL_BRAND } : undefined}
        >
          <Utensils className="w-3.5 h-3.5" />
          Menú del Plan
        </button>
      </div>

      {/* MODO 1: POR INTERCAMBIOS */}
      {mode === 'intercambios' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-black uppercase tracking-wider text-slate-500">Días a comprar</p>
              {Object.keys(selecciones).length > 0 && (
                <button
                  type="button"
                  onClick={handleLimpiarSeleccion}
                  className="text-[11px] font-bold text-slate-400 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Reiniciar
                </button>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {DAY_PRESETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiasEx(d)}
                  className={`py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                    diasEx === d ? 'text-white border-transparent' : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                  style={diasEx === d ? { backgroundColor: PORTAL_BRAND } : undefined}
                >
                  {d} días
                </button>
              ))}
            </div>
            {!hasDieto && (
              <p className="text-[11px] text-slate-500">
                Arma tu lista libre eligiendo porciones de tus alimentos activos.
              </p>
            )}
          </div>

          {/* Grupos de intercambio con barra de cupo */}
          <div className="space-y-2.5">
            {gruposData.map(({ lista, pal, items, cupoTotal, elegidas }) => {
              const isOpen = openGrupos.has(lista.id)
              const pct = cupoTotal > 0 ? Math.min(100, Math.round((elegidas / cupoTotal) * 100)) : 0
              const over = cupoTotal > 0 && elegidas > cupoTotal
              return (
                <div key={lista.id} className="bg-white border rounded-2xl overflow-hidden" style={{ borderColor: pal.border }}>
                  <button
                    type="button"
                    onClick={() => toggleGrupoOpen(lista.id)}
                    className="w-full px-3.5 py-3 text-left flex items-center justify-between gap-3 cursor-pointer"
                    style={{ backgroundColor: pal.softBg }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-black truncate" style={{ color: pal.text }}>{lista.titulo}</p>
                      <p className={`text-[11px] font-bold mt-0.5 ${over ? 'text-rose-600' : 'text-slate-600'}`}>
                        {cupoTotal > 0
                          ? `${elegidas} de ${cupoTotal} porciones elegidas`
                          : `${elegidas} porciones elegidas`}
                      </p>
                      {cupoTotal > 0 && (
                        <div className="mt-1.5 h-1.5 w-full bg-white/80 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: over ? '#e11d48' : pal.accent }}
                          />
                        </div>
                      )}
                    </div>
                    {isOpen
                      ? <ChevronUp className="w-4 h-4 shrink-0" style={{ color: pal.text }} />
                      : <ChevronDown className="w-4 h-4 shrink-0" style={{ color: pal.text }} />}
                  </button>

                  {isOpen && (
                    <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                      {items.map((it) => {
                        const qty = safeNum(selecciones[it.id])
                        return (
                          <li key={it.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold text-slate-800 truncate">{it.nombre}</p>
                              <p className="text-[10px] text-slate-500">
                                {it.medidaPractica}{it.gramosCc ? ` · ${it.gramosCc} g/cc` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => updatePorcion(it.id, -1)}
                                disabled={qty <= 0}
                                className="w-7 h-7 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 disabled:opacity-30 cursor-pointer"
                                aria-label={`Quitar ${it.nombre}`}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-xs font-black text-slate-900">{qty}</span>
                              <button
                                type="button"
                                onClick={() => updatePorcion(it.id, 1)}
                                className="w-7 h-7 rounded-lg text-white flex items-center justify-center cursor-pointer"
                                style={{ backgroundColor: pal.accent }}
                                aria-label={`Agregar ${it.nombre}`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* MODO 2: MENÚ DEL PLAN */}
      {mode === 'plan' && (
        <div className="space-y-3">
          {menus.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-sm text-slate-500">
              Tu nutricionista aún no ha cargado un menú cerrado en tu plan.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl p-3.5 space-y-2.5">
              <p className="text-xs font-black uppercase tracking-wider text-slate-500">
                Días por menú ({totalDiasMenu} días en total)
              </p>
              <div className="space-y-2">
                {menus.map((m, i) => {
                  const val = safeNum(menuMultipliers[i])
                  return (
                    <div key={m.id} className="flex items-center justify-between gap-3 bg-slate-50 rounded-xl px-3 py-2">
                      <span className="text-sm font-bold text-slate-800 truncate">{m.nombre}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setMenuMultipliers((prev) => ({ ...prev, [i]: Math.max(0, safeNum(prev[i]) - 1) }))}
                          className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center text-xs font-black text-slate-900">{val} d</span>
                        <button
                          type="button"
                          onClick={() => setMenuMultipliers((prev) => ({ ...prev, [i]: safeNum(prev[i]) + 1 }))}
                          className="w-7 h-7 rounded-lg text-white flex items-center justify-center cursor-pointer"
                          style={{ backgroundColor: PORTAL_BRAND }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LISTA DE SUPERMERCADO CONSOLIDADA */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" style={{ color: PORTAL_BRAND }} />
            <h3 className="text-sm font-black text-slate-900">
              Mi lista ({activeList.length})
            </h3>
          </div>
          {checkedCount > 0 && (
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
              {checkedCount} tachados
            </span>
          )}
        </div>

        {activeList.length === 0 ? (
          <p className="px-4 py-6 text-center text-xs text-slate-400">
            {mode === 'intercambios'
              ? 'Abre cualquier grupo arriba y toca + para armar tu lista de compras.'
              : 'Asigna al menos 1 día a un menú para generar tu lista.'}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {activeList.map((it) => {
                const isChecked = Boolean(checkedMap[it.key])
                return (
                  <li key={it.key}>
                    <button
                      type="button"
                      onClick={() => toggleChecked(it.key)}
                      className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          isChecked ? 'border-transparent text-white' : 'border-slate-300 bg-white'
                        }`}
                        style={isChecked ? { backgroundColor: PORTAL_BRAND } : undefined}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`text-sm font-semibold truncate ${isChecked ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                          {it.nombre}
                        </p>
                        {it.grupoTitulo && (
                          <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: it.accent }}>
                            {it.grupoTitulo}
                          </p>
                        )}
                      </div>
                      <span className={`text-xs font-bold shrink-0 ${isChecked ? 'text-slate-300 line-through' : 'text-slate-600'}`}>
                        {it.cantidadTexto}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="p-3 border-t border-slate-100 bg-slate-50/50 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleLimpiarTachados}
                disabled={checkedCount === 0}
                className="py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Limpiar tachados
              </button>
              <button
                type="button"
                onClick={handleCopiarLista}
                className="py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ backgroundColor: PORTAL_BRAND }}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '¡Copiada!' : 'Copiar lista'}
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
