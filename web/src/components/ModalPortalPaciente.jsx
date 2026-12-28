import { useState, useEffect, useCallback } from 'react'
import {
  X, Smartphone, Copy, Check, MessageCircle, RefreshCw, Lock, Unlock,
  Loader2, AlertCircle, Link2, Clock, ShieldCheck
} from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { fetchPerfilProfesionalActual } from '../lib/pdfBranding'

function generateToken() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

function normalizePhoneForWa(raw) {
  let digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('0')) digits = `58${digits.slice(1)}`
  return digits
}

function formatUltimoAcceso(iso) {
  if (!iso) return 'Aún no ha ingresado'
  try {
    return new Date(iso).toLocaleString('es-ES', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch {
    return 'Aún no ha ingresado'
  }
}

export default function ModalPortalPaciente({
  isOpen,
  onClose,
  pacienteId,
  tenantId = null,
  pacienteNombre = '',
  pacienteTelefono = '',
}) {
  const [acceso, setAcceso] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)
  const [pinInput, setPinInput] = useState('')
  const [clinicaNombre, setClinicaNombre] = useState('')

  const resolveTenantId = useCallback(async () => {
    if (tenantId) return tenantId
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.id) return null
    const { data: prof } = await supabase
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .maybeSingle()
    return prof?.tenant_id || null
  }, [tenantId])

  const loadOrCreate = useCallback(async () => {
    if (!pacienteId) return
    setLoading(true)
    setError(null)
    try {
      const { data, error: selErr } = await supabase
        .from('portal_accesos_paciente')
        .select('id, token, pin_acceso, activo, ultimo_acceso')
        .eq('paciente_id', pacienteId)
        .maybeSingle()
      if (selErr) throw selErr

      if (data) {
        setAcceso(data)
        setPinInput(data.pin_acceso || '')
        return
      }

      const tId = await resolveTenantId()
      if (!tId) throw new Error('No se pudo determinar el consultorio (tenant_id).')
      const { data: created, error: insErr } = await supabase
        .from('portal_accesos_paciente')
        .insert({ tenant_id: tId, paciente_id: pacienteId, token: generateToken(), activo: true })
        .select('id, token, pin_acceso, activo, ultimo_acceso')
        .single()
      if (insErr) throw insErr
      setAcceso(created)
      setPinInput('')
    } catch (err) {
      console.error('Error cargando portal del paciente:', err)
      setError(err?.message || 'No se pudo cargar el acceso al portal.')
    } finally {
      setLoading(false)
    }
  }, [pacienteId, resolveTenantId])

  useEffect(() => {
    if (!isOpen) return
    setCopied(false)
    loadOrCreate()
    fetchPerfilProfesionalActual().then((p) => {
      if (p) setClinicaNombre(p.clinica_nombre || p.tenant_nombre || '')
    })
  }, [isOpen, loadOrCreate])

  if (!isOpen) return null

  const getPublicBaseUrl = () => {
    const envUrl = import.meta.env.VITE_PUBLIC_APP_URL
    if (envUrl && String(envUrl).trim()) {
      return String(envUrl).trim().replace(/\/+$/, '')
    }
    const { hostname, origin } = window.location
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return origin.replace(/\/+$/, '')
    }
    return 'https://nuvi-app-five.vercel.app'
  }

  const baseUrl = getPublicBaseUrl()
  const url = acceso ? `${baseUrl}/p/${acceso.token}` : ''

  const updateAcceso = async (patch) => {
    if (!acceso) return
    setBusy(true)
    setError(null)
    try {
      const { data, error: upErr } = await supabase
        .from('portal_accesos_paciente')
        .update(patch)
        .eq('id', acceso.id)
        .select('id, token, pin_acceso, activo, ultimo_acceso')
        .single()
      if (upErr) throw upErr
      setAcceso(data)
      setPinInput(data.pin_acceso || '')
    } catch (err) {
      console.error('Error actualizando portal:', err)
      setError(err?.message || 'No se pudo actualizar el acceso.')
    } finally {
      setBusy(false)
    }
  }

  const handleCopy = async () => {
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = url
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const handleWhatsApp = () => {
    if (!url) return
    const primerNombre = String(pacienteNombre || '').trim().split(/\s+/)[0] || ''
    const clinicaTxt = clinicaNombre ? ` de ${clinicaNombre}` : ''
    const msg =
      `Hola${primerNombre ? ` ${primerNombre}` : ''} 👋, te comparto tu portal personal${clinicaTxt} ` +
      `donde puedes ver tu plan nutricional, tu lista de intercambios y tu progreso desde el celular:\n\n${url}` +
      (acceso?.pin_acceso ? '\n\n🔒 Te enviaré tu PIN de acceso por separado.' : '')
    const phone = normalizePhoneForWa(pacienteTelefono)
    const waUrl = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
      : `https://wa.me/?text=${encodeURIComponent(msg)}`
    window.open(waUrl, '_blank', 'noopener,noreferrer')
  }

  const handleSavePin = () => {
    if (!/^\d{4}$/.test(pinInput)) {
      setError('El PIN debe tener exactamente 4 dígitos numéricos.')
      return
    }
    updateAcceso({ pin_acceso: pinInput })
  }

  const handleRegenerar = () => {
    const ok = window.confirm(
      'Se generará un enlace nuevo y el enlace anterior dejará de funcionar. ¿Deseas continuar?'
    )
    if (!ok) return
    updateAcceso({ token: generateToken() })
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm shadow-teal-200 shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-black text-slate-900 leading-tight">Portal del Paciente</h2>
              <p className="text-xs text-slate-500 truncate">
                {pacienteNombre ? `Enlace personal de ${pacienteNombre}` : 'Enlace único sin contraseña'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-xl px-3.5 py-2.5 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading || !acceso ? (
            <div className="py-12 flex flex-col items-center gap-3 text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-teal-600" />
              <p className="text-sm font-medium">Preparando el enlace del paciente…</p>
            </div>
          ) : (
            <>
              {/* URL + copiar */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-teal-600" />
                  Enlace del portal
                </label>
                <div className="flex items-stretch gap-2">
                  <input
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                    className="flex-1 min-w-0 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`inline-flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer shrink-0 ${
                      copied
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? '¡Copiado!' : 'Copiar enlace'}
                  </button>
                </div>
                {!acceso.activo && (
                  <p className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                    El enlace está desactivado: el paciente verá un aviso al abrirlo.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleWhatsApp}
                disabled={!acceso.activo}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar por WhatsApp
                {!pacienteTelefono && <span className="text-[10px] font-semibold opacity-80">(elegirás el contacto)</span>}
              </button>

              {/* Activo / desactivado */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/60">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className={`w-5 h-5 ${acceso.activo ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <div>
                    <p className="text-xs font-extrabold text-slate-800">
                      {acceso.activo ? 'Enlace Activo' : 'Enlace Desactivado'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {acceso.activo ? 'El paciente puede abrir su portal.' : 'Nadie puede abrir este enlace.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={acceso.activo}
                  disabled={busy}
                  onClick={() => updateAcceso({ activo: !acceso.activo })}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer disabled:opacity-60 ${
                    acceso.activo ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      acceso.activo ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* PIN opcional */}
              <div className="space-y-2 p-3.5 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  {acceso.pin_acceso ? (
                    <Lock className="w-4 h-4 text-teal-600" />
                  ) : (
                    <Unlock className="w-4 h-4 text-slate-400" />
                  )}
                  <p className="text-xs font-extrabold text-slate-800">
                    PIN de acceso (opcional){acceso.pin_acceso ? ' · protegido' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="4 dígitos"
                    className="w-28 px-3 py-2 text-center tracking-[0.4em] font-mono text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
                  />
                  <button
                    type="button"
                    onClick={handleSavePin}
                    disabled={busy || pinInput.length !== 4 || pinInput === acceso.pin_acceso}
                    className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
                  >
                    Guardar PIN
                  </button>
                  {acceso.pin_acceso && (
                    <button
                      type="button"
                      onClick={() => updateAcceso({ pin_acceso: null })}
                      disabled={busy}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Quitar PIN
                    </button>
                  )}
                </div>
              </div>

              {/* Último acceso + regenerar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Último acceso: <span className="font-bold text-slate-700">{formatUltimoAcceso(acceso.ultimo_acceso)}</span>
                </p>
                <button
                  type="button"
                  onClick={handleRegenerar}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerar enlace
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
