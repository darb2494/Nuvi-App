import React from 'react'
import { Phone, AtSign, Globe, Mail } from 'lucide-react'
import {
  SMAE_GRUPOS,
  TIEMPOS_COMIDA,
  ACTIVITY_FACTORS,
  calcularAdecuacion,
  round1,
  safeNum,
} from './smaeData'
import {
  DEFAULT_THEME_CONFIG,
  loadPdfThemePrefs,
  normalizeHexColor,
  hexToRgba,
  buildAcreditacionLinea,
} from '../../lib/pdfBranding'

const FORMULA_LABELS = {
  mifflin: 'Mifflin-St Jeor',
  harris:  'Harris-Benedict',
  manual:  'Ingreso Manual',
}

function getAdecColorClass(estado) {
  if (estado === 'verde')    return 'text-emerald-700 bg-emerald-50 border-emerald-200'
  if (estado === 'amarillo') return 'text-amber-700 bg-amber-50 border-amber-200'
  if (estado === 'rojo')     return 'text-rose-700 bg-rose-50 border-rose-200'
  return 'text-slate-600 bg-slate-50 border-slate-200'
}

const DietocalculoPrint = React.forwardRef(function DietocalculoPrint(
  {
    metas,
    totalesEq,
    calcState = {},
    equivalentes = {},
    activeMeals = [],
    distribucionComidas = {},
    isExpedienteMode = false,
    pacienteNombre = '',
    controlNombre = '',
    fechaControlActivo = null,
    perfilProfesional = null,
    themeConfig = null,
  },
  ref
) {
  const savedTheme = loadPdfThemePrefs()
  const rawTheme = themeConfig || savedTheme || DEFAULT_THEME_CONFIG
  const theme = {
    colorPrimario:      normalizeHexColor(rawTheme?.colorPrimario, DEFAULT_THEME_CONFIG.colorPrimario),
    estiloEncabezado:   rawTheme?.estiloEncabezado === 'banda' ? 'banda' : 'clean',
    mostrarLogo:        typeof rawTheme?.mostrarLogo === 'boolean' ? rawTheme.mostrarLogo : DEFAULT_THEME_CONFIG.mostrarLogo,
    posicionFirmaSello: ['todas', 'final', 'ocultar'].includes(rawTheme?.posicionFirmaSello)
      ? rawTheme.posicionFirmaSello
      : DEFAULT_THEME_CONFIG.posicionFirmaSello,
    mostrarContacto:    rawTheme?.mostrarContacto !== false,
  }
  const primaryColor = theme.colorPrimario
  const softBg = hexToRgba(primaryColor, 0.08)
  const softBorder = hexToRgba(primaryColor, 0.28)
  const isBanda = theme.estiloEncabezado === 'banda'

  const perfil = perfilProfesional || null
  const acreditacion = buildAcreditacionLinea(perfil)
  const clinicaNombre = String(perfil?.clinica_nombre || perfil?.clinica || '').trim()
  const clinicaDireccion = String(perfil?.clinica_direccion || '').trim()
  const clinicaLinea = [clinicaNombre, clinicaDireccion].filter(Boolean).join(' · ')
  const hasFirma = Boolean(perfil?.firma_url)
  const hasSello = Boolean(perfil?.sello_url)
  const nombreEspecialista = perfil?.nombre_completo || 'Especialista en Nutrición'
  const gruposActivos  = SMAE_GRUPOS.filter(g => safeNum(equivalentes?.[g.id], 0) > 0)
  const tiemposActivos = TIEMPOS_COMIDA.filter(t => activeMeals.includes(t.key))

  const adecKcal = calcularAdecuacion(totalesEq?.kcal, metas?.kcal)
  const adecPro  = calcularAdecuacion(totalesEq?.pro,  metas?.pro?.g)
  const adecLip  = calcularAdecuacion(totalesEq?.lip,  metas?.lip?.g)
  const adecHco  = calcularAdecuacion(totalesEq?.hco,  metas?.hco?.g)

  const fechaTexto = (fechaControlActivo ? new Date(fechaControlActivo) : new Date()).toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  // Fórmula, factor de actividad y ajuste aplicado
  const formulaCode = calcState?.formula || 'mifflin'
  const formulaNombre = FORMULA_LABELS[formulaCode] || 'Mifflin-St Jeor'
  const factorAct = ACTIVITY_FACTORS.find(a => Math.abs(a.value - safeNum(calcState?.factorActividad, 1.55)) < 0.01)

  let ajusteTexto = 'Sin ajuste (0%)'
  if (formulaCode === 'manual') {
    ajusteTexto = 'Meta definida manualmente'
  } else if (calcState?.modoAjuste === 'kcal') {
    const k = safeNum(calcState?.ajusteKcal, 0)
    ajusteTexto = k === 0 ? 'Sin ajuste (0 kcal)' : `${k > 0 ? '+' : ''}${k} kcal`
  } else {
    const p = safeNum(calcState?.ajustePct, 0)
    ajusteTexto = p === 0 ? 'Mantenimiento (0%)' : `${p > 0 ? '+' : ''}${p}%`
  }

  // Totales por tiempo de comida
  const totalesPorTiempo = Object.fromEntries(
    tiemposActivos.map(t => {
      const sum = gruposActivos.reduce(
        (acc, g) => {
          const val = safeNum(distribucionComidas?.[g.id]?.[t.key], 0)
          return {
            eq:   round1(acc.eq + val),
            kcal: round1(acc.kcal + val * g.kcal),
            pro:  round1(acc.pro  + val * g.pro),
            lip:  round1(acc.lip  + val * g.lip),
            hco:  round1(acc.hco  + val * g.hco),
          }
        },
        { eq: 0, kcal: 0, pro: 0, lip: 0, hco: 0 }
      )
      return [t.key, sum]
    })
  )
  const totalKcalDia = Object.values(totalesPorTiempo).reduce((s, t) => s + t.kcal, 0)

  return (
    <div
      ref={ref}
      className="bg-white text-slate-900 p-6 max-w-[210mm] mx-auto space-y-5 font-sans text-xs leading-normal"
      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
    >
      {/* ── Encabezado Compacto con Membrete Profesional ──────────────────── */}
      <header
        className={`flex items-start justify-between gap-4 break-inside-avoid ${
          isBanda ? 'rounded-2xl px-5 py-4 text-white' : 'pb-3.5 bg-white'
        }`}
        style={
          isBanda
            ? { backgroundColor: primaryColor }
            : { borderBottomWidth: '2.5px', borderBottomStyle: 'solid', borderBottomColor: primaryColor }
        }
      >
        <div className="flex items-start gap-3 min-w-0">
          {theme.mostrarLogo && perfil?.avatar_url && (
            <img
              src={perfil.avatar_url}
              alt={nombreEspecialista}
              className="w-11 h-11 rounded-full object-cover shrink-0 border-2 mt-0.5"
              style={{ borderColor: isBanda ? 'rgba(255,255,255,0.65)' : primaryColor }}
            />
          )}
          <div className="min-w-0">
            <p
              className={`text-[10px] font-extrabold uppercase tracking-widest ${isBanda ? 'text-white/90' : ''}`}
              style={!isBanda ? { color: primaryColor } : undefined}
            >
              {nombreEspecialista}
              {perfil?.especialidad ? ` · ${perfil.especialidad}` : ''}
            </p>
            {acreditacion && (
              <p className={`text-[10px] font-medium mt-0.5 ${isBanda ? 'text-white/80' : 'text-slate-500'}`}>
                {acreditacion}
              </p>
            )}
            {clinicaLinea && (
              <p className={`text-[10px] font-semibold mt-0.5 ${isBanda ? 'text-white/90' : 'text-slate-600'}`}>
                {clinicaLinea}
              </p>
            )}
            <h1 className={`text-base sm:text-lg font-black tracking-tight mt-1 ${isBanda ? 'text-white' : 'text-slate-900'}`}>
              Plan de Dietocálculo y Equivalentes (SMAE)
            </h1>
            <div className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1 text-[11px] ${isBanda ? 'text-white/90' : 'text-slate-700'}`}>
              {isExpedienteMode && pacienteNombre && (
                <span>
                  <strong className={`font-bold ${isBanda ? 'text-white' : 'text-slate-900'}`}>Paciente:</strong> {pacienteNombre}
                </span>
              )}
              {controlNombre && (
                <span>
                  <strong className={`font-bold ${isBanda ? 'text-white' : 'text-slate-900'}`}>Control:</strong> {controlNombre}
                </span>
              )}
              {!isExpedienteMode && !controlNombre && (
                <span className={isBanda ? 'text-white/75' : 'text-slate-500'}>Reporte de Dietocálculo SMAE</span>
              )}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className={`text-[11px] font-bold ${isBanda ? 'text-white' : 'text-slate-800'}`}>{fechaTexto}</p>
          <p
            className={`text-[10px] font-semibold mt-0.5 ${isBanda ? 'text-white/90' : ''}`}
            style={!isBanda ? { color: primaryColor } : undefined}
          >
            Meta: {safeNum(metas?.kcal, 0)} kcal/día
          </p>
        </div>
      </header>

      {/* ── Bloque 1: Cuadro Dietosintético ───────────────────────────────── */}
      <section className="break-inside-avoid space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
            1. Cuadro Dietosintético
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-600">
            <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold">
              Fórmula: <strong className="text-slate-800">{formulaNombre}</strong>
            </span>
            {formulaCode !== 'manual' && factorAct && (
              <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-semibold">
                Actividad: <strong className="text-slate-800">{factorAct.label} ({factorAct.value})</strong>
              </span>
            )}
            <span
              className="px-2 py-0.5 rounded border font-semibold"
              style={{ backgroundColor: softBg, borderColor: softBorder, color: primaryColor }}
            >
              Ajuste: <strong>{ajusteTexto}</strong>
            </span>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                <th className="py-2 px-3 text-left">Macronutrimento / Energía</th>
                <th className="py-2 px-3 text-center">% Distribución</th>
                <th className="py-2 px-3 text-right">Kilocalorías Meta</th>
                <th className="py-2 px-3 text-right">Gramos Meta</th>
                <th className="py-2 px-3 text-right">g / kg peso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2 px-3 font-bold text-teal-800">Hidratos de Carbono (HCO)</td>
                <td className="py-2 px-3 text-center font-bold text-slate-800">{safeNum(metas?.hco?.pct, 0)}%</td>
                <td className="py-2 px-3 text-right text-slate-700">{safeNum(metas?.hco?.kcal, 0)} kcal</td>
                <td className="py-2 px-3 text-right font-bold text-slate-900">{safeNum(metas?.hco?.g, 0)} g</td>
                <td className="py-2 px-3 text-right text-slate-500">
                  {metas?.hco?.gKg != null ? `${metas.hco.gKg} g/kg` : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-amber-700">Lípidos (LIP)</td>
                <td className="py-2 px-3 text-center font-bold text-slate-800">{safeNum(metas?.lip?.pct, 0)}%</td>
                <td className="py-2 px-3 text-right text-slate-700">{safeNum(metas?.lip?.kcal, 0)} kcal</td>
                <td className="py-2 px-3 text-right font-bold text-slate-900">{safeNum(metas?.lip?.g, 0)} g</td>
                <td className="py-2 px-3 text-right text-slate-500">
                  {metas?.lip?.gKg != null ? `${metas.lip.gKg} g/kg` : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-2 px-3 font-bold text-rose-700">Proteínas (PRO)</td>
                <td className="py-2 px-3 text-center font-bold text-slate-800">{safeNum(metas?.pro?.pct, 0)}%</td>
                <td className="py-2 px-3 text-right text-slate-700">{safeNum(metas?.pro?.kcal, 0)} kcal</td>
                <td className="py-2 px-3 text-right font-bold text-slate-900">{safeNum(metas?.pro?.g, 0)} g</td>
                <td className="py-2 px-3 text-right text-slate-500">
                  {metas?.pro?.gKg != null ? `${metas.pro.gKg} g/kg` : '—'}
                </td>
              </tr>
              <tr className="bg-teal-50/60 border-t border-teal-200 font-black text-slate-900">
                <td className="py-2 px-3">Total Meta Diaria</td>
                <td className="py-2 px-3 text-center">{safeNum(metas?.totalPct, 100)}%</td>
                <td className="py-2 px-3 text-right text-teal-800">{safeNum(metas?.kcal, 0)} kcal</td>
                <td className="py-2 px-3 text-right text-slate-400">—</td>
                <td className="py-2 px-3 text-right text-slate-400">—</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ── Bloque 2: Cuadro de Equivalentes SMAE ─────────────────────────── */}
      <section className="break-inside-avoid space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
            2. Cuadro de Equivalentes (SMAE)
          </h2>
          <span className="text-[10px] font-bold text-slate-500">
            {gruposActivos.length} grupo(s) · {safeNum(totalesEq?.eq, 0)} equivalentes totales
          </span>
        </div>

        {gruposActivos.length === 0 ? (
          <div className="p-4 border border-dashed border-slate-200 rounded-xl text-center text-slate-400 italic">
            No se asignaron equivalentes en este plan.
          </div>
        ) : (
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                  <th className="py-2 px-3 text-left">Grupo de Alimentos</th>
                  <th className="py-2 px-2.5 text-center">Eq</th>
                  <th className="py-2 px-2.5 text-right">Kcal</th>
                  <th className="py-2 px-2.5 text-right">PRO (g)</th>
                  <th className="py-2 px-2.5 text-right">LIP (g)</th>
                  <th className="py-2 px-3 text-right">HCO (g)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gruposActivos.map(g => {
                  const eq = safeNum(equivalentes?.[g.id], 0)
                  return (
                    <tr key={g.id}>
                      <td className="py-1.5 px-3">
                        <span className="font-bold text-slate-800">{g.nombre}</span>
                        {g.subtitulo && (
                          <span className="text-[10px] text-slate-400 ml-1.5">({g.subtitulo})</span>
                        )}
                      </td>
                      <td className="py-1.5 px-2.5 text-center font-black text-teal-700">{eq}</td>
                      <td className="py-1.5 px-2.5 text-right text-slate-700">{round1(eq * g.kcal)}</td>
                      <td className="py-1.5 px-2.5 text-right text-slate-700">{round1(eq * g.pro)}</td>
                      <td className="py-1.5 px-2.5 text-right text-slate-700">{round1(eq * g.lip)}</td>
                      <td className="py-1.5 px-3 text-right text-slate-700">{round1(eq * g.hco)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 border-t border-slate-300 font-black text-slate-900">
                  <td className="py-2 px-3">Total Calculado</td>
                  <td className="py-2 px-2.5 text-center text-teal-800">{safeNum(totalesEq?.eq, 0)}</td>
                  <td className="py-2 px-2.5 text-right">{safeNum(totalesEq?.kcal, 0)} kcal</td>
                  <td className="py-2 px-2.5 text-right">{safeNum(totalesEq?.pro, 0)} g</td>
                  <td className="py-2 px-2.5 text-right">{safeNum(totalesEq?.lip, 0)} g</td>
                  <td className="py-2 px-3 text-right">{safeNum(totalesEq?.hco, 0)} g</td>
                </tr>
                <tr className="bg-white border-t border-slate-200 font-bold">
                  <td className="py-2 px-3 text-slate-600">% Adecuación vs Meta</td>
                  <td className="py-2 px-2.5 text-center text-slate-400">—</td>
                  <td className="py-2 px-2.5 text-right">
                    <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getAdecColorClass(adecKcal.estado)}`}>
                      {adecKcal.pct}%
                    </span>
                  </td>
                  <td className="py-2 px-2.5 text-right">
                    <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getAdecColorClass(adecPro.estado)}`}>
                      {adecPro.pct}%
                    </span>
                  </td>
                  <td className="py-2 px-2.5 text-right">
                    <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getAdecColorClass(adecLip.estado)}`}>
                      {adecLip.pct}%
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-extrabold ${getAdecColorClass(adecHco.estado)}`}>
                      {adecHco.pct}%
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* ── Bloque 3: Distribución por Tiempos de Comida ──────────────────── */}
      {gruposActivos.length > 0 && tiemposActivos.length > 0 && (
        <section className="break-inside-avoid space-y-2.5">
          <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-800">
            3. Distribución por Tiempos de Comida
          </h2>
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-[11px] border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                  <th className="py-2 px-3 text-left">Grupo</th>
                  <th className="py-2 px-2 text-center bg-teal-50/70 text-teal-800">Total Eq</th>
                  {tiemposActivos.map(t => (
                    <th key={t.key} className="py-2 px-2 text-center">{t.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {gruposActivos.map(g => (
                  <tr key={g.id}>
                    <td className="py-1.5 px-3 font-bold text-slate-800">{g.nombre}</td>
                    <td className="py-1.5 px-2 text-center font-black text-teal-700 bg-teal-50/40">
                      {safeNum(equivalentes?.[g.id], 0)}
                    </td>
                    {tiemposActivos.map(t => {
                      const val = safeNum(distribucionComidas?.[g.id]?.[t.key], 0)
                      return (
                        <td key={t.key} className="py-1.5 px-2 text-center font-semibold">
                          {val > 0 ? val : <span className="text-slate-300">—</span>}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 border-t border-slate-300 font-black text-slate-900">
                  <td className="py-1.5 px-3">Kcal por tiempo</td>
                  <td className="py-1.5 px-2 text-center text-teal-800">{round1(totalKcalDia)}</td>
                  {tiemposActivos.map(t => (
                    <td key={t.key} className="py-1.5 px-2 text-center">
                      {totalesPorTiempo[t.key].kcal}
                    </td>
                  ))}
                </tr>
                <tr className="bg-slate-50 border-t border-slate-200 text-[10px] font-semibold text-slate-700">
                  <td className="py-1.5 px-3">PRO / LIP / HCO (g)</td>
                  <td className="py-1.5 px-2 text-center text-slate-500">—</td>
                  {tiemposActivos.map(t => {
                    const m = totalesPorTiempo[t.key]
                    return (
                      <td key={t.key} className="py-1.5 px-1.5 text-center whitespace-nowrap">
                        {m.pro} / {m.lip} / {m.hco}
                      </td>
                    )
                  })}
                </tr>
                <tr className="bg-teal-50/60 border-t border-teal-200 text-[10px] font-extrabold text-teal-800">
                  <td className="py-1.5 px-3">% Calórico del día</td>
                  <td className="py-1.5 px-2 text-center">100%</td>
                  {tiemposActivos.map(t => {
                    const pct = totalKcalDia > 0 ? round1((totalesPorTiempo[t.key].kcal / totalKcalDia) * 100) : 0
                    return (
                      <td key={t.key} className="py-1.5 px-2 text-center">
                        {pct}%
                      </td>
                    )
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* ── Validación Oficial y Pie de Contacto ──────────────────────────── */}
      {theme.posicionFirmaSello !== 'ocultar' && (hasFirma || hasSello || perfil?.nombre_completo) && (
        <section
          className="pt-4 border-t break-inside-avoid flex flex-col items-center text-center space-y-2.5"
          style={{ borderTopColor: softBorder }}
        >
          {(hasFirma || hasSello) && (
            <div className="flex items-center justify-center gap-8">
              {hasFirma && (
                <img
                  src={perfil.firma_url}
                  alt="Firma del especialista"
                  className={`${theme.posicionFirmaSello === 'final' ? 'h-20 max-w-[200px]' : 'max-h-14 max-w-[150px]'} object-contain mix-blend-multiply`}
                />
              )}
              {hasSello && (
                <img
                  src={perfil.sello_url}
                  alt="Sello profesional"
                  className={`${theme.posicionFirmaSello === 'final' ? 'h-20 max-w-[160px]' : 'max-h-14 max-w-[130px]'} object-contain mix-blend-multiply`}
                />
              )}
            </div>
          )}
          <div className="w-64 border-t pt-1.5" style={{ borderTopColor: primaryColor }}>
            <p className="text-[11px] font-black text-slate-900">{nombreEspecialista}</p>
            {perfil?.especialidad && (
              <p className="text-[10px] font-bold" style={{ color: primaryColor }}>
                {perfil.especialidad}
              </p>
            )}
            {acreditacion && (
              <p className="text-[9px] text-slate-500 mt-0.5">{acreditacion}</p>
            )}
          </div>
        </section>
      )}

      {/* ── Pie compacto con datos de contacto reales ─────────────────────── */}
      <footer className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-500 break-inside-avoid">
        {theme.mostrarContacto && (
          perfil?.telefono_contacto || perfil?.instagram_url || perfil?.sitio_web_url || perfil?.email
        ) ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {perfil?.telefono_contacto && (
              <span className="inline-flex items-center gap-1">
                <Phone className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfil.telefono_contacto}
              </span>
            )}
            {perfil?.instagram_url && (
              <span className="inline-flex items-center gap-1">
                <AtSign className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfil.instagram_url}
              </span>
            )}
            {perfil?.sitio_web_url && (
              <span className="inline-flex items-center gap-1">
                <Globe className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfil.sitio_web_url}
              </span>
            )}
            {perfil?.email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfil.email}
              </span>
            )}
          </div>
        ) : (
          <span>Plan de Dietocálculo · Sistema Mexicano de Alimentos Equivalentes (SMAE)</span>
        )}
        <span className="font-semibold" style={{ color: primaryColor }}>
          {clinicaLinea || 'Rango óptimo de adecuación: 95% – 105%'}
        </span>
      </footer>
    </div>
  )
})

DietocalculoPrint.displayName = 'DietocalculoPrint'

export default DietocalculoPrint
