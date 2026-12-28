import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { fetchPerfilProfesionalActual } from '../lib/pdfBranding'
import NotificacionesPortalBell from '../components/NotificacionesPortalBell'
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  Settings, 
  Menu, 
  X, 
  LogOut,
  ChevronDown,
  Building,
  MapPin,
  Apple,
  Bookmark
} from 'lucide-react'

export default function DashboardLayout({ session, tenantName, userName }) {
  const navigate = useNavigate()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false)
  const [isClinicModalOpen, setIsClinicModalOpen] = useState(false)
  const [perfilPro, setPerfilPro] = useState(null)
  const clinicDropdownRef = useRef(null)

  useEffect(() => {
    let active = true
    const loadPerfil = () => {
      fetchPerfilProfesionalActual().then((p) => {
        if (active && p) setPerfilPro(p)
      })
    }
    loadPerfil()

    const handlePerfilUpdated = (e) => {
      const detail = e?.detail
      if (!detail || typeof detail !== 'object') {
        loadPerfil()
        return
      }
      setPerfilPro((prev) => ({
        ...(prev || {}),
        nombre_completo: detail.nombre_completo ?? prev?.nombre_completo ?? '',
        especialidad: detail.especialidad ?? prev?.especialidad ?? '',
        clinica_nombre: String(detail.clinica_nombre || '').trim(),
        clinica_direccion: String(detail.clinica_direccion || '').trim(),
        clinica: String(detail.clinica_nombre || '').trim(),
      }))
    }
    window.addEventListener('nuvi:perfil-profesional-updated', handlePerfilUpdated)
    return () => {
      active = false
      window.removeEventListener('nuvi:perfil-profesional-updated', handlePerfilUpdated)
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (!isClinicModalOpen) return
    const handleOutside = (e) => {
      if (clinicDropdownRef.current && !clinicDropdownRef.current.contains(e.target)) {
        setIsClinicModalOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [isClinicModalOpen])

  const clinicDisplayName = perfilPro?.clinica_nombre || tenantName || 'Mi Consultorio'
  const clinicDisplayAddress = perfilPro?.clinica_direccion || ''

  const handleLogout = async () => {
    await supabase.auth.signOut()
    // Vite / App.jsx state will handle rendering <Auth />
  }

  const navigation = [
    { name: 'Inicio', href: '/', icon: LayoutDashboard },
    { name: 'Pacientes', href: '/pacientes', icon: Users },
    { name: 'Agenda', href: '/agenda', icon: Calendar },
    { name: 'Alimentos', href: '/alimentos', icon: Apple },
    { name: 'Recetas', href: '/recetas', icon: Bookmark },
    { name: 'Configuración', href: '/configuracion', icon: Settings },
  ]

  // Obtener el nombre para mostrar
  const displayName = userName || 
    (session?.user?.user_metadata?.first_name 
      ? `${session.user.user_metadata.first_name} ${session.user.user_metadata.last_name || ''}`
      : 'Nutricionista');

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* ── Sidebar (Escritorio) ───────────────────────────────────────────── */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 flex items-center px-6 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 12h4m4-4v8M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0z" />
              </svg>
            </div>
            <span className="text-xl font-bold text-slate-900 tracking-tight">Nuvi</span>
          </div>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1">
          {navigation.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              <span className="flex-1">{item.name}</span>
              {item.badge && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-700">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* ── Menú Móvil (Overlay) ───────────────────────────────────────────── */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-sm bg-white h-full flex flex-col shadow-xl">
            <div className="h-16 flex items-center justify-between px-6 border-b border-slate-200">
              <span className="text-xl font-bold text-slate-900 tracking-tight">Nuvi</span>
              <button onClick={() => setIsMobileMenuOpen(false)} className="text-slate-500 hover:text-slate-700">
                <X className="w-6 h-6" />
              </button>
            </div>
            <nav className="flex-1 px-4 py-6 space-y-1">
              {navigation.map((item) => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-teal-50 text-teal-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <item.icon className="w-5 h-5" />
                  <span className="flex-1">{item.name}</span>
                  {item.badge && (
                    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-700">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* ── Contenido Principal ────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Header Superior */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 z-10 relative">
          
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden text-slate-500 hover:text-slate-700 p-1 -ml-1 rounded-lg hover:bg-slate-100 shrink-0 cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu className="w-6 h-6" />
            </button>
            
            <div ref={clinicDropdownRef} className="relative min-w-0">
              <button
                type="button"
                onClick={() => setIsClinicModalOpen(v => !v)}
                className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 font-semibold px-2 sm:px-2.5 py-1.5 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200 transition-colors cursor-pointer max-w-full"
                title="Información de tu clínica / consultorio"
              >
                <Building className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="truncate max-w-[140px] sm:max-w-[260px]">{clinicDisplayName}</span>
              </button>

              {isClinicModalOpen && (
                <div className="absolute left-0 mt-2 w-[calc(100vw-2rem)] sm:w-72 max-w-xs bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50 space-y-3 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-xl bg-teal-50 text-teal-700 border border-teal-100 shrink-0">
                      <Building className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Clínica / Consultorio
                      </p>
                      <p className="text-sm font-bold text-slate-900 leading-snug break-words">
                        {clinicDisplayName}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 pt-2 border-t border-slate-100">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {clinicDisplayAddress || (
                        <span className="text-slate-400 italic">Sin dirección registrada todavía</span>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsClinicModalOpen(false)
                      navigate('/configuracion')
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Editar clínica y dirección
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <NotificacionesPortalBell session={session} />
            {/* Perfil Dropdown */}
            <div className="relative">
              <button 
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                className="flex items-center gap-2 hover:bg-slate-50 px-2 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 bg-teal-100 rounded-full flex items-center justify-center text-teal-700 font-bold text-sm">
                  {session?.user?.email?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="hidden sm:flex flex-col items-start mr-1">
                  <span className="text-sm font-medium text-slate-700 leading-tight">Mi Perfil</span>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {isProfileDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1 z-50">
                  <div className="px-4 py-3 border-b border-slate-100">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{session?.user?.email}</p>
                  </div>
                  <div className="p-1">
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Cerrar Sesión
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Área de contenido para react-router */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
