import React, { forwardRef } from 'react'
import { Dumbbell, Phone, AtSign, Globe, Mail } from 'lucide-react'
import { buildCredencialesLinea, loadPdfThemePrefs, DEFAULT_THEME_CONFIG, normalizeHexColor } from '../lib/pdfBranding'

// Utilidad para forzar márgenes y layout A4 en @media print
const printStyles = `
  @media print {
    @page {
      margin: 15mm 15mm 25mm 15mm;
      size: A4;
    }
    body {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .print-break-avoid {
      page-break-inside: avoid;
    }
    .print-header {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 25mm;
    }
    .print-footer {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      min-height: 20mm;
    }
    /* Dejar espacio para header y footer para evitar colisiones */
    .print-content {
      margin-top: 26mm;
      margin-bottom: 24mm;
    }
  }
`

const ReporteISAKPrint = forwardRef(({ data, calc, config, perfilProfesional, themeConfig }, ref) => {
  if (!data || !calc) return null

  const { form } = data
  const fecha = form.fechaMedicion || new Date().toISOString().split('T')[0]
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
  const isBanda = theme.estiloEncabezado === 'banda'

  const nombreEspecialista = perfilProfesional?.nombre_completo || 'Especialista en Nutrición'
  const credenciales = buildCredencialesLinea(perfilProfesional)
  const hasFirma = Boolean(perfilProfesional?.firma_url)
  const hasSello = Boolean(perfilProfesional?.sello_url)
  
  // Helpers
  const fmt = (val, dec = 1) => (val != null && val !== '' && Number.isFinite(Number(val)) ? Number(val).toFixed(dec).replace('.', ',') : '--')

  return (
    <div
      ref={ref}
      className="print:w-full print:bg-white print:text-black"
      style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
    >
      <style>{printStyles}</style>

      {/* REPEATING HEADER */}
      <div
        className={`print-header flex items-center justify-between z-50 ${
          isBanda ? 'rounded-xl px-4 py-2 text-white' : 'pb-2 bg-white'
        }`}
        style={
          isBanda
            ? { backgroundColor: primaryColor }
            : { borderBottomWidth: '2px', borderBottomStyle: 'solid', borderBottomColor: primaryColor }
        }
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {theme.mostrarLogo && perfilProfesional?.avatar_url ? (
            <img
              src={perfilProfesional.avatar_url}
              alt={nombreEspecialista}
              className="w-9 h-9 rounded-full object-cover shrink-0 border"
              style={{ borderColor: isBanda ? 'rgba(255,255,255,0.65)' : primaryColor }}
            />
          ) : (
            <Dumbbell className="w-6 h-6 shrink-0" style={{ color: isBanda ? '#ffffff' : primaryColor }} />
          )}
          <div className="min-w-0">
            <h1 className={`text-lg font-black leading-none ${isBanda ? 'text-white' : 'text-slate-900'}`}>
              Antropometría ISAK
            </h1>
            <p
              className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 ${isBanda ? 'text-white/90' : ''}`}
              style={!isBanda ? { color: primaryColor } : undefined}
            >
              {perfilProfesional?.clinica_nombre || perfilProfesional?.clinica || 'Expediente Clínico'}
            </p>
            {perfilProfesional?.clinica_direccion && (
              <p className={`text-[9px] font-medium mt-0.5 truncate ${isBanda ? 'text-white/80' : 'text-slate-500'}`}>
                {perfilProfesional.clinica_direccion}
              </p>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className={`text-xs font-bold ${isBanda ? 'text-white' : 'text-slate-800'}`}>Fecha: {fecha}</p>
          <p className={`text-[10px] font-semibold ${isBanda ? 'text-white/90' : 'text-slate-700'}`}>
            Evaluado por: {nombreEspecialista}
            {perfilProfesional?.especialidad ? ` · ${perfilProfesional.especialidad}` : ''}
          </p>
          {credenciales && (
            <p className={`text-[9px] font-medium ${isBanda ? 'text-white/80' : 'text-slate-500'}`}>{credenciales}</p>
          )}
        </div>
      </div>

      {/* REPEATING FOOTER */}
      <div className="print-footer flex flex-col items-center justify-end bg-white z-50 pt-1.5 border-t border-slate-200 space-y-1">
        {theme.posicionFirmaSello !== 'ocultar' && (
          <>
            {(hasFirma || hasSello) && (
              <div className="flex items-center justify-center gap-4 mb-0.5">
                {hasFirma && (
                  <img
                    src={perfilProfesional.firma_url}
                    alt="Firma"
                    className="max-h-9 max-w-[110px] object-contain mix-blend-multiply"
                  />
                )}
                {hasSello && (
                  <img
                    src={perfilProfesional.sello_url}
                    alt="Sello"
                    className="max-h-9 max-w-[90px] object-contain mix-blend-multiply"
                  />
                )}
              </div>
            )}
            <div className="w-64 border-t border-slate-400" />
            <p className="text-[10px] font-bold text-slate-800">
              {nombreEspecialista}
              {perfilProfesional?.especialidad ? ` · ${perfilProfesional.especialidad}` : ''}
            </p>
            {credenciales && (
              <p className="text-[8.5px] text-slate-500 font-medium">{credenciales}</p>
            )}
            {(perfilProfesional?.clinica_nombre || perfilProfesional?.clinica || perfilProfesional?.clinica_direccion) && (
              <p className="text-[8.5px] font-semibold" style={{ color: primaryColor }}>
                {[perfilProfesional?.clinica_nombre || perfilProfesional?.clinica, perfilProfesional?.clinica_direccion]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </>
        )}

        {theme.mostrarContacto && (
          perfilProfesional?.telefono_contacto || perfilProfesional?.instagram_url || perfilProfesional?.sitio_web_url || perfilProfesional?.email
        ) && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 text-[8.5px] text-slate-500">
            {perfilProfesional?.telefono_contacto && (
              <span className="inline-flex items-center gap-1">
                <Phone className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfilProfesional.telefono_contacto}
              </span>
            )}
            {perfilProfesional?.instagram_url && (
              <span className="inline-flex items-center gap-1">
                <AtSign className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfilProfesional.instagram_url}
              </span>
            )}
            {perfilProfesional?.sitio_web_url && (
              <span className="inline-flex items-center gap-1">
                <Globe className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfilProfesional.sitio_web_url}
              </span>
            )}
            {perfilProfesional?.email && (
              <span className="inline-flex items-center gap-1">
                <Mail className="w-2.5 h-2.5" style={{ color: primaryColor }} />
                {perfilProfesional.email}
              </span>
            )}
          </div>
        )}
      </div>

      {/* CONTENT */}
      <div className="print-content text-sm space-y-6 pt-4">
        
        <div className="text-center mb-6">
          <h2 className="text-xl font-bold text-slate-800 uppercase tracking-wide">Reporte de Composición Corporal</h2>
          {form.notas && <p className="text-xs text-slate-600 mt-2 max-w-2xl mx-auto italic">" {form.notas} "</p>}
        </div>

        {config.resumen && (
          <div className="print-break-avoid border border-slate-200 rounded-lg p-4">
            <h3 className="font-bold text-sm uppercase tracking-wider mb-3 border-b border-slate-100 pb-2" style={{ color: primaryColor }}>Resumen de Medidas Base</h3>
            <div className="grid grid-cols-4 gap-4 text-xs">
              <div><span className="text-slate-500 block">Masa</span><span className="font-bold">{fmt(form.masa)} kg</span></div>
              <div><span className="text-slate-500 block">Talla</span><span className="font-bold">{fmt(form.talla)} cm</span></div>
              <div><span className="text-slate-500 block">Sum 6 Pliegues</span><span className="font-bold">{fmt(calc.suma6)} mm</span></div>
              <div><span className="text-slate-500 block">Sum 8 Pliegues</span><span className="font-bold">{fmt(calc.suma8)} mm</span></div>
            </div>
          </div>
        )}

        {config.composicion && (
          <div className="print-break-avoid">
             <h3 className="font-bold text-sm uppercase tracking-wider mb-3 border-b border-slate-100 pb-2" style={{ color: primaryColor }}>Fraccionamiento Tisular (ISAK)</h3>
             <table className="w-full text-xs text-left">
               <thead>
                 <tr className="border-b border-slate-300">
                   <th className="py-2">Componente</th>
                   <th className="py-2 text-right">Masa (kg)</th>
                   <th className="py-2 text-right">Porcentaje (%)</th>
                   <th className="py-2 text-right">Z-Score</th>
                 </tr>
               </thead>
               <tbody>
                 <tr className="border-b border-slate-100">
                   <td className="py-1">Tejido Adiposo (Kerr)</td>
                   <td className="py-1 text-right">{fmt(calc.masaAdiposa, 2)}</td>
                   <td className="py-1 text-right">{fmt(calc.masaAdiposa && form.masa ? (calc.masaAdiposa / form.masa) * 100 : null, 1)}%</td>
                   <td className="py-1 text-right">{fmt(calc.zMasaAdiposa, 2)}</td>
                 </tr>
                 <tr className="border-b border-slate-100">
                   <td className="py-1">Tejido Muscular (Lee)</td>
                   <td className="py-1 text-right">{fmt(calc.masaMuscular, 2)}</td>
                   <td className="py-1 text-right">{fmt(calc.masaMuscular && form.masa ? (calc.masaMuscular / form.masa) * 100 : null, 1)}%</td>
                   <td className="py-1 text-right">{fmt(calc.zMasaMuscular, 2)}</td>
                 </tr>
                 <tr className="border-b border-slate-100">
                   <td className="py-1">Tejido Óseo (Rocha)</td>
                   <td className="py-1 text-right">{fmt(calc.masaOsea, 2)}</td>
                   <td className="py-1 text-right">{fmt(calc.masaOsea && form.masa ? (calc.masaOsea / form.masa) * 100 : null, 1)}%</td>
                   <td className="py-1 text-right">{fmt(calc.zMasaOsea, 2)}</td>
                 </tr>
               </tbody>
             </table>
          </div>
        )}

        {config.somatotipo && (
          <div className="print-break-avoid">
            <h3 className="font-bold text-sm uppercase tracking-wider mb-3 border-b border-slate-100 pb-2" style={{ color: primaryColor }}>Somatotipo Heath-Carter</h3>
            <div className="flex items-center gap-4 text-xs">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <span className="block text-slate-500 font-bold mb-1">Clasificación</span>
                <span className="text-sm font-black text-slate-800 uppercase">{calc.somatoCompleto?.label || '--'}</span>
              </div>
              <div className="flex gap-4">
                <div><span className="block text-slate-500">Endomorfia</span><span className="font-bold">{fmt(calc.endomorfia)}</span></div>
                <div><span className="block text-slate-500">Mesomorfia</span><span className="font-bold">{fmt(calc.mesomorfia)}</span></div>
                <div><span className="block text-slate-500">Ectomorfia</span><span className="font-bold">{fmt(calc.ectomorfia)}</span></div>
              </div>
            </div>
          </div>
        )}

        {config.indices && (
          <div className="print-break-avoid">
            <h3 className="font-bold text-sm uppercase tracking-wider mb-3 border-b border-slate-100 pb-2" style={{ color: primaryColor }}>Índices Clínicos</h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div><span className="text-slate-500 block">Índice Músculo/Óseo</span><span className="font-bold">{fmt(calc.indiceMusOseo, 2)}</span></div>
              <div><span className="text-slate-500 block">Índice Adiposo/Muscular</span><span className="font-bold">{fmt(calc.indiceAdipMuscular, 2)}</span></div>
              <div><span className="text-slate-500 block">Índice de Conicidad</span><span className="font-bold">{fmt(calc.indiceConicidad, 3)}</span></div>
            </div>
          </div>
        )}

      </div>
    </div>
  )
})

export default ReporteISAKPrint
