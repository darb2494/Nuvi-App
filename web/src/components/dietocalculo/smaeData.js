// ── Datos y motores de cálculo puros para Dietocálculo SMAE (Sandbox Beta) ────
// Valores nutricionales exactos por 1 equivalente según el Sistema Mexicano de
// Alimentos Equivalentes (SMAE) + fila opcional de Alcohol.

export const SMAE_GRUPOS = [
  { id: 'verduras',     nombre: 'Verduras',        subtitulo: 'Libre / bajo aporte',  kcal: 25,  pro: 2, lip: 0, hco: 4,  color: 'bg-emerald-500', badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200', esExcluidoDefault: false },
  { id: 'frutas',       nombre: 'Frutas',          subtitulo: 'Azúcares naturales',   kcal: 60,  pro: 0, lip: 0, hco: 15, color: 'bg-rose-400',    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',       esExcluidoDefault: false },
  { id: 'cereales_sg',  nombre: 'Cereales S/G',    subtitulo: 'Sin grasa',            kcal: 70,  pro: 2, lip: 0, hco: 15, color: 'bg-amber-400',   badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',    esExcluidoDefault: false },
  { id: 'cereales_cg',  nombre: 'Cereales C/G',    subtitulo: 'Con grasa',            kcal: 115, pro: 2, lip: 5, hco: 15, color: 'bg-amber-600',   badgeBg: 'bg-amber-50 text-amber-800 border-amber-300',    esExcluidoDefault: true  },
  { id: 'leguminosas',  nombre: 'Leguminosas',     subtitulo: 'Frijol, lenteja, etc.',kcal: 120, pro: 8, lip: 1, hco: 20, color: 'bg-orange-500',  badgeBg: 'bg-orange-50 text-orange-700 border-orange-200', esExcluidoDefault: false },
  { id: 'aoa_mbag',     nombre: 'AOA MBAG',        subtitulo: 'Muy bajo aporte grasa',kcal: 40,  pro: 7, lip: 1, hco: 0,  color: 'bg-red-400',     badgeBg: 'bg-red-50 text-red-700 border-red-200',          esExcluidoDefault: false },
  { id: 'aoa_bag',      nombre: 'AOA BAG',         subtitulo: 'Bajo aporte de grasa', kcal: 55,  pro: 7, lip: 3, hco: 0,  color: 'bg-red-500',     badgeBg: 'bg-red-50 text-red-700 border-red-200',          esExcluidoDefault: false },
  { id: 'aoa_mag',      nombre: 'AOA MAG',         subtitulo: 'Moderado aporte grasa',kcal: 75,  pro: 7, lip: 5, hco: 0,  color: 'bg-red-600',     badgeBg: 'bg-red-50 text-red-800 border-red-300',          esExcluidoDefault: true  },
  { id: 'aoa_aag',      nombre: 'AOA AAG',         subtitulo: 'Alto aporte de grasa', kcal: 100, pro: 7, lip: 8, hco: 0,  color: 'bg-red-800',     badgeBg: 'bg-red-100 text-red-900 border-red-300',         esExcluidoDefault: true  },
  { id: 'leche_des',    nombre: 'Leche Des',       subtitulo: 'Descremada',           kcal: 95,  pro: 9, lip: 2, hco: 12, color: 'bg-sky-400',     badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',          esExcluidoDefault: false },
  { id: 'leche_semi',   nombre: 'Leche Semi',      subtitulo: 'Semidescremada',       kcal: 110, pro: 9, lip: 4, hco: 12, color: 'bg-sky-500',     badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',          esExcluidoDefault: false },
  { id: 'leche_entera', nombre: 'Leche Entera',    subtitulo: 'Entera',               kcal: 150, pro: 9, lip: 8, hco: 12, color: 'bg-sky-700',     badgeBg: 'bg-sky-50 text-sky-800 border-sky-300',          esExcluidoDefault: true  },
  { id: 'leche_ca',     nombre: 'Leche C/A',       subtitulo: 'Con azúcar',           kcal: 200, pro: 8, lip: 5, hco: 30, color: 'bg-indigo-500',  badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200', esExcluidoDefault: true  },
  { id: 'aceites_sp',   nombre: 'Aceites S/P',     subtitulo: 'Sin proteína',         kcal: 45,  pro: 0, lip: 5, hco: 0,  color: 'bg-lime-500',    badgeBg: 'bg-lime-50 text-lime-700 border-lime-200',       esExcluidoDefault: false },
  { id: 'aceites_cp',   nombre: 'Aceites C/P',     subtitulo: 'Con proteína',         kcal: 70,  pro: 3, lip: 5, hco: 3,  color: 'bg-lime-700',    badgeBg: 'bg-lime-50 text-lime-800 border-lime-300',       esExcluidoDefault: false },
  { id: 'azucar_sg',    nombre: 'Azúcar S/G',      subtitulo: 'Sin grasa',            kcal: 40,  pro: 0, lip: 0, hco: 10, color: 'bg-purple-400',  badgeBg: 'bg-purple-50 text-purple-700 border-purple-200', esExcluidoDefault: true  },
  { id: 'azucar_cg',    nombre: 'Azúcar C/G',      subtitulo: 'Con grasa',            kcal: 85,  pro: 0, lip: 5, hco: 10, color: 'bg-purple-600',  badgeBg: 'bg-purple-50 text-purple-800 border-purple-300', esExcluidoDefault: true  },
  { id: 'alcohol',      nombre: 'Alcohol',         subtitulo: 'Bebidas alcohólicas',  kcal: 140, pro: 0, lip: 0, hco: 0,  color: 'bg-slate-500',   badgeBg: 'bg-slate-100 text-slate-700 border-slate-300',   esExcluidoDefault: true  },
]

export const MACRO_PRESETS = [
  { id: '60-25-15', label: '60 - 25 - 15', hco: 60, lip: 25, pro: 15, desc: 'Estándar / Resistencia' },
  { id: '55-25-20', label: '55 - 25 - 20', hco: 55, lip: 25, pro: 20, desc: 'Equilibrada Clínica' },
  { id: '50-30-20', label: '50 - 30 - 20', hco: 50, lip: 30, pro: 20, desc: 'Control Glucémico' },
  { id: '45-30-25', label: '45 - 30 - 25', hco: 45, lip: 30, pro: 25, desc: 'Alta en Proteína' },
]

export const ACTIVITY_FACTORS = [
  { value: 1.2,   label: 'Sedentario',   desc: '1.2 — Poco o nada de ejercicio' },
  { value: 1.375, label: 'Ligero',       desc: '1.375 — Ejercicio 1-3 días/sem' },
  { value: 1.55,  label: 'Moderado',     desc: '1.55 — Ejercicio 3-5 días/sem' },
  { value: 1.725, label: 'Activo',       desc: '1.725 — Ejercicio 6-7 días/sem' },
  { value: 1.9,   label: 'Muy activo',   desc: '1.9 — Atleta / trabajo físico intenso' },
]

export const OBJETIVOS_AJUSTE = [
  { pct: -20, label: 'Déficit marcado (-20%)' },
  { pct: -10, label: 'Déficit ligero (-10%)' },
  { pct:   0, label: 'Mantenimiento (0%)' },
  { pct:  10, label: 'Superávit ligero (+10%)' },
  { pct:  20, label: 'Superávit marcado (+20%)' },
]

export const TIEMPOS_COMIDA = [
  { key: 'desayuno',    label: 'Desayuno',         defaultActive: true,  pesoRel: 0.25 },
  { key: 'colacion_am', label: 'Colación AM',      defaultActive: false, pesoRel: 0.10 },
  { key: 'almuerzo',    label: 'Almuerzo/Comida',  defaultActive: true,  pesoRel: 0.35 },
  { key: 'colacion_pm', label: 'Colación PM',      defaultActive: false, pesoRel: 0.10 },
  { key: 'cena',        label: 'Cena',             defaultActive: true,  pesoRel: 0.20 },
]

export const EMPTY_EQUIVALENTES = Object.fromEntries(SMAE_GRUPOS.map(g => [g.id, 0]))
export const EMPTY_LOCKS        = Object.fromEntries(SMAE_GRUPOS.map(g => [g.id, false]))

// ── Helpers numéricos defensivos ─────────────────────────────────────────────
export function safeNum(val, fallback = 0) {
  const num = parseFloat(val)
  return Number.isFinite(num) ? num : fallback
}

export function roundHalf(val) {
  const num = safeNum(val, 0)
  return Math.max(0, Math.round(num * 2) / 2)
}

export function round1(val) {
  const num = safeNum(val, 0)
  return Math.round(num * 10) / 10
}

// ── Normalización defensiva de datos del paciente para herencia clínica ──────
export function normalizarDatosPaciente(pacienteData = null) {
  if (!pacienteData || typeof pacienteData !== 'object') {
    return {
      nombre: '',
      sexo: 'femenino',
      edad: 28,
      peso: 65,
      talla: 165,
      pesoReal: null,
      tallaReal: null,
      factorActividad: 1.55,
      ajustePct: 0,
    }
  }

  // Nombre
  const nombre = (
    pacienteData.nombre ||
    `${pacienteData.first_name || ''} ${pacienteData.last_name || ''}`.trim()
  ).trim()

  // Sexo / Género ('M'/'Masculino'/'masculino' vs 'F'/'Femenino'/'femenino')
  const rawSexo = String(pacienteData.sexo ?? pacienteData.genero ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  const sexo = ['m', 'masculino', 'hombre', 'male', 'varon'].includes(rawSexo)
    ? 'masculino'
    : 'femenino'

  // Edad (directa o calculada desde fecha_nacimiento)
  let edad = 28
  const edadDirecta = parseInt(pacienteData.edad, 10)
  if (Number.isFinite(edadDirecta) && edadDirecta > 0 && edadDirecta < 130) {
    edad = edadDirecta
  } else if (pacienteData.fecha_nacimiento) {
    const birth = new Date(pacienteData.fecha_nacimiento)
    if (!isNaN(birth.getTime())) {
      const today = new Date()
      let calc = today.getFullYear() - birth.getFullYear()
      const m = today.getMonth() - birth.getMonth()
      if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) calc--
      if (calc > 0 && calc < 130) edad = calc
    }
  }

  // Peso (kg) y Talla (cm)
  const rawPeso = parseFloat(pacienteData.peso ?? pacienteData.peso_kg)
  const pesoReal = Number.isFinite(rawPeso) && rawPeso > 0 ? rawPeso : null
  const peso = pesoReal ?? 65

  const rawTalla = parseFloat(pacienteData.altura ?? pacienteData.talla ?? pacienteData.talla_cm)
  const tallaReal = Number.isFinite(rawTalla) && rawTalla > 0 ? rawTalla : null
  const talla = tallaReal ?? 165

  // Factor de actividad física
  let factorActividad = 1.55
  const rawAct = pacienteData.factorActividad ?? pacienteData.actividad
  const numAct = parseFloat(rawAct)
  if (Number.isFinite(numAct) && numAct >= 1.1 && numAct <= 2.5) {
    factorActividad = numAct
  } else if (typeof rawAct === 'string' && rawAct.trim()) {
    const a = rawAct.toLowerCase()
    if (a.includes('sedentario')) factorActividad = 1.2
    else if (a.includes('liger')) factorActividad = 1.375
    else if (a.includes('moderad')) factorActividad = 1.55
    else if (a.includes('muy activo') || a.includes('atleta')) factorActividad = 1.9
    else if (a.includes('activo')) factorActividad = 1.725
  }

  // Objetivo (factor 0.8..1.2 → ajuste % -20..+20, o porcentaje directo)
  let ajustePct = 0
  const rawObj = parseFloat(pacienteData.objetivo)
  if (Number.isFinite(rawObj)) {
    if (rawObj >= 0.5 && rawObj <= 1.5) {
      ajustePct = Math.round((rawObj - 1) * 100)
    } else if (rawObj >= -50 && rawObj <= 50) {
      ajustePct = Math.round(rawObj)
    }
  }

  return { nombre, sexo, edad, peso, talla, pesoReal, tallaReal, factorActividad, ajustePct }
}

// ── Cálculo de Requerimiento Energético (Pestaña 1) ───────────────────────────
export function calcularRequerimientoEnergetico({
  sexo = 'masculino',
  edad = 30,
  peso = 70,
  talla = 170,
  factorActividad = 1.55,
  formula = 'mifflin',
  modoAjuste = 'porcentaje',
  ajustePct = 0,
  ajusteKcal = 0,
  kcalManual = 2000,
}) {
  const e = Math.max(0, safeNum(edad, 0))
  const p = Math.max(0, safeNum(peso, 0))
  const t = Math.max(0, safeNum(talla, 0))
  const f = Math.max(1, safeNum(factorActividad, 1.2))

  if (formula === 'manual') {
    const manual = Math.max(0, Math.round(safeNum(kcalManual, 2000)))
    return { geb: manual, getBase: manual, getFinal: manual }
  }

  let geb = 0
  if (p > 0 && t > 0 && e > 0) {
    if (formula === 'mifflin') {
      geb = 10 * p + 6.25 * t - 5 * e + (sexo === 'masculino' ? 5 : -161)
    } else {
      // Harris-Benedict revisada (Roza & Shizgal) / estándar clínica
      geb =
        sexo === 'masculino'
          ? 66.5 + 13.75 * p + 5.003 * t - 6.75 * e
          : 655.1 + 9.563 * p + 1.85 * t - 4.676 * e
    }
  }
  geb = Math.max(0, Math.round(geb))
  const getBase = Math.max(0, Math.round(geb * f))

  let getFinal = getBase
  if (modoAjuste === 'kcal') {
    getFinal = Math.max(0, Math.round(getBase + safeNum(ajusteKcal, 0)))
  } else {
    getFinal = Math.max(0, Math.round(getBase * (1 + safeNum(ajustePct, 0) / 100)))
  }

  return { geb, getBase, getFinal }
}

// ── Cálculo de Cuadro Dietosintético ─────────────────────────────────────────
export function calcularMetasDietosintetico(kcalMeta, pcts, pesoKg = 0) {
  const kcal = Math.max(0, safeNum(kcalMeta, 0))
  const hcoPct = Math.max(0, safeNum(pcts?.hco, 0))
  const lipPct = Math.max(0, safeNum(pcts?.lip, 0))
  const proPct = Math.max(0, safeNum(pcts?.pro, 0))
  const peso   = safeNum(pesoKg, 0)

  const hcoKcal = round1((kcal * hcoPct) / 100)
  const lipKcal = round1((kcal * lipPct) / 100)
  const proKcal = round1((kcal * proPct) / 100)

  const hcoG = round1(hcoKcal / 4)
  const lipG = round1(lipKcal / 9)
  const proG = round1(proKcal / 4)

  return {
    kcal,
    totalPct: round1(hcoPct + lipPct + proPct),
    hco: { pct: hcoPct, kcal: hcoKcal, g: hcoG, gKg: peso > 0 ? round1(hcoG / peso) : null },
    lip: { pct: lipPct, kcal: lipKcal, g: lipG, gKg: peso > 0 ? round1(lipG / peso) : null },
    pro: { pct: proPct, kcal: proKcal, g: proG, gKg: peso > 0 ? round1(proG / peso) : null },
  }
}

// ── Totales de Equivalentes ──────────────────────────────────────────────────
export function calcularTotalesEquivalentes(equivalentes = {}) {
  return SMAE_GRUPOS.reduce(
    (acc, g) => {
      const eq = Math.max(0, safeNum(equivalentes?.[g.id], 0))
      return {
        eq:   round1(acc.eq + eq),
        kcal: round1(acc.kcal + eq * g.kcal),
        pro:  round1(acc.pro  + eq * g.pro),
        lip:  round1(acc.lip  + eq * g.lip),
        hco:  round1(acc.hco  + eq * g.hco),
      }
    },
    { eq: 0, kcal: 0, pro: 0, lip: 0, hco: 0 }
  )
}

// ── Semáforo Clínico de Adecuación ───────────────────────────────────────────
export function calcularAdecuacion(actual, meta) {
  const act = safeNum(actual, 0)
  const m   = safeNum(meta, 0)
  const diff = round1(act - m)
  if (m <= 0) {
    return { diff, pct: 0, estado: 'neutral' }
  }
  const pct = round1((act / m) * 100)
  let estado = 'rojo'
  if (pct >= 95 && pct <= 105) {
    estado = 'verde'
  } else if ((pct >= 90 && pct < 95) || (pct > 105 && pct <= 110)) {
    estado = 'amarillo'
  }
  return { diff, pct, estado }
}

// ── Motor de Cálculo Automático de Equivalentes (en pasos de 0.5) ────────────
// Respeta grupos con candado; construye base clínica saludable; resuelve
// progresivamente HCO -> PRO -> LIP; y afina con búsqueda local + swaps.
export function calcularEquivalentesAutomatico(metas, locks = {}, currentEquivalentes = {}) {
  const targetKcal = Math.max(0, safeNum(metas?.kcal, 0))
  const targetHco  = Math.max(0, safeNum(metas?.hco?.g, 0))
  const targetLip  = Math.max(0, safeNum(metas?.lip?.g, 0))
  const targetPro  = Math.max(0, safeNum(metas?.pro?.g, 0))

  if (targetKcal <= 0) return { ...EMPTY_EQUIVALENTES }

  // 1. Inicializar en 0 (o valor fijado si tiene candado)
  const eq = {}
  for (const g of SMAE_GRUPOS) {
    eq[g.id] = locks?.[g.id] ? roundHalf(currentEquivalentes?.[g.id]) : 0
  }

  const isLocked = (id) => !!locks?.[id]

  // 2. Base clínica saludable para grupos no bloqueados
  //    Escalado conservador para no exceder metas bajas en HCO/Kcal
  if (!isLocked('verduras')) {
    const baseVerd = targetKcal < 1400 ? 3 : targetKcal <= 2200 ? 4 : 5
    eq.verduras = targetHco >= baseVerd * 4 ? baseVerd : Math.min(baseVerd, roundHalf(targetHco / 8))
  }
  if (!isLocked('frutas')) {
    const baseFrut = targetHco < 150 ? 1.5 : targetHco < 240 ? 2.5 : 3.5
    eq.frutas = targetHco >= 45 ? roundHalf(baseFrut) : 0
  }
  if (!isLocked('leche_des') && !isLocked('leche_semi')) {
    if (targetHco >= 40 && targetPro >= 25) {
      eq.leche_des = targetKcal > 2100 ? 1.5 : 1
    }
  }
  if (!isLocked('leguminosas')) {
    if (targetHco >= 60 && targetPro >= 25) {
      eq.leguminosas = targetKcal > 2400 ? 1.5 : 1
    }
  }

  // Función de totales parciales rápida
  const sumCurrent = (state) => {
    let kcal = 0, pro = 0, lip = 0, hco = 0
    for (const g of SMAE_GRUPOS) {
      const q = state[g.id] || 0
      if (q > 0) {
        kcal += q * g.kcal
        pro  += q * g.pro
        lip  += q * g.lip
        hco  += q * g.hco
      }
    }
    return { kcal, pro, lip, hco }
  }

  // 3. Resolución progresiva sobre el remanente:
  //    (a) HCO con Cereales S/G
  if (!isLocked('cereales_sg')) {
    const cur = sumCurrent(eq)
    const remHco = Math.max(0, targetHco - cur.hco)
    eq.cereales_sg = roundHalf(remHco / 15)
  }

  //    (b) PRO con AOA BAG / AOA MBAG (eligiendo mezcla según espacio de lípidos)
  {
    const cur = sumCurrent(eq)
    const remPro = Math.max(0, targetPro - cur.pro)
    const remLip = Math.max(0, targetLip - cur.lip)
    if (remPro > 0) {
      const totalAoaEq = roundHalf(remPro / 7)
      if (!isLocked('aoa_bag') && !isLocked('aoa_mbag')) {
        // Si hay poco espacio de lípidos, priorizar AOA MBAG (1g lip); si sobra espacio, combinar con AOA BAG (3g lip)
        const bagMax = Math.floor(Math.max(0, remLip * 0.55) / 3 * 2) / 2
        const bagEq  = Math.min(totalAoaEq, Math.max(0, bagMax))
        eq.aoa_bag  = roundHalf(bagEq)
        eq.aoa_mbag = roundHalf(Math.max(0, totalAoaEq - eq.aoa_bag))
      } else if (!isLocked('aoa_mbag')) {
        eq.aoa_mbag = totalAoaEq
      } else if (!isLocked('aoa_bag')) {
        eq.aoa_bag = totalAoaEq
      }
    }
  }

  //    (c) LIP con Aceites S/P
  if (!isLocked('aceites_sp')) {
    const cur = sumCurrent(eq)
    const remLip = Math.max(0, targetLip - cur.lip)
    eq.aceites_sp = roundHalf(remLip / 5)
  }

  // 4. Búsqueda local (coordinate descent + swaps de ±0.5) para minimizar error simultáneo
  const errorScore = (state) => {
    const { kcal, pro, lip, hco } = sumCurrent(state)
    const ek = targetKcal > 0 ? (kcal - targetKcal) / targetKcal : 0
    const ep = targetPro  > 0 ? (pro  - targetPro)  / targetPro  : 0
    const el = targetLip  > 0 ? (lip  - targetLip)  / targetLip  : 0
    const eh = targetHco  > 0 ? (hco  - targetHco)  / targetHco  : 0
    // Penaliza fuertemente si alguno sale fuera del rango [95%, 105%]
    const pen =
      (Math.abs(ek) > 0.05 ? 4 * (Math.abs(ek) - 0.05) : 0) +
      (Math.abs(ep) > 0.05 ? 4 * (Math.abs(ep) - 0.05) : 0) +
      (Math.abs(el) > 0.05 ? 4 * (Math.abs(el) - 0.05) : 0) +
      (Math.abs(eh) > 0.05 ? 4 * (Math.abs(eh) - 0.05) : 0)
    return ek * ek + ep * ep + el * el + eh * eh + pen
  }

  // Solo ajustamos grupos clínicos saludables (los excluidos por defecto quedan en 0 salvo candado)
  const tunable = [
    'verduras',
    'frutas',
    'cereales_sg',
    'leguminosas',
    'aoa_mbag',
    'aoa_bag',
    'leche_des',
    'leche_semi',
    'aceites_sp',
    'aceites_cp',
  ].filter(id => !isLocked(id))

  // Límites razonables para mantener una dieta realista en la búsqueda local
  const bounds = {
    verduras:    [targetHco < 45 ? 0 : 2, 8],
    frutas:      [targetHco < 45 ? 0 : 1, 6],
    cereales_sg: [0, 20],
    leguminosas: [0, 3],
    aoa_mbag:    [0, 15],
    aoa_bag:     [0, 15],
    leche_des:   [0, 3],
    leche_semi:  [0, 2],
    aceites_sp:  [0, 15],
    aceites_cp:  [0, 4],
  }

  let bestScore = errorScore(eq)

  for (let iter = 0; iter < 80; iter++) {
    let improved = false

    // Paso 1: movimientos individuales ±0.5
    for (const id of tunable) {
      const [minV, maxV] = bounds[id] || [0, 20]
      for (const delta of [0.5, -0.5]) {
        const nextVal = roundHalf(eq[id] + delta)
        if (nextVal < minV || nextVal > maxV || nextVal === eq[id]) continue
        const prev = eq[id]
        eq[id] = nextVal
        const sc = errorScore(eq)
        if (sc < bestScore - 1e-7) {
          bestScore = sc
          improved = true
        } else {
          eq[id] = prev
        }
      }
    }

    // Paso 2: intercambios pareados (+0.5 en A, -0.5 en B) para ajuste fino de sub-macros
    for (let i = 0; i < tunable.length; i++) {
      for (let j = 0; j < tunable.length; j++) {
        if (i === j) continue
        const a = tunable[i]
        const b = tunable[j]
        const [minA, maxA] = bounds[a] || [0, 20]
        const [minB, maxB] = bounds[b] || [0, 20]
        const nextA = roundHalf(eq[a] + 0.5)
        const nextB = roundHalf(eq[b] - 0.5)
        if (nextA > maxA || nextA < minA || nextB < minB || nextB > maxB) continue
        const prevA = eq[a]
        const prevB = eq[b]
        eq[a] = nextA
        eq[b] = nextB
        const sc = errorScore(eq)
        if (sc < bestScore - 1e-7) {
          bestScore = sc
          improved = true
        } else {
          eq[a] = prevA
          eq[b] = prevB
        }
      }
    }

    if (!improved) break
  }

  return eq
}

// ── Auto-distribución proporcional en pasos de 0.5 por tiempos de comida ─────
export function autoDistribuirComidas(equivalentes = {}, activeMealKeys = []) {
  const keys = Array.isArray(activeMealKeys) && activeMealKeys.length > 0
    ? activeMealKeys
    : ['desayuno', 'almuerzo', 'cena']

  const weightSum = keys.reduce((s, k) => {
    const t = TIEMPOS_COMIDA.find(m => m.key === k)
    return s + (t?.pesoRel || 0.2)
  }, 0)

  const dist = {}

  for (const g of SMAE_GRUPOS) {
    const totalEq = roundHalf(equivalentes?.[g.id])
    if (totalEq <= 0) continue

    const totalUnits = Math.round(totalEq * 2) // unidades de 0.5 eq
    const exactShares = keys.map(k => {
      const w = (TIEMPOS_COMIDA.find(m => m.key === k)?.pesoRel || 0.2) / (weightSum || 1)
      const exact = totalUnits * w
      return { key: k, floorUnits: Math.floor(exact), frac: exact - Math.floor(exact) }
    })

    let assigned = exactShares.reduce((s, x) => s + x.floorUnits, 0)
    let remaining = totalUnits - assigned

    // Método Hamilton (largest remainder) para repartir exactamente los 0.5 restantes
    const sortedByFrac = [...exactShares].sort((a, b) => b.frac - a.frac)
    for (let i = 0; i < sortedByFrac.length && remaining > 0; i++) {
      sortedByFrac[i].floorUnits += 1
      remaining -= 1
    }

    dist[g.id] = Object.fromEntries(exactShares.map(x => [x.key, x.floorUnits / 2]))
  }

  return dist
}
