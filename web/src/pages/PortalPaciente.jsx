import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  Loader2, Lock, AlertTriangle, MessageCircle, Utensils, ArrowLeftRight, TrendingUp,
  Search, ChevronDown, ChevronUp, Droplets, Flame, Beef, Wheat, Sprout, CalendarCheck,
  X, Image as ImageIcon, Calculator, FileText, Coffee, ArrowRight, ClipboardCheck,
  ShoppingCart, Scale, Download, Check
} from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts'
import { supabase } from '../lib/supabaseClient'
import TabHoy from '../components/portal/TabHoy'
import TabComprasPortal from '../components/portal/TabComprasPortal'
import { getTodayLocalISO } from '../components/portal/portalUtils'
import { sanitizeRichTextHtml, hasRichTextContent } from '../lib/richTextSanitizer'
import {
  LISTAS_INTERCAMBIOS_UCV,
  getListaColorPalette,
  getListaAlimentoIds,
} from '../data/listaIntercambiosUCV'
import { SMAE_GRUPOS, round1, safeNum } from '../components/dietocalculo/smaeData'

// ─────────────────────────────────────────────────────────────────────────────
// Utilidades
// ─────────────────────────────────────────────────────────────────────────────
const BRAND = '#0d9488'

const MEAL_ORDER = ['desayuno', 'media_manana', 'almuerzo', 'merienda', 'merienda_1', 'merienda_2', 'cena', 'merienda_noche']
const MEAL_LABELS = {
  desayuno: 'Desayuno',
  media_manana: 'Media Mañana',
  almuerzo: 'Almuerzo',
  merienda: 'Merienda',
  merienda_1: 'Merienda Tarde 1',
  merienda_2: 'Merienda Tarde 2',
  cena: 'Cena',
  merienda_noche: 'Merienda Nocturna',
}

function getTokenFromPath() {
  const m = window.location.pathname.match(/^\/p\/([^/]+)/)
  return m ? decodeURIComponent(m[1]) : ''
}

function normalizePhoneForWa(raw) {
  let digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = `58${digits.slice(1)}`
  return digits
}

function parseDateOnly(raw) {
  if (!raw) return null
  const str = String(raw).slice(0, 10)
  const d = new Date(`${str}T12:00:00`)
  return Number.isNaN(d.getTime()) ? null : d
}

function fmtNum(v, dec = 1) {
  const n = Number(v)
  if (!Number.isFinite(n)) return '--'
  return Number.isInteger(n) ? String(n) : n.toFixed(dec)
}

function getMenus(plan) {
  const raw = plan?.menu
  if (Array.isArray(raw) && raw.length > 0) {
    return raw.map((m, i) => ({
      id: m?.id || `menu-${i}`,
      nombre: m?.nombre || `Menú ${i + 1}`,
      meals: (m?.meals && typeof m.meals === 'object') ? m.meals : {},
    }))
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const meals = (raw.meals && typeof raw.meals === 'object') ? raw.meals : raw
    return [{ id: 'unico', nombre: raw.nombre || 'Pauta Alimentaria', meals }]
  }
  return []
}

// ─────────────────────────────────────────────────────────────────────────────
// Pantallas de estado
// ─────────────────────────────────────────────────────────────────────────────
function Shell({ children }) {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="max-w-md mx-auto min-h-screen bg-slate-50 shadow-sm relative">{children}</div>
    </div>
  )
}

function LoadingScreen() {
  return (
    <Shell>
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: BRAND }} />
        <p className="text-sm font-medium">Cargando tu portal…</p>
      </div>
    </Shell>
  )
}

function InvalidScreen() {
  return (
    <Shell>
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-8 text-center">
        <div className="w-16 h-16 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-black text-slate-900">Enlace no disponible</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Este enlace no es válido o fue desactivado. Por favor solicita uno nuevo a tu nutricionista.
        </p>
      </div>
    </Shell>
  )
}

function PinScreen({ info, onSubmit, checking, wrongPin }) {
  const [pin, setPin] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (pin.length === 4) onSubmit(pin)
  }
  return (
    <Shell>
      <div className="min-h-screen flex flex-col items-center justify-center gap-5 px-8 text-center">
        <div className="w-16 h-16 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: BRAND }}>
          <Lock className="w-7 h-7" />
        </div>
        <div>
          {info?.clinica_nombre && (
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: BRAND }}>{info.clinica_nombre}</p>
          )}
          <h1 className="text-xl font-black text-slate-900 mt-1">Ingresa tu PIN</h1>
          <p className="text-sm text-slate-500 mt-1">
            {info?.profesional_nombre ? `${info.profesional_nombre} protegió tu portal con un PIN de 4 dígitos.` : 'Tu portal está protegido con un PIN de 4 dígitos.'}
          </p>
        </div>
        <form onSubmit={submit} className="w-full space-y-3">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            className="w-full text-center tracking-[0.6em] text-2xl font-black py-3.5 bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
          />
          {wrongPin && <p className="text-xs font-semibold text-rose-600">PIN incorrecto. Inténtalo de nuevo.</p>}
          <button
            type="submit"
            disabled={pin.length !== 4 || checking}
            className="w-full py-3.5 rounded-2xl text-white text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
            style={{ backgroundColor: BRAND }}
          >
            {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
            Entrar
          </button>
        </form>
      </div>
    </Shell>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Pestaña 1 — Mi Plan
// ─────────────────────────────────────────────────────────────────────────────
function MacroCard({ icon: Icon, label, value, unit, tone }) {
  return (
    <div className={`rounded-2xl p-3 border ${tone}`}>
      <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider opacity-80">
        <Icon className="w-3.5 h-3.5" /> {label}
      </div>
      <p className="text-xl font-black leading-tight mt-1">
        {value} <span className="text-xs font-semibold opacity-70">{unit}</span>
      </p>
    </div>
  )
}

function TabMiPlan({ data }) {
  const plan = data.plan_nutricional
  const dieto = data.dietocalculo
  const recs = data.anexos?.recomendaciones_generales || ''
  const menus = useMemo(() => getMenus(plan), [plan])
  const [menuIdx, setMenuIdx] = useState(0)

  const req = plan?.requerimientos || {}
  const macros = req.macros_g || {}
  const aguaMl = Number(req.agua_ml) > 0 ? Number(req.agua_ml) : 0
  const activeMenu = menus[Math.min(menuIdx, Math.max(menus.length - 1, 0))]

  const mealKeys = useMemo(() => {
    if (!activeMenu) return []
    const keys = Object.keys(activeMenu.meals).filter(k => Array.isArray(activeMenu.meals[k]) && activeMenu.meals[k].length > 0)
    return keys.sort((a, b) => {
      const ia = MEAL_ORDER.indexOf(a), ib = MEAL_ORDER.indexOf(b)
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
    })
  }, [activeMenu])

  const filasEq = useMemo(() => {
    if (!dieto) return []
    const eqRaw = dieto.equivalentes || {}
    const eq = (eqRaw.valores && typeof eqRaw.valores === 'object') ? eqRaw.valores : eqRaw
    const clean = (v) => {
      const r = round1(safeNum(v, 0))
      return r > 0 ? Number(r.toFixed(1)) : 0
    }
    const rows = []
    for (const g of SMAE_GRUPOS) {
      if (g.id === 'aoa_bag') continue
      if (g.id === 'aoa_mbag') {
        const t = clean(safeNum(eq?.aoa_mbag, 0) + safeNum(eq?.aoa_bag, 0))
        if (t > 0) rows.push({ id: 'proteinas', nombre: 'Proteínas', total: t })
        continue
      }
      const t = clean(eq?.[g.id])
      if (t > 0) rows.push({ id: g.id, nombre: g.nombre, total: t })
    }
    return rows
  }, [dieto])

  const recsHtml = useMemo(() => (hasRichTextContent(recs) ? sanitizeRichTextHtml(recs) : ''), [recs])

  return (
    <div className="p-4 space-y-5">
      {!plan ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-sm text-slate-500">
          Tu nutricionista aún no ha publicado un plan nutricional.
        </div>
      ) : (
        <>
          {/* Metas diarias */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">Mis metas diarias</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <MacroCard icon={Flame} label="Calorías" value={Math.round(Number(req.calorias) || 0)} unit="kcal" tone="bg-amber-50 border-amber-200 text-amber-900" />
              <MacroCard icon={Beef} label="Proteínas" value={Math.round(Number(macros.proteinas) || 0)} unit="g" tone="bg-rose-50 border-rose-200 text-rose-900" />
              <MacroCard icon={Droplets} label="Grasas" value={Math.round(Number(macros.grasas) || 0)} unit="g" tone="bg-orange-50 border-orange-200 text-orange-900" />
              <MacroCard icon={Wheat} label="Carbohidratos" value={Math.round(Number(macros.carbohidratos) || 0)} unit="g" tone="bg-lime-50 border-lime-200 text-lime-900" />
              <MacroCard icon={Sprout} label="Fibra" value={Math.round(Number(macros.fibra) || 0)} unit="g" tone="bg-emerald-50 border-emerald-200 text-emerald-900" />
              <MacroCard
                icon={Droplets}
                label="Hidratación"
                value={aguaMl > 0 ? (aguaMl / 1000).toFixed(1) : '--'}
                unit={aguaMl > 0 ? `L · ~${Math.round(aguaMl / 250)} vasos` : ''}
                tone="bg-sky-50 border-sky-200 text-sky-900"
              />
            </div>
          </section>

          {/* Menús */}
          <section className="space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">Mi menú</h2>
            {menus.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                {menus.map((m, i) => (
                  <button
                    key={m.id}
                    onClick={() => setMenuIdx(i)}
                    className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-colors ${
                      i === menuIdx ? 'text-white border-transparent' : 'bg-white text-slate-600 border-slate-200'
                    }`}
                    style={i === menuIdx ? { backgroundColor: BRAND } : undefined}
                  >
                    {m.nombre}
                  </button>
                ))}
              </div>
            )}
            {mealKeys.length === 0 ? (
              <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-2xl p-4 text-center">Sin alimentos registrados en este menú.</p>
            ) : (
              mealKeys.map((key) => (
                <div key={key} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                  <div className="px-4 py-2.5 flex items-center gap-2 border-b border-slate-100 bg-slate-50/70">
                    <Coffee className="w-4 h-4" style={{ color: BRAND }} />
                    <h3 className="text-sm font-black text-slate-900">{MEAL_LABELS[key] || key.replace(/_/g, ' ')}</h3>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {activeMenu.meals[key].map((entry, idx) => (
                      <li key={idx} className="px-4 py-2.5 text-sm">
                        {entry.tipo === 'receta' ? (
                          <div>
                            <p className="font-bold text-slate-900 flex items-center gap-1.5">
                              <Utensils className="w-3.5 h-3.5 text-indigo-500" /> {entry.nombre}
                            </p>
                            <ul className="mt-1 ml-5 space-y-0.5 list-disc text-xs text-slate-600">
                              {(entry.ingredientes || []).map((ing, i) => (
                                <li key={i}>{ing.nombre} <span className="text-slate-400">· {fmtNum(ing.cantidad, 0)} g</span></li>
                              ))}
                            </ul>
                          </div>
                        ) : (
                          <p className="flex items-center justify-between gap-3 text-slate-800">
                            <span className="font-medium">{entry.nombre}</span>
                            <span className="text-xs font-bold text-slate-500 shrink-0">{fmtNum(entry.cantidad, 0)} g</span>
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </section>
        </>
      )}

      {/* Distribución de equivalencias */}
      {filasEq.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5" /> Distribución de equivalencias
          </h2>
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] font-black uppercase tracking-wider" style={{ backgroundColor: `${BRAND}14`, color: BRAND }}>
                  <th className="text-left py-2.5 px-4">Grupo</th>
                  <th className="text-center py-2.5 px-4">Equivalencias</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filasEq.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 px-4 font-bold text-slate-800">{f.nombre}</td>
                    <td className="py-2.5 px-4 text-center font-black" style={{ color: BRAND }}>{f.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Recomendaciones */}
      {recsHtml && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" /> Recomendaciones generales
          </h2>
          <div
            className="bg-white border border-slate-200 rounded-2xl p-4 text-sm text-slate-800 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-1.5 [&_li]:my-0.5 [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
            style={{ borderLeft: `4px solid ${BRAND}` }}
            dangerouslySetInnerHTML={{ __html: recsHtml }}
          />
        </section>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Pestaña 2 — Intercambios
// ─────────────────────────────────────────────────────────────────────────────
function TabIntercambios({ data }) {
  const [query, setQuery] = useState('')
  const [openIds, setOpenIds] = useState(() => new Set())

  const excluidosSet = useMemo(
    () => new Set(Array.isArray(data.intercambios?.excluidos) ? data.intercambios.excluidos : []),
    [data.intercambios]
  )
  const notas = (data.intercambios?.notas_por_grupo && typeof data.intercambios.notas_por_grupo === 'object')
    ? data.intercambios.notas_por_grupo
    : {}
  const q = query.trim().toLowerCase()

  const grupos = useMemo(() => {
    const out = []
    for (const lista of LISTAS_INTERCAMBIOS_UCV) {
      if (lista.tipoTabla === 'lista_simple') {
        const items = (lista.alimentosSimples || []).filter((it) => {
          const id = typeof it === 'string' ? it : it.id
          const nombre = typeof it === 'string' ? it : it.nombre
          return !excluidosSet.has(id) && (!q || nombre.toLowerCase().includes(q))
        })
        if (items.length === 0) continue
        out.push({ lista, simples: items, subgrupos: [] })
      } else {
        const subgrupos = (lista.subgrupos || [])
          .map((sg) => ({
            ...sg,
            items: (sg.items || []).filter((it) =>
              !excluidosSet.has(it.id) && (!q || it.alimento.toLowerCase().includes(q) || sg.nombre.toLowerCase().includes(q))
            ),
          }))
          .filter((sg) => sg.items.length > 0)
        if (subgrupos.length === 0) continue
        out.push({ lista, simples: [], subgrupos })
      }
    }
    return out
  }, [excluidosSet, q])

  const toggle = (id) => setOpenIds((prev) => {
    const next = new Set(prev)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  return (
    <div className="p-4 space-y-4">
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar alimento (ej. cambur, queso, arroz)…"
          className="w-full pl-10 pr-9 py-3 bg-white border border-slate-200 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:border-teal-500 focus:ring-teal-500/20"
        />
        {query && (
          <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" aria-label="Limpiar">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {grupos.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-6 text-center text-sm text-slate-500">
          No se encontraron alimentos {q ? `para “${query.trim()}”` : 'disponibles'}.
        </div>
      ) : (
        grupos.map(({ lista, simples, subgrupos }) => {
          const pal = getListaColorPalette(lista)
          const isOpen = Boolean(q) || openIds.has(lista.id)
          const total = lista.tipoTabla === 'lista_simple'
            ? simples.length
            : subgrupos.reduce((a, s) => a + s.items.length, 0)
          const nota = String(notas[lista.id] || '').trim()
          const totalOriginal = getListaAlimentoIds(lista).length
          return (
            <div key={lista.id} className="rounded-2xl overflow-hidden border bg-white" style={{ borderColor: pal.border }}>
              <button
                onClick={() => toggle(lista.id)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-white"
                style={{ backgroundColor: pal.headerBg }}
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-black leading-tight">{lista.titulo}</p>
                  <p className="text-[10px] font-semibold opacity-80 mt-0.5">{total} de {totalOriginal} alimentos</p>
                </div>
                {isOpen ? <ChevronUp className="w-5 h-5 shrink-0" /> : <ChevronDown className="w-5 h-5 shrink-0" />}
              </button>

              {isOpen && (
                <div className="p-3 space-y-3">
                  {lista.aporteResumen && (
                    <p className="text-[11px] leading-relaxed rounded-xl px-3 py-2 border" style={{ backgroundColor: pal.softBg, borderColor: pal.border, color: pal.text }}>
                      {lista.aporteResumen}
                    </p>
                  )}

                  {lista.tipoTabla === 'lista_simple' ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {simples.map((it, i) => (
                        <div key={(typeof it === 'string' ? it : it.id) || i} className="text-xs font-medium text-slate-800 px-2.5 py-1.5 rounded-lg" style={{ backgroundColor: pal.softBg }}>
                          {typeof it === 'string' ? it : it.nombre}
                        </div>
                      ))}
                    </div>
                  ) : (
                    subgrupos.map((sg) => (
                      <div key={sg.id} className="rounded-xl border overflow-hidden" style={{ borderColor: pal.border }}>
                        <p className="px-3 py-1.5 text-[11px] font-black uppercase tracking-wide" style={{ backgroundColor: pal.softBg, color: pal.text }}>
                          {sg.nombre}
                        </p>
                        <ul className="divide-y divide-slate-100">
                          {sg.items.map((it) => (
                            <li key={it.id} className="px-3 py-2 flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-[13px] font-semibold text-slate-800 leading-snug">{it.alimento}</p>
                                <p className="text-[11px] text-slate-500">{it.medidaPractica}</p>
                              </div>
                              <span className="text-[11px] font-black shrink-0" style={{ color: pal.accent }}>
                                {it.gramosCc && it.gramosCc !== '-' ? `${it.gramosCc} g/cc` : ''}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))
                  )}

                  {Array.isArray(lista.tipsNutricionales) && lista.tipsNutricionales.length > 0 && (
                    <div className="rounded-xl border px-3 py-2 text-[11px] text-slate-700" style={{ backgroundColor: pal.softBg, borderColor: pal.border }}>
                      <p className="font-black uppercase tracking-wider mb-1" style={{ color: pal.text }}>Tips nutricionales</p>
                      <ul className="space-y-0.5">
                        {lista.tipsNutricionales.map((t, i) => <li key={i}>• {t}</li>)}
                      </ul>
                    </div>
                  )}

                  {nota && (
                    <div className="rounded-xl border px-3.5 py-3 text-xs text-slate-800" style={{ backgroundColor: pal.softBg, borderColor: pal.border, borderLeft: `4px solid ${pal.accent}` }}>
                      <p className="text-[10px] font-black uppercase tracking-wider mb-1" style={{ color: pal.text }}>Nota clínica para ti</p>
                      <p className="whitespace-pre-line leading-relaxed font-medium">{nota}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Pestaña 5 — Mi Progreso (incluye Auto-registro de Peso en Casa)
// ─────────────────────────────────────────────────────────────────────────────
function TabProgreso({ data, token, pin = null }) {
  const [zoomUrl, setZoomUrl] = useState(null)
  const [pesosCasa, setPesosCasa] = useState([])
  const [loadingPesos, setLoadingPesos] = useState(true)
  const [pesoInput, setPesoInput] = useState('')
  const [fechaInput, setFechaInput] = useState(() => getTodayLocalISO())
  const [notaInput, setNotaInput] = useState('')
  const [savingPeso, setSavingPeso] = useState(false)
  const [pesoSaved, setPesoSaved] = useState(false)
  const [pesoError, setPesoError] = useState(null)

  const evol = useMemo(() => (Array.isArray(data.evolucion) ? data.evolucion : []), [data.evolucion])
  const urls = Array.isArray(data.anexos?.informe_antropometrico_urls) ? data.anexos.informe_antropometrico_urls : []
  const cita = data.proxima_cita

  const fetchPesosCasa = useCallback(async () => {
    if (!token) return
    setLoadingPesos(true)
    try {
      const { data: res, error } = await supabase.rpc('fn_obtener_pesos_casa', {
        p_token: token,
        p_pin: pin || null,
      })
      if (error) throw error
      if (Array.isArray(res?.items)) setPesosCasa(res.items)
    } catch (err) {
      console.warn('No se pudieron cargar pesos en casa:', err)
    } finally {
      setLoadingPesos(false)
    }
  }, [token, pin])

  useEffect(() => {
    fetchPesosCasa()
  }, [fetchPesosCasa])

  const handleGuardarPesoCasa = async (e) => {
    e.preventDefault()
    const num = parseFloat(String(pesoInput).replace(',', '.'))
    if (!Number.isFinite(num) || num <= 0 || num >= 500) {
      setPesoError('Ingresa un peso válido en kg.')
      return
    }
    setSavingPeso(true)
    setPesoError(null)
    setPesoSaved(false)
    try {
      const { data: res, error } = await supabase.rpc('fn_guardar_peso_casa', {
        p_token: token,
        p_fecha: fechaInput || getTodayLocalISO(),
        p_peso_kg: num,
        p_nota: notaInput.trim() || null,
        p_pin: pin || null,
      })
      if (error) throw error
      if (res?.error) throw new Error('No se pudo guardar el peso.')
      setPesoInput('')
      setNotaInput('')
      setPesoSaved(true)
      setTimeout(() => setPesoSaved(false), 2500)
      fetchPesosCasa()
    } catch (err) {
      console.error('Error guardando peso en casa:', err)
      setPesoError(err?.message || 'Error al guardar.')
    } finally {
      setSavingPeso(false)
    }
  }

  const chartData = useMemo(() => evol
    .filter((m) => m.peso_kg != null)
    .map((m) => ({
      fecha: (parseDateOnly(m.fecha) || new Date()).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
      peso: Number(m.peso_kg),
    })), [evol])

  const ultima = evol.length > 0 ? evol[evol.length - 1] : null
  const peso = ultima?.peso_kg != null ? Number(ultima.peso_kg) : null
  const grasa = ultima?.masa_grasa_pct != null ? Number(ultima.masa_grasa_pct) : null
  const musculoKg = ultima?.masa_muscular_kg != null ? Number(ultima.masa_muscular_kg) : null
  const musculoPct = peso && musculoKg != null ? (musculoKg / peso) * 100 : null

  const citaFecha = cita?.fecha ? parseDateOnly(cita.fecha) : null

  return (
    <div className="p-4 space-y-5">
      {/* Próxima cita */}
      <div className="rounded-2xl p-4 text-white flex items-center gap-3.5" style={{ background: `linear-gradient(135deg, ${BRAND}, #0f766e)` }}>
        <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
          <CalendarCheck className="w-6 h-6" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-widest opacity-80">Próxima cita</p>
          {citaFecha ? (
            <p className="text-sm font-black leading-snug capitalize">
              {citaFecha.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}
              {cita.hora ? ` · ${String(cita.hora).slice(0, 5)}` : ''}
            </p>
          ) : (
            <p className="text-sm font-bold">Sin cita programada</p>
          )}
        </div>
      </div>

      {/* Composición actual */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">Mi composición actual</h2>
        {ultima ? (
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white border border-slate-200 rounded-2xl p-3 text-center">
              <p className="text-[10px] font-bold uppercase text-slate-400">Peso</p>
              <p className="text-lg font-black text-slate-900 mt-0.5">{peso != null ? fmtNum(peso) : '--'}<span className="text-[10px] text-slate-400"> kg</span></p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3 text-center">
              <p className="text-[10px] font-bold uppercase text-rose-500">% Grasa</p>
              <p className="text-lg font-black text-rose-600 mt-0.5">{grasa != null ? fmtNum(grasa) : '--'}<span className="text-[10px]"> %</span></p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-3 text-center">
              <p className="text-[10px] font-bold uppercase" style={{ color: BRAND }}>% Músculo</p>
              <p className="text-lg font-black mt-0.5" style={{ color: BRAND }}>{musculoPct != null ? fmtNum(musculoPct) : '--'}<span className="text-[10px]"> %</span></p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500 bg-white border border-dashed border-slate-300 rounded-2xl p-4 text-center">Aún no hay mediciones registradas.</p>
        )}
      </section>

      {/* Evolución de peso */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5" /> Evolución de mi peso
        </h2>
        {chartData.length < 2 ? (
          <p className="text-sm text-slate-500 bg-white border border-dashed border-slate-300 rounded-2xl p-4 text-center">
            Tu gráfica aparecerá después de tu segunda medición.
          </p>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-3 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="fecha" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v) => [`${v} kg`, 'Peso']} />
                <Line type="monotone" dataKey="peso" stroke={BRAND} strokeWidth={3} dot={{ r: 4, fill: '#fff', strokeWidth: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {/* Auto-registro de peso en casa */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-black text-slate-900">Registrar mi peso en casa</h2>
              <p className="text-[11px] text-slate-500">Separado de tus mediciones oficiales en consulta.</p>
            </div>
          </div>
          {pesoSaved && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
              <Check className="w-3.5 h-3.5" /> Guardado
            </span>
          )}
        </div>

        <form onSubmit={handleGuardarPesoCasa} className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Peso (kg)</label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="1"
                max="499"
                value={pesoInput}
                onChange={(e) => setPesoInput(e.target.value)}
                placeholder="Ej. 68.5"
                className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-500"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Fecha</label>
              <input
                type="date"
                max={getTodayLocalISO()}
                value={fechaInput}
                onChange={(e) => setFechaInput(e.target.value)}
                className="w-full px-3 py-2 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-500"
              />
            </div>
          </div>
          <input
            type="text"
            value={notaInput}
            onChange={(e) => setNotaInput(e.target.value)}
            placeholder="Nota opcional (ej. en ayunas)"
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:border-teal-500"
          />
          {pesoError && <p className="text-xs font-semibold text-rose-600">{pesoError}</p>}
          <button
            type="submit"
            disabled={savingPeso}
            className="w-full py-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer"
            style={{ backgroundColor: BRAND }}
          >
            {savingPeso ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scale className="w-3.5 h-3.5" />}
            {savingPeso ? 'Guardando…' : 'Guardar peso en casa'}
          </button>
        </form>

        {!loadingPesos && pesosCasa.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Historial reciente</p>
            <ul className="divide-y divide-slate-100">
              {pesosCasa.slice(0, 6).map((item) => (
                <li key={item.id || item.fecha} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-700">
                      {(parseDateOnly(item.fecha) || new Date()).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </span>
                    <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      Peso en casa
                    </span>
                    {item.nota && <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.nota}</p>}
                  </div>
                  <span className="text-sm font-black text-slate-900 shrink-0">{fmtNum(item.peso_kg)} kg</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Informe antropométrico */}
      {urls.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5" /> Informe antropométrico
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {urls.map((u, i) => (
              <button key={`${u}-${i}`} onClick={() => setZoomUrl(u)} className="aspect-[3/4] bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <img src={u} alt={`Informe antropométrico ${i + 1}`} className="w-full h-full object-contain p-1" loading="lazy" />
              </button>
            ))}
          </div>
        </section>
      )}

      {zoomUrl && (
        <div className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-3" onClick={() => setZoomUrl(null)}>
          <button className="absolute top-4 right-4 text-white p-2 rounded-full bg-white/10" aria-label="Cerrar">
            <X className="w-6 h-6" />
          </button>
          <img src={zoomUrl} alt="Informe ampliado" className="max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Pestañas (Fase 4: Hoy, Plan, Compras, Intercambios, Progreso)
// ─────────────────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'hoy', label: 'Hoy', icon: ClipboardCheck, component: TabHoy },
  { id: 'plan', label: 'Plan', icon: Utensils, component: TabMiPlan },
  { id: 'compras', label: 'Compras', icon: ShoppingCart, component: TabComprasPortal },
  { id: 'intercambios', label: 'Interc.', icon: ArrowLeftRight, component: TabIntercambios },
  { id: 'progreso', label: 'Progreso', icon: TrendingUp, component: TabProgreso },
]

// ─────────────────────────────────────────────────────────────────────────────
// Página principal
// ─────────────────────────────────────────────────────────────────────────────
export default function PortalPaciente() {
  const token = useMemo(() => getTokenFromPath(), [])
  const pinKey = `nuvi_portal_pin_${token}`
  const [status, setStatus] = useState('loading') // loading | invalid | pin | ok
  const [data, setData] = useState(null)
  const [activePin, setActivePin] = useState(null)
  const [pinInfo, setPinInfo] = useState(null)
  const [wrongPin, setWrongPin] = useState(false)
  const [checking, setChecking] = useState(false)
  const [activeTab, setActiveTab] = useState('hoy')

  // PWA install prompt banner
  const [deferredPrompt, setDeferredPrompt] = useState(null)
  const [showInstallBanner, setShowInstallBanner] = useState(false)
  const [isIosDevice, setIsIosDevice] = useState(false)

  useEffect(() => {
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
    const dismissed = localStorage.getItem('nuvi_pwa_banner_dismissed') === '1'
    if (isStandalone || dismissed) return

    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream
    setIsIosDevice(ios)
    if (ios) {
      setShowInstallBanner(true)
    }

    const onBeforeInstall = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setShowInstallBanner(true)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall)
  }, [])

  const handleInstallPwa = async () => {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    try {
      await deferredPrompt.userChoice
    } catch {
      // ignorar
    }
    setDeferredPrompt(null)
    setShowInstallBanner(false)
  }

  const handleDismissPwaBanner = () => {
    localStorage.setItem('nuvi_pwa_banner_dismissed', '1')
    setShowInstallBanner(false)
  }

  const cargar = useCallback(async (pin = null) => {
    try {
      const { data: res, error } = await supabase.rpc('fn_obtener_portal_paciente', {
        p_token: token,
        p_pin: pin,
      })
      if (error) throw error
      if (!res || res.error) {
        setStatus('invalid')
        return
      }
      if (res.requires_pin) {
        if (pin) setWrongPin(true)
        sessionStorage.removeItem(pinKey)
        setPinInfo(res)
        setStatus('pin')
        return
      }
      if (pin) {
        sessionStorage.setItem(pinKey, pin)
        setActivePin(pin)
      }
      setWrongPin(false)
      try {
        if (token) localStorage.setItem('nuvi_patient_portal_token', token)
      } catch {
        // localStorage no disponible
      }
      setData(res)
      setStatus('ok')
    } catch (err) {
      console.error('Error cargando portal del paciente:', err)
      setStatus('invalid')
    }
  }, [token, pinKey])

  useEffect(() => {
    if (!token) {
      setStatus('invalid')
      return
    }
    cargar(sessionStorage.getItem(pinKey))
  }, [token, pinKey, cargar])

  // Manifest dinámico para que al instalar en Android/Chrome use /p/:token como start_url
  useEffect(() => {
    if (!token) return
    const manifestObj = {
      name: 'Nuvi — Portal de Nutrición',
      short_name: 'Nuvi',
      description: 'Tu plan nutricional, diario de comidas, intercambios y seguimiento en un solo lugar.',
      start_url: `${window.location.origin}/p/${encodeURIComponent(token)}`,
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#f8fafc',
      theme_color: BRAND,
      icons: [
        {
          src: `${window.location.origin}/nuvi-icon.svg`,
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any maskable',
        },
        {
          src: `${window.location.origin}/favicon.svg`,
          sizes: 'any',
          type: 'image/svg+xml',
        },
      ],
    }

    const blob = new Blob([JSON.stringify(manifestObj)], { type: 'application/manifest+json' })
    const blobUrl = URL.createObjectURL(blob)
    let link = document.querySelector('link[rel="manifest"]')
    const created = !link
    const prevHref = link ? link.getAttribute('href') : null

    if (!link) {
      link = document.createElement('link')
      link.setAttribute('rel', 'manifest')
      document.head.appendChild(link)
    }
    link.setAttribute('href', blobUrl)

    return () => {
      if (created && link.parentNode) {
        link.parentNode.removeChild(link)
      } else if (link) {
        link.setAttribute('href', prevHref || '/manifest.json')
      }
      URL.revokeObjectURL(blobUrl)
    }
  }, [token])

  const handlePin = async (pin) => {
    setChecking(true)
    await cargar(pin)
    setChecking(false)
  }

  if (status === 'loading') return <LoadingScreen />
  if (status === 'invalid') return <InvalidScreen />
  if (status === 'pin') return <PinScreen info={pinInfo} onSubmit={handlePin} checking={checking} wrongPin={wrongPin} />

  const prof = data.profesional || {}
  const pac = data.paciente || {}
  const ActiveComponent = (TABS.find((t) => t.id === activeTab) || TABS[0]).component
  const waPhone = normalizePhoneForWa(prof.telefono_contacto)
  const waUrl = waPhone
    ? `https://wa.me/${waPhone}?text=${encodeURIComponent(`Hola${prof.nombre_completo ? ` ${prof.nombre_completo}` : ''}, te escribo desde mi portal de Nuvi.`)}`
    : null
  const initials = (prof.nombre_completo || 'N').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

  return (
    <Shell>
      <div className="pb-24">
        {/* Banner discreto PWA */}
        {showInstallBanner && (
          <div className="bg-teal-900 text-white px-4 py-2 flex items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0 flex-1">
              <p className="font-bold truncate">Añade tu portal a la pantalla de inicio</p>
              {isIosDevice && !deferredPrompt && (
                <p className="text-teal-100 text-[10px]">Toca Compartir → Agregar a inicio</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="inline-flex items-center gap-1 bg-white text-teal-900 font-extrabold px-2.5 py-1 rounded-full text-[10px] cursor-pointer"
                >
                  <Download className="w-3 h-3" /> Instalar
                </button>
              )}
              <button
                type="button"
                onClick={handleDismissPwaBanner}
                className="p-1 text-teal-200 hover:text-white cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Encabezado white-label */}
        <header className="px-5 pt-6 pb-5 text-white rounded-b-3xl" style={{ background: `linear-gradient(160deg, ${BRAND}, #0f766e)` }}>
          <div className="flex items-center gap-3">
            {prof.avatar_url ? (
              <img src={prof.avatar_url} alt={prof.nombre_completo || 'Nutricionista'} className="w-14 h-14 rounded-full object-cover border-2 border-white/70 shrink-0" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-white/20 border-2 border-white/50 flex items-center justify-center font-black text-lg shrink-0">{initials}</div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-black leading-tight truncate">{prof.nombre_completo || 'Tu nutricionista'}</p>
              {prof.especialidad && <p className="text-[11px] font-semibold opacity-90 truncate">{prof.especialidad}</p>}
              {prof.clinica_nombre && <p className="text-[10px] font-bold uppercase tracking-widest opacity-80 truncate">{prof.clinica_nombre}</p>}
            </div>
          </div>
          <div className="mt-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold opacity-80">Bienvenido a tu portal</p>
              <h1 className="text-2xl font-black leading-tight">Hola, {pac.primer_nombre || pac.nombre_completo || 'paciente'} 👋</h1>
            </div>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1.5 bg-white text-emerald-700 text-xs font-bold px-3.5 py-2.5 rounded-full shadow-sm"
              >
                <MessageCircle className="w-4 h-4" /> Escribir
              </a>
            )}
          </div>
        </header>

        <ActiveComponent data={data} token={token} pin={activePin} />

        {prof.clinica_direccion && (
          <p className="px-5 pt-2 text-center text-[11px] text-slate-400">{prof.clinica_nombre ? `${prof.clinica_nombre} · ` : ''}{prof.clinica_direccion}</p>
        )}
      </div>

      {/* Navegación inferior fija */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white border-t border-slate-200 grid grid-cols-5 z-50 pb-[env(safe-area-inset-bottom)]">
        {TABS.map((t) => {
          const Icon = t.icon
          const active = t.id === activeTab
          return (
            <button
              key={t.id}
              onClick={() => { setActiveTab(t.id); window.scrollTo({ top: 0 }) }}
              className="flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold transition-colors"
              style={{ color: active ? BRAND : '#94a3b8' }}
            >
              <Icon className="w-5 h-5" />
              {t.label}
            </button>
          )
        })}
      </nav>
    </Shell>
  )
}
