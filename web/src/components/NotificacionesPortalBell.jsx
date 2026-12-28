import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, Camera, Utensils, Scale, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'

const STORAGE_KEY = 'nuvi_notif_last_seen'

function formatRelativeDay(iso) {
  if (!iso) return ''
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return ''
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const startTarget = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime()
  const diffDays = Math.round((startToday - startTarget) / (1000 * 60 * 60 * 24))
  if (diffDays <= 0) return 'Hoy'
  if (diffDays === 1) return 'Ayer'
  return dt.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
}

export default function NotificacionesPortalBell({ session }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [items, setItems] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const containerRef = useRef(null)

  const fetchNotificaciones = useCallback(async () => {
    const userId = session?.user?.id
    if (!userId) return
    setLoading(true)
    try {
      const { data: myProfile } = await supabase
        .from('profiles')
        .select('tenant_id')
        .eq('id', userId)
        .maybeSingle()

      const tenantId = myProfile?.tenant_id
      if (!tenantId) {
        setItems([])
        setUnreadCount(0)
        return
      }

      const sevenDaysAgo = new Date()
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
      const sinceDate = sevenDaysAgo.toISOString().slice(0, 10)
      const sinceTs = sevenDaysAgo.toISOString()

      const [diarioRes, pesoRes] = await Promise.all([
        supabase
          .from('portal_diario_paciente')
          .select('id, paciente_id, fecha, comidas, fotos_comidas, updated_at')
          .eq('tenant_id', tenantId)
          .gte('fecha', sinceDate)
          .order('updated_at', { ascending: false })
          .limit(12),
        supabase
          .from('portal_peso_casa')
          .select('id, paciente_id, fecha, peso_kg, created_at')
          .eq('tenant_id', tenantId)
          .gte('created_at', sinceTs)
          .order('created_at', { ascending: false })
          .limit(10),
      ])

      const diarios = Array.isArray(diarioRes.data) ? diarioRes.data : []
      const pesos = Array.isArray(pesoRes.data) ? pesoRes.data : []

      const pacienteIds = Array.from(new Set([
        ...diarios.map((d) => d.paciente_id),
        ...pesos.map((p) => p.paciente_id),
      ].filter(Boolean)))

      const nameMap = new Map()
      if (pacienteIds.length > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, first_name, last_name')
          .eq('tenant_id', tenantId)
          .in('id', pacienteIds)
        for (const pr of profiles || []) {
          nameMap.set(pr.id, `${pr.first_name || ''} ${pr.last_name || ''}`.trim() || 'Paciente')
        }
      }

      const events = []
      for (const d of diarios) {
        const nombre = nameMap.get(d.paciente_id) || 'Paciente'
        const fotosCount = Array.isArray(d.fotos_comidas) ? d.fotos_comidas.length : 0
        const comidasCount = Array.isArray(d.comidas) ? d.comidas.length : 0
        if (fotosCount === 0 && comidasCount === 0) continue

        events.push({
          id: `diario_${d.id}`,
          type: fotosCount > 0 ? 'foto' : 'comida',
          pacienteId: d.paciente_id,
          ts: d.updated_at || `${d.fecha}T12:00:00Z`,
          texto: fotosCount > 0
            ? `${nombre} subió ${fotosCount} ${fotosCount === 1 ? 'foto de plato' : 'fotos de platos'}`
            : `${nombre} registró ${comidasCount} ${comidasCount === 1 ? 'comida' : 'comidas'}`,
        })
      }

      for (const p of pesos) {
        const nombre = nameMap.get(p.paciente_id) || 'Paciente'
        events.push({
          id: `peso_${p.id}`,
          type: 'peso',
          pacienteId: p.paciente_id,
          ts: p.created_at || `${p.fecha}T12:00:00Z`,
          texto: `${nombre} registró su peso en casa (${Number(p.peso_kg).toFixed(1)} kg)`,
        })
      }

      events.sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
      const top = events.slice(0, 10)
      setItems(top)

      let lastSeen = 0
      try {
        lastSeen = Number(localStorage.getItem(STORAGE_KEY) || 0)
      } catch {
        lastSeen = 0
      }
      const unread = top.filter((ev) => new Date(ev.ts).getTime() > lastSeen).length
      setUnreadCount(unread)
    } catch (err) {
      console.warn('No se pudieron cargar notificaciones del portal:', err)
    } finally {
      setLoading(false)
    }
  }, [session?.user?.id])

  useEffect(() => {
    fetchNotificaciones()
  }, [fetchNotificaciones])

  useEffect(() => {
    if (!open) return
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const handleToggle = () => {
    const next = !open
    setOpen(next)
    if (next) {
      try {
        localStorage.setItem(STORAGE_KEY, String(Date.now()))
      } catch {
        // localStorage no disponible
      }
      setUnreadCount(0)
      fetchNotificaciones()
    }
  }

  const handleClickItem = (item) => {
    setOpen(false)
    navigate(`/pacientes/${item.pacienteId}`, { state: { initialTab: 'adherencia' } })
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className="relative p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
        aria-label="Notificaciones del portal"
        title="Actividad reciente de pacientes"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-700">
              Actividad del Portal
            </h3>
            <span className="text-[10px] font-semibold text-slate-400">Últimos 7 días</span>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading && items.length === 0 ? (
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
                Cargando actividad…
              </div>
            ) : items.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-slate-400">
                No hay registros recientes de pacientes en los últimos 7 días.
              </div>
            ) : (
              items.map((item) => {
                const Icon = item.type === 'foto' ? Camera : item.type === 'peso' ? Scale : Utensils
                const tone = item.type === 'foto'
                  ? 'bg-teal-50 text-teal-600'
                  : item.type === 'peso'
                    ? 'bg-indigo-50 text-indigo-600'
                    : 'bg-emerald-50 text-emerald-600'
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleClickItem(item)}
                    className="w-full px-4 py-3 flex items-start gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800 leading-snug">{item.texto}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{formatRelativeDay(item.ts)}</p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
