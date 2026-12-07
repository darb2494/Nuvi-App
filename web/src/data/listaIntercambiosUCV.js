/**
 * LISTAS DE INTERCAMBIOS DE ALIMENTOS (Adaptación ADA/ADA 2003, rev. febrero 2018)
 *
 * Cada lista/grupo, subgrupo y alimento posee un `id` único y estable para
 * permitir la personalización persistente por paciente (exclusiones y notas por grupo).
 */

export const LISTA_INTERCAMBIOS_UCV_META = {
  titulo: 'Lista de Intercambios de Alimentos',
  subtitulo: 'Guía práctica de porciones, medidas caseras y gramajes para sustitución de alimentos',
  fuentes: [
    '(*) Basado en: THE OFFICIAL POCKET GUIDE TO DIABETIC EXCHANGES. American Diabetes Association and The American Dietetic Association. 2003.',
    '(*) Listas de Intercambios ADA/ADA (traducción al español año 2003).',
  ],
  instruccionesUso: [
    'Cada alimento dentro de una misma lista aporta una cantidad equivalente de energía y macronutrientes según la medida práctica y el peso indicado.',
    'Puedes intercambiar un alimento por otro dentro del mismo grupo (y subgrupo cuando aplique) respetando siempre la porción recomendada en tu plan nutricional.',
  ],
}

export const LISTAS_INTERCAMBIOS_COLORES = {
  'lista-1-leche': {
    accent: '#0284c7',
    headerBg: '#0284c7',
    softBg: '#f0f9ff',
    border: '#bae6fd',
    text: '#0369a1',
  },
  'lista-2-hortalizas': {
    accent: '#059669',
    headerBg: '#059669',
    softBg: '#ecfdf5',
    border: '#a7f3d0',
    text: '#047857',
  },
  'lista-3-frutas': {
    accent: '#e11d48',
    headerBg: '#e11d48',
    softBg: '#fff1f2',
    border: '#fecdd3',
    text: '#be123c',
  },
  'lista-4-almidones': {
    accent: '#d97706',
    headerBg: '#d97706',
    softBg: '#fffbeb',
    border: '#fde68a',
    text: '#b45309',
  },
  'lista-5-carnes': {
    accent: '#dc2626',
    headerBg: '#dc2626',
    softBg: '#fef2f2',
    border: '#fecaca',
    text: '#b91c1c',
  },
  'lista-6-grasas': {
    accent: '#7c3aed',
    headerBg: '#7c3aed',
    softBg: '#f5f3ff',
    border: '#ddd6fe',
    text: '#6d28d9',
  },
}

export function getListaColorPalette(listaOrId) {
  const id = typeof listaOrId === 'string' ? listaOrId : listaOrId?.id
  return (
    (typeof listaOrId === 'object' && listaOrId?.colorPalette) ||
    LISTAS_INTERCAMBIOS_COLORES[id] ||
    LISTAS_INTERCAMBIOS_COLORES['lista-1-leche']
  )
}

export const LISTAS_INTERCAMBIOS_UCV = [
  // =========================================================================
  // LISTA Nº 1: LECHE Y SUSTITUTOS (17 alimentos)
  // =========================================================================
  {
    id: 'lista-1-leche',
    numero: 1,
    titulo: 'LISTA Nº 1: LECHE Y SUSTITUTOS',
    tituloCorto: '1. Leche y Sustitutos',
    colorPalette: LISTAS_INTERCAMBIOS_COLORES['lista-1-leche'],
    paginaFuente: 2,
    aporteIntro: 'Un intercambio de leche aporta:',
    tablaAportes: {
      headers: ['TIPO DE LECHE', 'PROT (g)', 'LIP (g)', 'CHO (g)', 'CALORÍAS'],
      rows: [
        ['Muy baja en grasa 0,5%', '8', '1,2', '12', '90'],
        ['Baja en grasa 1%', '8', '2,4', '12', '102'],
        ['Semidescremada 2%', '8', '4,8', '12', '123'],
        ['Entera', '8', '8', '12', '150'],
      ],
    },
    tipoTabla: 'estandar',
    subgrupos: [
      {
        id: 'sg-1-baja-grasa',
        nombre: 'Leche baja en grasa',
        items: [
          { id: 'l1-bg-leche-descremada-1', alimento: 'Leche descremada 1%', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-bg-yogurt-frutas-descremado', alimento: 'Yogurt con frutas descremada (sin azúcar)', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-bg-leche-descremada-polvo', alimento: 'Leche descremada 1% en polvo', medidaPractica: '4 cucharadas', gramosCc: '32' },
          { id: 'l1-bg-leche-evaporada-descremada', alimento: 'Leche evaporada descremada', medidaPractica: '½ taza 4 onzas', gramosCc: '120' },
          { id: 'l1-bg-yogurt-simple-descremado', alimento: 'Yogurt simple descremado (firme)', medidaPractica: '¾ taza', gramosCc: '180' },
        ],
      },
      {
        id: 'sg-1-semidescremada',
        nombre: 'Leche semidescremada',
        items: [
          { id: 'l1-sd-leche-2', alimento: 'Leche semidescremada al 2%', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-sd-leche-acidificada', alimento: 'Leche acidificada', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-sd-leche-polvo-2', alimento: 'Leche semidescremada en polvo al 2%', medidaPractica: '4 cucharadas', gramosCc: '32' },
          { id: 'l1-sd-yogurt-liquido-frutas', alimento: 'Yogurt líquido semidescremado c/ frutas', medidaPractica: '¾ taza', gramosCc: '180' },
        ],
      },
      {
        id: 'sg-1-entera',
        nombre: 'Leche entera',
        items: [
          { id: 'l1-ent-kefir', alimento: 'Kéfir', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-ent-leche-entera', alimento: 'Leche entera', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-ent-leche-cabra', alimento: 'Leche de cabra', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-ent-suero-leche', alimento: 'Suero de leche', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-ent-leche-entera-polvo', alimento: 'Leche entera en polvo', medidaPractica: '4 cucharadas', gramosCc: '32' },
          { id: 'l1-ent-leche-evaporada', alimento: 'Leche evaporada', medidaPractica: '½ taza 4 onzas', gramosCc: '120' },
        ],
      },
      {
        id: 'sg-1-deslactosados',
        nombre: 'Deslactosados',
        items: [
          { id: 'l1-des-leche-deslactosada', alimento: 'Leche deslactosada', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { id: 'l1-des-yogurt-deslactosado', alimento: 'Yogurt deslactosado', medidaPractica: '¾ taza', gramosCc: '180' },
        ],
      },
    ],
  },

  // =========================================================================
  // LISTA Nº 2: HORTALIZAS Y VEGETALES (40 alimentos)
  // =========================================================================
  {
    id: 'lista-2-hortalizas',
    numero: 2,
    titulo: 'LISTA Nº 2: HORTALIZAS Y VEGETALES',
    tituloCorto: '2. Hortalizas y Vegetales',
    colorPalette: LISTAS_INTERCAMBIOS_COLORES['lista-2-hortalizas'],
    paginaFuente: 3,
    aporteResumen:
      'Un intercambio contiene: 5 gramos de carbohidratos, 2 gramos de proteínas, fibra dietética (0,5 gramos en vegetales licuados y 2 gramos en vegetales enteros) y aportan 25 calorías.',
    medidaGeneralTitulo: 'De manera práctica, un intercambio de vegetales está representado por:',
    medidasGenerales: [
      '½ taza de vegetales cocidos (solos o combinados entre sí) o en jugo.',
      '1 taza de vegetales crudos (solos o combinados entre sí).',
    ],
    tipoTabla: 'lista_simple',
    alimentosSimples: [
      { id: 'l2-acelgas', nombre: 'Acelgas' },
      { id: 'l2-aji-dulce', nombre: 'Ají dulce' },
      { id: 'l2-ajo', nombre: 'Ajo' },
      { id: 'l2-ajo-porro', nombre: 'Ajo porro' },
      { id: 'l2-alcachofa', nombre: 'Alcachofa' },
      { id: 'l2-alfalfa', nombre: 'Alfalfa' },
      { id: 'l2-auyama', nombre: 'Auyama' },
      { id: 'l2-apio-espana', nombre: 'Apio-España o Celery' },
      { id: 'l2-berenjena', nombre: 'Berenjena' },
      { id: 'l2-berros', nombre: 'Berros' },
      { id: 'l2-brocoli', nombre: 'Brócoli' },
      { id: 'l2-brotes-chinos', nombre: 'Brotes o germinados chinos' },
      { id: 'l2-calabacin', nombre: 'Calabacín' },
      { id: 'l2-cebolla', nombre: 'Cebolla' },
      { id: 'l2-cebollin', nombre: 'Cebollín' },
      { id: 'l2-coliflor', nombre: 'Coliflor' },
      { id: 'l2-chayota', nombre: 'Chayota' },
      { id: 'l2-chicoria', nombre: 'Chicoria o Escarola' },
      { id: 'l2-esparragos', nombre: 'Espárragos' },
      { id: 'l2-espinaca', nombre: 'Espinaca' },
      { id: 'l2-hinojo', nombre: 'Hinojo' },
      { id: 'l2-hongos', nombre: 'Hongos o Champiñones' },
      { id: 'l2-jugo-tomate', nombre: 'Jugo de tomate' },
      { id: 'l2-lechuga', nombre: 'Lechuga (criolla, Romana, Americana)' },
      { id: 'l2-nabo', nombre: 'Nabo' },
      { id: 'l2-palmito', nombre: 'Palmito' },
      { id: 'l2-pepino', nombre: 'Pepino' },
      { id: 'l2-perejil', nombre: 'Perejil' },
      { id: 'l2-pimenton', nombre: 'Pimentón' },
      { id: 'l2-pimiento', nombre: 'Pimiento' },
      { id: 'l2-quimbombo', nombre: 'Quimbombó' },
      { id: 'l2-rabanos', nombre: 'Rábanos' },
      { id: 'l2-remolacha', nombre: 'Remolacha' },
      { id: 'l2-repollitos-bruselas', nombre: 'Repollitos de Bruselas' },
      { id: 'l2-repollo', nombre: 'Repollo blanco y morado' },
      { id: 'l2-rugula', nombre: 'Rúgula' },
      { id: 'l2-radiquio', nombre: 'Radiquio' },
      { id: 'l2-tomate', nombre: 'Tomate' },
      { id: 'l2-vainitas', nombre: 'Vainitas' },
      { id: 'l2-zanahoria', nombre: 'Zanahoria' },
    ],
    notas: ['NOTA: los vegetales usados como aliños (5 a 10 g) no conforman un intercambio'],
  },

  // =========================================================================
  // LISTA Nº 3: FRUTAS (49 alimentos)
  // =========================================================================
  {
    id: 'lista-3-frutas',
    numero: 3,
    titulo: 'LISTA Nº 3: FRUTAS',
    tituloCorto: '3. Frutas',
    colorPalette: LISTAS_INTERCAMBIOS_COLORES['lista-3-frutas'],
    paginaFuente: '4-5',
    aporteResumen:
      'Un intercambio de frutas contiene: 15 gramos de carbohidratos, fibra dietética (0,5 gramos en frutas licuadas o en jugo o batido y 2 gramos en frutas enteras, congeladas y deshidratadas) y aportan 60 calorías.',
    notasPrevias: ['En algunos casos el peso incluye piel, corazón, semillas y corteza.'],
    introTabla: 'De manera práctica, un intercambio de frutas se corresponde con:',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        id: 'sg-3-frescas',
        nombre: 'Frutas frescas',
        items: [
          { id: 'l3-fr-cambur-guineo', alimento: 'Cambur guineo', medidaPractica: '½ unidad', gramosCc: '90' },
          { id: 'l3-fr-grapefruit', alimento: 'Grapefruit', medidaPractica: '½ unidad', gramosCc: '180' },
          { id: 'l3-fr-toronja', alimento: 'Toronja', medidaPractica: '½ unidad', gramosCc: '180' },
          { id: 'l3-fr-manzana-con-piel', alimento: 'Manzana con piel', medidaPractica: '1 unidad pequeña o ½ unidad grande', gramosCc: '120' },
          { id: 'l3-fr-pera', alimento: 'Pera', medidaPractica: '1 unidad pequeña o ½ unidad grande', gramosCc: '120' },
          { id: 'l3-fr-cambur-manzano', alimento: 'Cambur manzano', medidaPractica: '1 unidad pequeña', gramosCc: '90' },
          { id: 'l3-fr-kiwi', alimento: 'Kiwi', medidaPractica: '1 unidad pequeña', gramosCc: '100' },
          { id: 'l3-fr-mamey', alimento: 'Mamey', medidaPractica: '1 unidad pequeña', gramosCc: '170' },
          { id: 'l3-fr-mango-unidad', alimento: 'Mango', medidaPractica: '1 unidad pequeña', gramosCc: '90' },
          { id: 'l3-fr-naranja', alimento: 'Naranja', medidaPractica: '1 unidad pequeña', gramosCc: '190' },
          { id: 'l3-fr-nectarina', alimento: 'Nectarina', medidaPractica: '1 unidad pequeña', gramosCc: '120' },
          { id: 'l3-fr-nispero', alimento: 'Níspero', medidaPractica: '1 unidad pequeña', gramosCc: '90' },
          { id: 'l3-fr-rinon', alimento: 'Riñon', medidaPractica: '1 unidad pequeña', gramosCc: '80' },
          { id: 'l3-fr-albaricoque', alimento: 'Albaricoque', medidaPractica: '1 unidad mediana', gramosCc: '110' },
          { id: 'l3-fr-fruta-de-pan', alimento: 'Fruta de pan', medidaPractica: '1 unidad mediana', gramosCc: '70' },
          { id: 'l3-fr-guayaba-rosada', alimento: 'Guayaba rosada', medidaPractica: '1 unidad mediana', gramosCc: '200' },
          { id: 'l3-fr-granadina', alimento: 'Granadina', medidaPractica: '1 unidad mediana', gramosCc: '100' },
          { id: 'l3-fr-hicaco', alimento: 'Hicaco', medidaPractica: '1 unidad mediana', gramosCc: '120' },
          { id: 'l3-fr-jobo', alimento: 'Jobo', medidaPractica: '1 unidad mediana', gramosCc: '100' },
          { id: 'l3-fr-mandarina', alimento: 'Mandarina', medidaPractica: '1 unidad mediana', gramosCc: '130' },
          { id: 'l3-fr-melocoton', alimento: 'Melocotón', medidaPractica: '1 unidad mediana', gramosCc: '80' },
          { id: 'l3-fr-tuna', alimento: 'Tuna', medidaPractica: '1 unidad mediana', gramosCc: '80' },
          { id: 'l3-fr-ciruelas-importadas', alimento: 'Ciruelas (importadas)', medidaPractica: '2 unidades pequeñas', gramosCc: '150' },
          { id: 'l3-fr-durazno', alimento: 'Durazno', medidaPractica: '2 unidades pequeñas', gramosCc: '120' },
          { id: 'l3-fr-higo-fresco', alimento: 'Higo (fresco)', medidaPractica: '2 unidades pequeñas', gramosCc: '100' },
          { id: 'l3-fr-parchita', alimento: 'Parchita', medidaPractica: '2 unidades pequeñas', gramosCc: '140' },
          { id: 'l3-fr-pomarrosa', alimento: 'Pomarrosa o Pomagás', medidaPractica: '2 unidades pequeñas', gramosCc: '150' },
          { id: 'l3-fr-ciruela-huesito', alimento: 'Ciruela de huesito', medidaPractica: '8 unidades', gramosCc: '90' },
          { id: 'l3-fr-cerezas-semeruco', alimento: 'Cerezas (semeruco)', medidaPractica: '12 unidades', gramosCc: '160' },
          { id: 'l3-fr-uvas', alimento: 'Uvas', medidaPractica: '15 unidades pequeñas, 12 unidades medianas o 6 unidades grandes', gramosCc: '90' },
          { id: 'l3-fr-zapote', alimento: 'Zapote', medidaPractica: '¼ unidad', gramosCc: '60' },
          { id: 'l3-fr-pina', alimento: 'Piña', medidaPractica: '¾ taza', gramosCc: '100' },
          { id: 'l3-fr-mora', alimento: 'Mora', medidaPractica: '¾ taza', gramosCc: '120' },
          { id: 'l3-fr-ensalada-frutas', alimento: 'Ensaladas de frutas naturales', medidaPractica: '½ taza', gramosCc: '-' },
          { id: 'l3-fr-guanabana-pulpa', alimento: 'Guanábana (pulpa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l3-fr-mango-taza', alimento: 'Mango', medidaPractica: '½ taza', gramosCc: '-' },
          { id: 'l3-fr-fresas', alimento: 'Fresas', medidaPractica: '1 taza', gramosCc: '180' },
          { id: 'l3-fr-mamon', alimento: 'Mamón', medidaPractica: '1 taza', gramosCc: '90' },
          { id: 'l3-fr-melon-verde', alimento: 'Melón verde', medidaPractica: '1 ½ taza', gramosCc: '200' },
          { id: 'l3-fr-lechosa', alimento: 'Lechosa', medidaPractica: '2 tazas (en cubos)', gramosCc: '200' },
          { id: 'l3-fr-melon-rosado', alimento: 'Melón rosado', medidaPractica: '2 tazas (en cubos)', gramosCc: '300' },
          { id: 'l3-fr-patilla', alimento: 'Patilla', medidaPractica: '2 tazas (en cubos)', gramosCc: '300' },
          { id: 'l3-fr-tamarindo-pulpa', alimento: 'Tamarindo (pulpa)', medidaPractica: '1 cucharada', gramosCc: '20' },
        ],
      },
      {
        id: 'sg-3-deshidratadas',
        nombre: 'Frutas deshidratadas',
        items: [
          { id: 'l3-des-albaricoque', alimento: 'Albaricoque', medidaPractica: '8 unidades pequeñas (orejones)', gramosCc: '-' },
          { id: 'l3-des-ciruelas-pasas', alimento: 'Ciruelas pasas', medidaPractica: '3 unidades', gramosCc: '-' },
          { id: 'l3-des-datiles', alimento: 'Dátiles', medidaPractica: '3 unidades', gramosCc: '-' },
          { id: 'l3-des-higos', alimento: 'Higos', medidaPractica: '1 ½ unidades', gramosCc: '-' },
          { id: 'l3-des-manzana', alimento: 'Manzana', medidaPractica: '4 unidades (aros)', gramosCc: '-' },
          { id: 'l3-des-pasitas', alimento: 'Pasitas', medidaPractica: '2 cucharadas', gramosCc: '-' },
        ],
      },
    ],
    tipsNutricionales: [
      'Las frutas cítricas, son muy buena fuente de vitamina C.',
      'La cantidad de fruta a utilizarse en la preparación de jugos naturales o batidos de frutas, es el equivalente en gramos de una ración.',
    ],
  },

  // =========================================================================
  // LISTA Nº 4: ALMIDONES, CEREALES Y PANES (62 alimentos)
  // =========================================================================
  {
    id: 'lista-4-almidones',
    numero: 4,
    titulo: 'LISTA Nº 4: ALMIDONES, CEREALES Y PANES',
    tituloCorto: '4. Almidones y Cereales',
    colorPalette: LISTAS_INTERCAMBIOS_COLORES['lista-4-almidones'],
    paginaFuente: '6-8',
    aporteResumen:
      'Un intercambio de almidones, cereales y panes contiene: 2 a 3 gramos de proteínas, 15 gramos de carbohidratos, grasas (0 a 5 gramos) fibra dietética y aportan 80 calorías.',
    introTabla: 'De manera práctica, un intercambio de almidones corresponde a:',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        id: 'sg-4-cereales',
        nombre: 'Cereales',
        items: [
          { id: 'l4-cer-arepa-maiz', alimento: 'Arepa de maíz', medidaPractica: '1 unidad (pequeña)', gramosCc: '40' },
          { id: 'l4-cer-tortilla-maiz', alimento: 'Tortilla de maíz (13 cm diámetro)', medidaPractica: '1 unidad', gramosCc: '-' },
          { id: 'l4-cer-mazorca', alimento: 'Mazorca', medidaPractica: '½ unidad', gramosCc: '70' },
          { id: 'l4-cer-arroz-cocido', alimento: 'Arroz cocido', medidaPractica: '½ taza', gramosCc: '80' },
          { id: 'l4-cer-cereales-cocidos', alimento: 'Cereales cocidos en agua', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-cer-cereales-integrales', alimento: 'Cereales integrales (Special K, All Bran, etc.)', medidaPractica: '½ taza', gramosCc: '20' },
          { id: 'l4-cer-hojuelas-azucaradas', alimento: 'Hojuelas de maíz azucaradas', medidaPractica: '½ taza', gramosCc: '20' },
          { id: 'l4-cer-maiz-granos', alimento: 'Maíz (en granos)', medidaPractica: '½ taza', gramosCc: '120' },
          { id: 'l4-cer-arroz-inflado', alimento: 'Arroz inflado', medidaPractica: '¾ taza', gramosCc: '25' },
          { id: 'l4-cer-hojuelas-maiz', alimento: 'Hojuelas de maíz', medidaPractica: '¾ taza', gramosCc: '25' },
          { id: 'l4-cer-cotufas', alimento: 'Cotufas (sin grasa)', medidaPractica: '3 tazas', gramosCc: '25' },
          { id: 'l4-cer-granola', alimento: 'Granola baja en grasa', medidaPractica: '¼ taza', gramosCc: '20' },
          { id: 'l4-cer-muesli', alimento: 'Muesli', medidaPractica: '¼ taza', gramosCc: '20' },
          {
            id: 'l4-cer-pastas-trigo',
            alimento:
              'Pastas — De trigo: Plumas, Pastina, Macarrones, Fideos, Fidellines, Tornillos, Vermicelli, Tallarines, Espaguetis, Linguinis, Lasagna, Coditos, etc.',
            medidaPractica: '½ taza',
            gramosCc: '70',
          },
          {
            id: 'l4-cer-pastas-sin-gluten',
            alimento: 'Pastas sin gluten: pasta de arroz y pasta de maíz.',
            medidaPractica: '½ taza',
            gramosCc: '70',
          },
          { id: 'l4-cer-avena', alimento: 'Avena (en hojuelas)', medidaPractica: '2 cucharadas', gramosCc: '16' },
          { id: 'l4-cer-chia', alimento: 'Chía', medidaPractica: '2 cucharadas', gramosCc: '16' },
          { id: 'l4-cer-germen-trigo', alimento: 'Germen de trigo (sin miel)', medidaPractica: '2 cucharadas', gramosCc: '16' },
          { id: 'l4-cer-harinas', alimento: 'Harina de arroz, avena, cebada o maicena', medidaPractica: '2 cucharadas', gramosCc: '16' },
        ],
      },
      {
        id: 'sg-4-tuberculos',
        nombre: 'Tubérculos y Plátano',
        items: [
          { id: 'l4-tub-apio-yuca', alimento: 'Apio, ñame, ocumo, yuca, topocho', medidaPractica: '1 trozo (pequeño)', gramosCc: '60' },
          {
            id: 'l4-tub-pure',
            alimento: 'Apio, batata, ñame, papa ocumo (puré sin grasa ni leche) / Papa (puré sin grasa ni leche)',
            medidaPractica: '½ taza',
            gramosCc: '110',
          },
          { id: 'l4-tub-batata', alimento: 'Batata', medidaPractica: '1 trozo', gramosCc: '65' },
          { id: 'l4-tub-papa', alimento: 'Papa', medidaPractica: '1 unidad (pequeña)', gramosCc: '100' },
          { id: 'l4-tub-papa-amarilla', alimento: 'Papa amarilla colombiana (mini)', medidaPractica: '5 unidades', gramosCc: '100' },
          { id: 'l4-tub-platano', alimento: 'Plátano', medidaPractica: '¼ unidad', gramosCc: '50' },
        ],
      },
      {
        id: 'sg-4-leguminosas',
        nombre: 'Leguminosas',
        items: [
          { id: 'l4-leg-arvejas', alimento: 'Arvejas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-caraotas', alimento: 'Caraotas negras, blancas y rojas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-frijoles', alimento: 'Frijoles (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-frijol-bayo', alimento: 'Frijol Bayo (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-garbanzos', alimento: 'Garbanzos (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-guisantes', alimento: 'Guisantes (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-habas', alimento: 'Habas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-lentejas', alimento: 'Lentejas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-quinchoncho', alimento: 'Quinchoncho (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { id: 'l4-leg-quinoa', alimento: 'Quínoa', medidaPractica: '¼ taza', gramosCc: '40' },
        ],
      },
      {
        id: 'sg-4-panes',
        nombre: 'Panes',
        items: [
          { id: 'l4-pan-arabe-pita', alimento: 'Árabe-pita', medidaPractica: '¼ unidad (grande) / ½ unidad (mediano)', gramosCc: '30' },
          { id: 'l4-pan-bajo-calorias', alimento: 'Bajo en calorías (ligero)', medidaPractica: '2 rebanadas', gramosCc: '36' },
          { id: 'l4-pan-sueco', alimento: 'Sueco', medidaPractica: '2 rebanadas', gramosCc: '20' },
          { id: 'l4-pan-crotones', alimento: 'Crotones (sin grasa)', medidaPractica: '1 taza', gramosCc: '-' },
          { id: 'l4-pan-frances-canilla', alimento: 'Francés, Italiano, Canilla o Campesino', medidaPractica: '¼ unidad', gramosCc: '30' },
          { id: 'l4-pan-hamburguesa', alimento: 'Hamburguesa, perro caliente o francés', medidaPractica: '½ unidad', gramosCc: '-' },
          { id: 'l4-pan-panecillos', alimento: 'Panecillos', medidaPractica: '½ unidad', gramosCc: '30' },
          { id: 'l4-pan-azimo', alimento: 'Ázimo (matzoh)', medidaPractica: '½ unidad', gramosCc: '30' },
          { id: 'l4-pan-banquete', alimento: 'Pan de banquete', medidaPractica: '1 unidad pequeña', gramosCc: '30' },
          { id: 'l4-pan-rallado', alimento: 'Rallado o miga de pan', medidaPractica: '3 cucharadas rasas', gramosCc: '-' },
          { id: 'l4-pan-sandwich', alimento: 'Sándwich blanco o integral', medidaPractica: '1 rebanada', gramosCc: '30' },
        ],
      },
      {
        id: 'sg-4-galletas',
        nombre: 'Galletas',
        items: [
          { id: 'l4-gal-soda', alimento: 'De soda ¹', medidaPractica: '3 unidades (1 paquete)', gramosCc: '25' },
          { id: 'l4-gal-maria', alimento: 'Dulces tipo María ²', medidaPractica: '3 unidades (1 paquete)', gramosCc: '20' },
          { id: 'l4-gal-integrales', alimento: 'Integrales ²', medidaPractica: '3 unidades (1 paquete)', gramosCc: '30' },
          { id: 'l4-gal-arroz', alimento: 'De arroz ¹', medidaPractica: '2 unidades grandes o 3 unidades pequeñas', gramosCc: '20' },
          { id: 'l4-gal-maiz', alimento: 'De maíz ¹', medidaPractica: '2 unidades grandes o 5 unidades pequeñas', gramosCc: '20' },
          { id: 'l4-gal-sin-gluten', alimento: 'Dulces sin glutten ²', medidaPractica: '3 unidades pequeñas', gramosCc: '20' },
        ],
      },
      {
        id: 'sg-4-preparados',
        nombre: 'Alimentos preparados',
        items: [
          { id: 'l4-prep-cachapa', alimento: 'Cachapa ¹', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { id: 'l4-prep-panqueca', alimento: 'Panqueca (9 cm diámetro) ¹', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { id: 'l4-prep-ponque', alimento: 'Ponqué (6 cm diámetro) ³', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
        ],
      },
      {
        id: 'sg-4-otros',
        nombre: 'Otros',
        items: [
          { id: 'l4-otr-casabe', alimento: 'Casabe', medidaPractica: '1 trozo pequeño', gramosCc: '20' },
          { id: 'l4-otr-casabitos', alimento: 'Casabitos', medidaPractica: '5 unidades', gramosCc: '20' },
          { id: 'l4-otr-hallaquita-maiz', alimento: 'Hallaquita o bollito de maíz', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { id: 'l4-otr-hallaquita-arroz', alimento: 'Hallaquita o bollito de arroz', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { id: 'l4-otr-petit-pois', alimento: 'Petit pois frescos, congelados o enlatados sin sodio', medidaPractica: '½ taza', gramosCc: '-' },
          { id: 'l4-otr-senoritas', alimento: 'Señoritas', medidaPractica: '2 unidades', gramosCc: '20' },
          { id: 'l4-otr-taco-mexicano', alimento: 'Taco mexicano', medidaPractica: '2 unidades', gramosCc: '-' },
        ],
      },
    ],
    notas: [
      '(1) considerar 1 gramo de grasa',
      '(2) considerar 5 gramos de grasa',
    ],
    tipsNutricionales: [
      'Las porciones son medidas después de cocinar.',
      'La mayoría de los almidones son buena fuente de vitaminas del complejo B.',
      'Los alimentos elaborados de grano entero son buena fuente de fibra.',
      'Los cereales secos y leguminosas son buena fuente de proteínas y fibra.',
    ],
  },

  // =========================================================================
  // LISTA Nº 5: CARNES O SUSTITUTOS (24 alimentos)
  // =========================================================================
  {
    id: 'lista-5-carnes',
    numero: 5,
    titulo: 'LISTA Nº 5: CARNES O SUSTITUTOS',
    tituloCorto: '5. Carnes y Sustitutos',
    colorPalette: LISTAS_INTERCAMBIOS_COLORES['lista-5-carnes'],
    paginaFuente: 9,
    aporteIntro: 'Un intercambio de carne aporta:',
    tablaAportes: {
      headers: ['TIPO DE CARNE', 'PROTEINAS', 'GRASA', 'CALORIAS'],
      rows: [
        ['Magra', '7', '3', '55'],
        ['Semi gorda', '7', '5', '75'],
        ['Gorda', '7', '8', '100'],
      ],
    },
    introTabla: 'De manera práctica, un intercambio de carne o sustituto corresponde a:',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        id: 'sg-5-magras',
        nombre: 'Carnes Magras',
        items: [
          {
            id: 'l5-mag-caza',
            alimento: 'Animales de caza: faisán (sin piel), venado, búfalo, ganso (sin piel), conejo',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molido, mechado o desmenuzado sin aliños)',
            gramosCc: '30',
          },
          {
            id: 'l5-mag-aves',
            alimento: 'Aves de corral: pollo, gallina o pavo (carne blanca s/piel)',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molido, mechado o desmenuzado sin aliños)',
            gramosCc: '30',
          },
          {
            id: 'l5-mag-pescados',
            alimento: 'Pescados: fresco o congelado, lenguado, bacalao, atún',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molido, mechado o desmenuzado sin aliños)',
            gramosCc: '30',
          },
          { id: 'l5-mag-sardina-fresca', alimento: 'Sardina Fresca', medidaPractica: '5 unidades', gramosCc: '35' },
          { id: 'l5-mag-claras-huevo', alimento: 'Huevos: claras (gallina)', medidaPractica: '2 unidades', gramosCc: '50' },
          { id: 'l5-mag-jamon-pierna', alimento: 'Jamón de pierna', medidaPractica: '1 lonja gruesa o 2 finas', gramosCc: '30' },
          { id: 'l5-mag-pechuga-pavo', alimento: 'Pechuga de pavo o pollo', medidaPractica: '1 lonja gruesa o 2 finas', gramosCc: '30' },
          { id: 'l5-mag-mariscos', alimento: 'Mariscos y/o moluscos: almejas, langosta, camarón', medidaPractica: '-', gramosCc: '30' },
          { id: 'l5-mag-queso-parmesano', alimento: 'Queso: Parmesano rallado', medidaPractica: '1 cucharada rasa', gramosCc: '15' },
          { id: 'l5-mag-queso-requeson', alimento: 'Queso: Requesón', medidaPractica: '¼ taza', gramosCc: '30' },
        ],
      },
      {
        id: 'sg-5-semigordas',
        nombre: 'Carnes Semigordas',
        items: [
          { id: 'l5-sem-caza', alimento: 'Animales de caza: cordero (costilla), ternera (chuleta)', medidaPractica: '1 trozo pequeño', gramosCc: '30' },
          {
            id: 'l5-sem-aves',
            alimento: 'Aves de corral: pollo, gallina o pavo (carne oscura c/ piel)',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          {
            id: 'l5-sem-res',
            alimento: 'Res: la mayoría de las carnes res entran en esta categoría',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          {
            id: 'l5-sem-cerdo-lomo',
            alimento: 'Cerdo: lomo',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          {
            id: 'l5-sem-pescados',
            alimento: 'Pescados: cualquier tipo',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          { id: 'l5-sem-huevo-entero', alimento: 'Huevos: Entero (gallina)', medidaPractica: '1 unidad', gramosCc: '50' },
          { id: 'l5-sem-queso-mozzarella', alimento: 'Quesos (con 5 g de grasa): Mozzarella', medidaPractica: '1 reb gruesa o 2 finas', gramosCc: '30' },
          { id: 'l5-sem-queso-bufala', alimento: 'Quesos (con 5 g de grasa): Mozzarella de búfala', medidaPractica: '1 reb gruesa o ¼ unid.', gramosCc: '30' },
          { id: 'l5-sem-queso-guayanes', alimento: 'Quesos (con 5 g de grasa): Guayanés, Ricotta o Cuajada', medidaPractica: '¼ taza', gramosCc: '30' },
          { id: 'l5-sem-queso-paisa', alimento: 'Quesos (con 5 g de grasa): Primavera, Palmita, Palmizulia o Paisa', medidaPractica: '-', gramosCc: '30' },
        ],
      },
      {
        id: 'sg-5-gordas',
        nombre: 'Carnes gordas',
        items: [
          { id: 'l5-gor-bologna', alimento: 'Bologna', medidaPractica: '1 rebanada', gramosCc: '30' },
          { id: 'l5-gor-salami', alimento: 'Salami', medidaPractica: '5 rebanadas', gramosCc: '30' },
          { id: 'l5-gor-salchicha', alimento: 'Salchicha', medidaPractica: '1 unidad regular', gramosCc: '30' },
          { id: 'l5-gor-queso-amarillo', alimento: 'Queso amarillo tipo Gouda', medidaPractica: '1 reb gruesa o 2 finas', gramosCc: '30' },
        ],
      },
    ],
  },

  // =========================================================================
  // LISTA Nº 6: GRASAS (26 alimentos)
  // =========================================================================
  {
    id: 'lista-6-grasas',
    numero: 6,
    titulo: 'LISTA Nº 6: GRASAS',
    tituloCorto: '6. Grasas',
    colorPalette: LISTAS_INTERCAMBIOS_COLORES['lista-6-grasas'],
    paginaFuente: 10,
    aporteResumen: 'Un intercambio de grasas contiene: 5 gramos de grasas y aportan 45 calorías.',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        id: 'sg-6-monoinsaturadas',
        nombre: 'Grasas Monoinsaturadas',
        items: [
          { id: 'l6-mono-aceite', alimento: 'Aceite (canola, oliva, maní)', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-mono-aceitunas-negras', alimento: 'Aceitunas: Negras', medidaPractica: '8 unidades grandes', gramosCc: '30' },
          { id: 'l6-mono-aceitunas-verdes', alimento: 'Aceitunas: Verdes (rellenas)', medidaPractica: '10 unidades grandes', gramosCc: '30' },
          { id: 'l6-mono-aguacate', alimento: 'Aguacate', medidaPractica: '1/8 unidad / 2 cucharadas trituradas', gramosCc: '30' },
          { id: 'l6-mono-mantequilla-almendra', alimento: 'Mantequilla de almendra o maní', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { id: 'l6-mono-almendras', alimento: 'Nueces: Almendras', medidaPractica: '6 unidades', gramosCc: '6' },
          { id: 'l6-mono-mani-concha', alimento: 'Nueces: Maní (en concha)', medidaPractica: '10 unidades', gramosCc: '6' },
          { id: 'l6-mono-nuez-lisa', alimento: 'Nueces: Nuez lisa', medidaPractica: '2 unidades', gramosCc: '-' },
          { id: 'l6-mono-ajonjoli', alimento: 'Semillas de ajonjolí', medidaPractica: '1 cucharada', gramosCc: '-' },
        ],
      },
      {
        id: 'sg-6-poliinsaturadas',
        nombre: 'Grasas Poliinsaturadas',
        items: [
          { id: 'l6-poli-aceite', alimento: 'Aceite: maíz, girasol o soya', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-poli-mayonesa-regular', alimento: 'Mayonesa (regular)', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-poli-aderezo-bajo-1', alimento: 'Aderezo bajo en grasas (Miracle Whip®)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { id: 'l6-poli-linaza-polvo', alimento: 'Linaza en polvo', medidaPractica: '2 cucharadas', gramosCc: '20' },
          { id: 'l6-poli-margarina-kosher', alimento: 'Margarina sin sólidos de leche tipo Kosher', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-poli-mayonesa-ligera', alimento: 'Mayonesa (ligera)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { id: 'l6-poli-aderezo-bajo-2', alimento: 'Aderezo bajo en grasas (Miracle Whip®)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { id: 'l6-poli-nueces', alimento: 'Nueces', medidaPractica: '2 unidades', gramosCc: '-' },
        ],
      },
      {
        id: 'sg-6-saturadas',
        nombre: 'Grasas Saturadas',
        items: [
          { id: 'l6-sat-aceite-coco', alimento: 'Aceite de coco', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-sat-coco-rallado', alimento: 'Coco endulzado, rallado', medidaPractica: '2 cucharadas', gramosCc: '-' },
          { id: 'l6-sat-mantequilla', alimento: 'Mantequilla', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-sat-manteca-cerdo', alimento: 'Manteca de cerdo', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-sat-margarina-regular', alimento: 'Margarina regular', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { id: 'l6-sat-margarina-ligera', alimento: 'Margarina (ligera)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { id: 'l6-sat-queso-crema', alimento: 'Queso crema regular', medidaPractica: '1 cucharada', gramosCc: '15' },
          { id: 'l6-sat-queso-fundido', alimento: 'Queso fundido estilo americano', medidaPractica: '1 cucharada', gramosCc: '15' },
          {
            id: 'l6-sat-tocineta',
            alimento: 'Tocineta (cocida)',
            medidaPractica: '2 unidades finas tostaditas o 1 unidad gruesa tostadita',
            gramosCc: '9',
          },
        ],
      },
    ],
  },
]

export function getListaAlimentoIds(lista) {
  if (!lista) return []
  if (lista.tipoTabla === 'lista_simple') {
    return (lista.alimentosSimples || []).map(item => (typeof item === 'string' ? item : item.id))
  }
  return (lista.subgrupos || []).flatMap(sg => (sg.items || []).map(it => it.id))
}

export const ALL_ALIMENTOS_INTERCAMBIOS_IDS = LISTAS_INTERCAMBIOS_UCV.flatMap(getListaAlimentoIds)
export const TOTAL_ALIMENTOS_INTERCAMBIOS = ALL_ALIMENTOS_INTERCAMBIOS_IDS.length
