// ── Algoritmo de agrupación defensivo (Multi-Menú) ──────────────────────────
export function generarListaCompras(menus, activeBlocks, multipliers) {
  const lista = {}

  try {
    if (!Array.isArray(menus)) return []

    menus.forEach((menu, idx) => {
      const dias = multipliers[idx] || 0
      if (dias <= 0) return

      const meals = menu.meals || {}
      const bloques = Array.isArray(activeBlocks) && activeBlocks.length > 0
        ? activeBlocks
        : Object.keys(meals)

      bloques.forEach((key) => {
        const entries = meals[key] || []
        if (!Array.isArray(entries)) return

        entries.forEach((entry) => {
          if (!entry || typeof entry !== 'object') return

          if (entry.tipo === 'receta') {
            const ingredientes = Array.isArray(entry.ingredientes) ? entry.ingredientes : []
            ingredientes.forEach((ing) => {
              if (!ing || typeof ing !== 'object') return
              const nombre = String(ing.nombre || '').trim()
              if (!nombre) return
              const cantidad = parseFloat(ing.cantidad)
              if (Number.isNaN(cantidad) || cantidad <= 0) return
              lista[nombre] = (lista[nombre] || 0) + cantidad * dias
            })
          } else {
            const nombre = String(entry.nombre || '').trim()
            if (!nombre) return
            const cantidad = parseFloat(entry.cantidad)
            if (Number.isNaN(cantidad) || cantidad <= 0) return
            lista[nombre] = (lista[nombre] || 0) + cantidad * dias
          }
        })
      })
    })
  } catch (err) {
    console.error('Error en generarListaCompras:', err)
  }

  return Object.entries(lista)
    .filter(([, cantidad]) => cantidad > 0)
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([nombre, cantidad]) => ({
      nombre,
      cantidad: Math.round(cantidad * 10) / 10,
    }))
}
