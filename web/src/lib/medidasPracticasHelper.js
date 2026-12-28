// Helper de medidas prácticas/caseras para alimentos cotidianos (enfoque Latinoamérica / Venezuela)

function normalizeText(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

const GRAM_OPTION = { id: 'gramos', label: 'Gramos / ml', gramosPorUnidad: 1 }

/**
 * Devuelve un arreglo de medidas prácticas aplicables a un alimento,
 * incluyendo siempre 'Gramos / ml' al final.
 * Cada medida tiene: { id, label, gramosPorUnidad }
 */
export function obtenerMedidasPracticas(nombreAlimento) {
  const n = normalizeText(nombreAlimento)
  const medidas = []
  const add = (id, label, gramosPorUnidad) => {
    if (!medidas.some((m) => m.id === id)) {
      medidas.push({ id, label, gramosPorUnidad })
    }
  }

  // 1. Huevos
  if (/\bhuevo\b|\bhuevos\b/.test(n)) {
    if (/\bclara\b/.test(n)) {
      add('clara', 'Clara', 33)
    } else {
      add('unidad_mediana', 'Unidad mediana', 50)
      add('clara', 'Clara', 33)
    }
  }

  // 2. Aceites, mantequillas, aderezos, miel, azúcar, mantequilla de maní
  if (
    /aceite|mantequilla|margarina|mayonesa|miel|azucar|mermelada|mantequilla de mani|aderezo/.test(n)
  ) {
    add('cucharadita', 'Cucharadita', 5)
    add('cucharada', 'Cucharada', 15)
  }

  // 3. Arepas, tortillas, cachapas, bollos, empanadas
  if (/arepa|tortilla|cachapa|bollo|empanada/.test(n)) {
    add('unidad_mediana', 'Unidad mediana', 100)
    add('unidad_pequena', 'Unidad pequeña', 70)
  }

  // 4. Panes, casabe, galletas, tostadas
  if (/\bpan\b|panes|casabe|galleta|tostada/.test(n)) {
    add('rebanada', 'Rebanada / Unidad', 30)
  }

  // 5. Quesos y embutidos
  if (/queso|jamon|pavo|mortadela|salchicha|pechuga de pavo/.test(n)) {
    add('lonja', 'Lonja / Rebanada', 30)
    add('cucharada', 'Cucharada', 15)
  }

  // 6. Líquidos y lácteos
  if (/\bleche\b|yogurt|yogur|\bjugo\b|\bagua\b|\bcafe\b|\bte\b|bebida|\bsopa\b|\bcaldo\b/.test(n)) {
    add('taza_240', 'Taza / Vaso (240 ml)', 240)
    add('media_taza_120', 'Media taza', 120)
  }

  // 7. Frutas enteras (aguacate, plátano y demás frutas)
  if (/aguacate/.test(n)) {
    add('media_unidad_aguacate', '1/2 unidad', 80)
    add('cuarto_unidad_aguacate', '1/4 unidad', 40)
  } else if (/platano/.test(n)) {
    add('medio_platano', '1/2 plátano', 90)
    add('unidad_mediana', 'Unidad mediana', 120)
  } else if (
    /cambur|banana|manzana|pera|naranja|mandarina|durazno|mango|guayaba/.test(n)
  ) {
    add('unidad_mediana', 'Unidad mediana', 120)
  }

  // 8. Carnes, pollo, pescado, atún, sardina
  if (/atun|sardina/.test(n)) {
    add('lata_pequena', 'Lata pequeña', 80)
    add('porcion_palma', 'Porción (palma de mano)', 100)
    add('porcion_grande', 'Porción grande', 150)
  } else if (/pollo|pechuga|carne|\bres\b|cerdo|pescado|\blomo\b|bistec|filete/.test(n)) {
    add('porcion_palma', 'Porción (palma de mano)', 100)
    add('porcion_grande', 'Porción grande', 150)
  }

  // 9. Arroz, pasta, granos, avena, puré, ensaladas, tubérculos
  if (/avena/.test(n)) {
    add('cucharada_avena', 'Cucharada', 10)
    add('media_taza_avena', 'Media taza', 40)
  } else if (
    /arroz|pasta|espagueti|caraota|lenteja|frijol|garbanzo|quinoa|quinua|ensalada|vegetal|brocoli|\bpapa\b|yuca|\bpure\b/.test(n)
  ) {
    add('taza_cocida', 'Taza cocida', 150)
    add('cucharada_cocida', 'Cucharada', 20)
  }

  medidas.push(GRAM_OPTION)
  return medidas
}

/**
 * Construye una etiqueta legible como "2 Unidades medianas (100g)" o "100 g".
 */
export function formatMedidaTexto(cantidad, medida, gramosTotales) {
  const g = Math.round(Number(gramosTotales) || 0)
  if (!medida || medida.id === 'gramos') {
    return `${g} g`
  }
  const qty = Number(cantidad) || 0
  const qtyLabel = Number.isInteger(qty) ? String(qty) : qty.toFixed(1).replace(/\.0$/, '')
  const pluralMap = {
    'Unidad mediana': 'Unidades medianas',
    'Unidad pequeña': 'Unidades pequeñas',
    'Clara': 'Claras',
    'Rebanada / Unidad': 'Rebanadas / Unidades',
    'Taza / Vaso (240 ml)': 'Tazas / Vasos',
    'Media taza': 'Medias tazas',
    'Cucharadita': 'Cucharaditas',
    'Cucharada': 'Cucharadas',
    'Lonja / Rebanada': 'Lonjas / Rebanadas',
    'Porción (palma de mano)': 'Porciones',
    'Porción grande': 'Porciones grandes',
    'Lata pequeña': 'Latas pequeñas',
    'Taza cocida': 'Tazas cocidas',
  }
  const unitLabel = qty !== 1 ? (pluralMap[medida.label] || medida.label) : medida.label
  return `${qtyLabel} ${unitLabel} (${g}g)`
}
