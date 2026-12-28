// Helper compartido para recordatorios de cita por WhatsApp en 1 clic.

export function cleanWhatsAppPhone(rawPhone) {
  return String(rawPhone || '').replace(/\D/g, '')
}

export function formatCitaFechaEs(fechaISO) {
  if (!fechaISO) return 'próximamente'
  const str = String(fechaISO).slice(0, 10)
  const [y, m, d] = str.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  if (Number.isNaN(dt.getTime())) return str
  return dt.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
}

export function buildAppointmentReminderUrl({
  phone,
  nombrePaciente,
  fechaISO,
  hora,
  clinicaNombre,
}) {
  const nombre = String(nombrePaciente || '').trim() || 'paciente'
  const fechaTexto = formatCitaFechaEs(fechaISO)
  const horaTexto = hora ? String(hora).slice(0, 5) : 'por confirmar'
  const clinica = String(clinicaNombre || '').trim()

  const mensaje =
    `Hola ${nombre}, te recordamos tu consulta nutricional el ${fechaTexto} a las ${horaTexto}` +
    (clinica ? ` en ${clinica}` : '') +
    `. Por favor confírmanos tu asistencia. ¡Te esperamos! 💚`

  const digits = cleanWhatsAppPhone(phone)
  const encoded = encodeURIComponent(mensaje)
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`
}
