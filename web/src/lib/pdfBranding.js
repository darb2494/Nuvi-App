import { supabase } from './supabaseClient'

export const PDF_THEME_STORAGE_KEY = 'nuvi_pdf_theme_prefs'

export const PDF_COLOR_PALETTES = [
  { id: 'teal',    name: 'Teal Nuvi',           hex: '#0d9488' },
  { id: 'blue',    name: 'Azul Clínico',        hex: '#2563eb' },
  { id: 'emerald', name: 'Esmeralda Salud',     hex: '#059669' },
  { id: 'purple',  name: 'Ciruela / Lavanda',   hex: '#7c3aed' },
  { id: 'orange',  name: 'Terracota Cálido',    hex: '#ea580c' },
  { id: 'slate',   name: 'Grafito Minimalista', hex: '#334155' },
]

export const DEFAULT_THEME_CONFIG = {
  colorPrimario:      '#0d9488',
  estiloEncabezado:   'clean', // 'clean' | 'banda'
  mostrarLogo:        true,
  posicionFirmaSello: 'todas', // 'todas' | 'final' | 'ocultar'
  mostrarContacto:    true,
}

export function normalizeHexColor(val, fallback = '#0d9488') {
  if (typeof val !== 'string') return fallback
  const trimmed = val.trim()
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : fallback
}

export function hexToRgba(hex, alpha = 1) {
  const clean = normalizeHexColor(hex, '#0d9488').slice(1)
  const r = parseInt(clean.slice(0, 2), 16)
  const g = parseInt(clean.slice(2, 4), 16)
  const b = parseInt(clean.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function loadPdfThemePrefs() {
  try {
    const raw = localStorage.getItem(PDF_THEME_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_THEME_CONFIG }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_THEME_CONFIG }
    return {
      colorPrimario: normalizeHexColor(parsed.colorPrimario, DEFAULT_THEME_CONFIG.colorPrimario),
      estiloEncabezado: parsed.estiloEncabezado === 'banda' ? 'banda' : 'clean',
      mostrarLogo: typeof parsed.mostrarLogo === 'boolean' ? parsed.mostrarLogo : DEFAULT_THEME_CONFIG.mostrarLogo,
      posicionFirmaSello: ['todas', 'final', 'ocultar'].includes(parsed.posicionFirmaSello)
        ? parsed.posicionFirmaSello
        : DEFAULT_THEME_CONFIG.posicionFirmaSello,
      mostrarContacto: typeof parsed.mostrarContacto === 'boolean'
        ? parsed.mostrarContacto
        : DEFAULT_THEME_CONFIG.mostrarContacto,
      _hasSavedMostrarLogo: typeof parsed.mostrarLogo === 'boolean',
    }
  } catch {
    return { ...DEFAULT_THEME_CONFIG }
  }
}

export function savePdfThemePrefs(prefs) {
  try {
    const clean = {
      colorPrimario: normalizeHexColor(prefs?.colorPrimario, DEFAULT_THEME_CONFIG.colorPrimario),
      estiloEncabezado: prefs?.estiloEncabezado === 'banda' ? 'banda' : 'clean',
      mostrarLogo: Boolean(prefs?.mostrarLogo),
      posicionFirmaSello: ['todas', 'final', 'ocultar'].includes(prefs?.posicionFirmaSello)
        ? prefs.posicionFirmaSello
        : DEFAULT_THEME_CONFIG.posicionFirmaSello,
      mostrarContacto: prefs?.mostrarContacto !== false,
    }
    localStorage.setItem(PDF_THEME_STORAGE_KEY, JSON.stringify(clean))
  } catch {
    // fallback silencioso si localStorage no está disponible
  }
}

export function getInitials(name) {
  const clean = String(name || '').trim()
  if (!clean) return 'NV'
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0])
    .join('')
    .toUpperCase()
}

export function buildCredencialesLinea(perfil = null) {
  if (!perfil || typeof perfil !== 'object') return ''
  const items = []
  if (perfil.cedula && String(perfil.cedula).trim()) {
    items.push(`C.I.: ${String(perfil.cedula).trim()}`)
  }
  if (perfil.mpps && String(perfil.mpps).trim()) {
    items.push(`M.P.P.S.: ${String(perfil.mpps).trim()}`)
  }
  if (perfil.cndv && String(perfil.cndv).trim()) {
    items.push(`C.N.D.V.: ${String(perfil.cndv).trim()}`)
  }
  return items.join(' · ')
}

export function buildAcreditacionLinea(perfil = null) {
  if (!perfil || typeof perfil !== 'object') return ''
  const creds = buildCredencialesLinea(perfil)
  const parts = []
  if (creds) parts.push(creds)
  if (perfil.colegio) parts.push(perfil.colegio)
  if (perfil.numero_colegiado) parts.push(`Col. / Reg. ${perfil.numero_colegiado}`)
  return parts.join(' · ')
}

export async function fetchPerfilProfesionalActual() {
  try {
    const { data: authData } = await supabase.auth.getUser()
    const user = authData?.user
    if (!user?.id) return null

    // Consulta real a perfiles_profesionales (usando select('*') como Configuracion.jsx)
    const { data: ppData, error: ppError } = await supabase
      .from('perfiles_profesionales')
      .select('*')
      .eq('id', user.id)
      .maybeSingle()

    if (ppError) {
      console.warn('No se pudo leer perfiles_profesionales:', ppError.message)
    }

    // Fallback seguro a profiles + tenants
    let profileRow = null
    try {
      const { data: prof } = await supabase
        .from('profiles')
        .select('first_name, last_name, phone, avatar_url, tenant_id, tenants(name)')
        .eq('id', user.id)
        .maybeSingle()
      profileRow = prof || null
    } catch {
      profileRow = null
    }

    const pp = ppData || {}
    const tenantObj = Array.isArray(profileRow?.tenants)
      ? profileRow.tenants[0]
      : profileRow?.tenants

    const nameFromProfile = profileRow
      ? `${profileRow.first_name || ''} ${profileRow.last_name || ''}`.trim()
      : ''

    const clinicaNombre = String(pp.clinica_nombre || pp.clinica || pp.consultorio || '').trim()
    const clinicaDireccion = String(pp.clinica_direccion || pp.direccion_clinica || pp.direccion || '').trim()

    return {
      id:                user.id,
      nombre_completo:   String(pp.nombre_completo || nameFromProfile || '').trim(),
      especialidad:      String(pp.especialidad || '').trim(),
      cedula:            String(pp.cedula || '').trim(),
      mpps:              String(pp.mpps || '').trim(),
      cndv:              String(pp.cndv || '').trim(),
      // Columnas opcionales (si existen en perfiles_profesionales, se leen automáticamente; si no, quedan vacías)
      colegio:           String(pp.colegio || pp.colegio_profesional || '').trim(),
      numero_colegiado:  String(pp.numero_colegiado || pp.matricula || pp.registro_profesional || pp.cedula_profesional || '').trim(),
      clinica_nombre:    clinicaNombre,
      clinica_direccion: clinicaDireccion,
      clinica:           clinicaNombre,
      tenant_nombre:     String(tenantObj?.name || '').trim(),
      telefono_contacto: String(pp.telefono_contacto || profileRow?.phone || '').trim(),
      instagram_url:     String(pp.instagram_url || '').trim(),
      sitio_web_url:     String(pp.sitio_web_url || '').trim(),
      email:             String(pp.email || user.email || '').trim(),
      avatar_url:        String(pp.avatar_url || profileRow?.avatar_url || '').trim(),
      firma_url:         String(pp.firma_url || '').trim(),
      sello_url:         String(pp.sello_url || '').trim(),
    }
  } catch (err) {
    console.warn('Error cargando perfil profesional:', err)
    return null
  }
}
