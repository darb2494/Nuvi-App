/**
 * LISTAS DE INTERCAMBIOS DE ALIMENTOS (UCV — Adaptación ADA/ADA 2003, rev. febrero 2018)
 *
 * Extraído íntegramente desde la página 2 hasta la página 10 del documento oficial.
 * La página 1 (portada institucional) ha sido omitida intencionalmente.
 */

export const LISTA_INTERCAMBIOS_UCV_META = {
  titulo: 'Listas de Intercambios de Alimentos',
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

export const LISTAS_INTERCAMBIOS_UCV = [
  // =========================================================================
  // LISTA Nº 1: LECHE Y SUSTITUTOS (Página 2)
  // =========================================================================
  {
    id: 'lista-1-leche',
    numero: 1,
    titulo: 'LISTA Nº 1: LECHE Y SUSTITUTOS',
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
        nombre: 'Leche baja en grasa',
        items: [
          { alimento: 'Leche descremada 1%', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Yogurt con frutas descremada (sin azúcar)', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Leche descremada 1% en polvo', medidaPractica: '4 cucharadas', gramosCc: '32' },
          { alimento: 'Leche evaporada descremada', medidaPractica: '½ taza 4 onzas', gramosCc: '120' },
          { alimento: 'Yogurt simple descremado (firme)', medidaPractica: '¾ taza', gramosCc: '180' },
        ],
      },
      {
        nombre: 'Leche semidescremada',
        items: [
          { alimento: 'Leche semidescremada al 2%', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Leche acidificada', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Leche semidescremada en polvo al 2%', medidaPractica: '4 cucharadas', gramosCc: '32' },
          { alimento: 'Yogurt líquido semidescremado c/ frutas', medidaPractica: '¾ taza', gramosCc: '180' },
        ],
      },
      {
        nombre: 'Leche entera',
        items: [
          { alimento: 'Kéfir', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Leche entera', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Leche de cabra', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Suero de leche', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Leche entera en polvo', medidaPractica: '4 cucharadas', gramosCc: '32' },
          { alimento: 'Leche evaporada', medidaPractica: '½ taza 4 onzas', gramosCc: '120' },
        ],
      },
      {
        nombre: 'Deslactosados',
        items: [
          { alimento: 'Leche deslactosada', medidaPractica: '1 taza 8 onzas', gramosCc: '240' },
          { alimento: 'Yogurt deslactosado', medidaPractica: '¾ taza', gramosCc: '180' },
        ],
      },
    ],
  },

  // =========================================================================
  // LISTA Nº 2: HORTALIZAS Y VEGETALES (Página 3)
  // =========================================================================
  {
    id: 'lista-2-hortalizas',
    numero: 2,
    titulo: 'LISTA Nº 2: HORTALIZAS Y VEGETALES',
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
      'Acelgas',
      'Ají dulce',
      'Ajo',
      'Ajo porro',
      'Alcachofa',
      'Alfalfa',
      'Auyama',
      'Apio-España o Celery',
      'Berenjena',
      'Berros',
      'Brócoli',
      'Brotes o germinados chinos',
      'Calabacín',
      'Cebolla',
      'Cebollín',
      'Coliflor',
      'Chayota',
      'Chicoria o Escarola',
      'Espárragos',
      'Espinaca',
      'Hinojo',
      'Hongos o Champiñones',
      'Jugo de tomate',
      'Lechuga (criolla, Romana, Americana)',
      'Nabo',
      'Palmito',
      'Pepino',
      'Perejil',
      'Pimentón',
      'Pimiento',
      'Quimbombó',
      'Rábanos',
      'Remolacha',
      'Repollitos de Bruselas',
      'Repollo blanco y morado',
      'Rúgula',
      'Radiquio',
      'Tomate',
      'Vainitas',
      'Zanahoria',
    ],
    notas: ['NOTA: los vegetales usados como aliños (5 a 10 g) no conforman un intercambio'],
  },

  // =========================================================================
  // LISTA Nº 3: FRUTAS (Páginas 4 y 5)
  // =========================================================================
  {
    id: 'lista-3-frutas',
    numero: 3,
    titulo: 'LISTA Nº 3: FRUTAS',
    paginaFuente: '4-5',
    aporteResumen:
      'Un intercambio de frutas contiene: 15 gramos de carbohidratos, fibra dietética (0,5 gramos en frutas licuadas o en jugo o batido y 2 gramos en frutas enteras, congeladas y deshidratadas) y aportan 60 calorías.',
    notasPrevias: ['En algunos casos el peso incluye piel, corazón, semillas y corteza.'],
    introTabla: 'De manera práctica, un intercambio de frutas se corresponde con:',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        nombre: 'Frutas frescas',
        items: [
          { alimento: 'Cambur guineo', medidaPractica: '½ unidad', gramosCc: '90' },
          { alimento: 'Grapefruit', medidaPractica: '½ unidad', gramosCc: '180' },
          { alimento: 'Toronja', medidaPractica: '½ unidad', gramosCc: '180' },
          { alimento: 'Manzana con piel', medidaPractica: '1 unidad pequeña o ½ unidad grande', gramosCc: '120' },
          { alimento: 'Pera', medidaPractica: '1 unidad pequeña o ½ unidad grande', gramosCc: '120' },
          { alimento: 'Cambur manzano', medidaPractica: '1 unidad pequeña', gramosCc: '90' },
          { alimento: 'Kiwi', medidaPractica: '1 unidad pequeña', gramosCc: '100' },
          { alimento: 'Mamey', medidaPractica: '1 unidad pequeña', gramosCc: '170' },
          { alimento: 'Mango', medidaPractica: '1 unidad pequeña', gramosCc: '90' },
          { alimento: 'Naranja', medidaPractica: '1 unidad pequeña', gramosCc: '190' },
          { alimento: 'Nectarina', medidaPractica: '1 unidad pequeña', gramosCc: '120' },
          { alimento: 'Níspero', medidaPractica: '1 unidad pequeña', gramosCc: '90' },
          { alimento: 'Riñon', medidaPractica: '1 unidad pequeña', gramosCc: '80' },
          { alimento: 'Albaricoque', medidaPractica: '1 unidad mediana', gramosCc: '110' },
          { alimento: 'Fruta de pan', medidaPractica: '1 unidad mediana', gramosCc: '70' },
          { alimento: 'Guayaba rosada', medidaPractica: '1 unidad mediana', gramosCc: '200' },
          { alimento: 'Granadina', medidaPractica: '1 unidad mediana', gramosCc: '100' },
          { alimento: 'Hicaco', medidaPractica: '1 unidad mediana', gramosCc: '120' },
          { alimento: 'Jobo', medidaPractica: '1 unidad mediana', gramosCc: '100' },
          { alimento: 'Mandarina', medidaPractica: '1 unidad mediana', gramosCc: '130' },
          { alimento: 'Melocotón', medidaPractica: '1 unidad mediana', gramosCc: '80' },
          { alimento: 'Tuna', medidaPractica: '1 unidad mediana', gramosCc: '80' },
          { alimento: 'Ciruelas (importadas)', medidaPractica: '2 unidades pequeñas', gramosCc: '150' },
          { alimento: 'Durazno', medidaPractica: '2 unidades pequeñas', gramosCc: '120' },
          { alimento: 'Higo (fresco)', medidaPractica: '2 unidades pequeñas', gramosCc: '100' },
          { alimento: 'Parchita', medidaPractica: '2 unidades pequeñas', gramosCc: '140' },
          { alimento: 'Pomarrosa o Pomagás', medidaPractica: '2 unidades pequeñas', gramosCc: '150' },
          { alimento: 'Ciruela de huesito', medidaPractica: '8 unidades', gramosCc: '90' },
          { alimento: 'Cerezas (semeruco)', medidaPractica: '12 unidades', gramosCc: '160' },
          { alimento: 'Uvas', medidaPractica: '15 unidades pequeñas, 12 unidades medianas o 6 unidades grandes', gramosCc: '90' },
          { alimento: 'Zapote', medidaPractica: '¼ unidad', gramosCc: '60' },
          { alimento: 'Piña', medidaPractica: '¾ taza', gramosCc: '100' },
          { alimento: 'Mora', medidaPractica: '¾ taza', gramosCc: '120' },
          { alimento: 'Ensaladas de frutas naturales', medidaPractica: '½ taza', gramosCc: '-' },
          { alimento: 'Guanábana (pulpa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Mango', medidaPractica: '½ taza', gramosCc: '-' },
          { alimento: 'Fresas', medidaPractica: '1 taza', gramosCc: '180' },
          { alimento: 'Mamón', medidaPractica: '1 taza', gramosCc: '90' },
          { alimento: 'Melón verde', medidaPractica: '1 ½ taza', gramosCc: '200' },
          { alimento: 'Lechosa', medidaPractica: '2 tazas (en cubos)', gramosCc: '200' },
          { alimento: 'Melón rosado', medidaPractica: '2 tazas (en cubos)', gramosCc: '300' },
          { alimento: 'Patilla', medidaPractica: '2 tazas (en cubos)', gramosCc: '300' },
          { alimento: 'Tamarindo (pulpa)', medidaPractica: '1 cucharada', gramosCc: '20' },
        ],
      },
      {
        nombre: 'Frutas deshidratadas',
        items: [
          { alimento: 'Albaricoque', medidaPractica: '8 unidades pequeñas (orejones)', gramosCc: '-' },
          { alimento: 'Ciruelas pasas', medidaPractica: '3 unidades', gramosCc: '-' },
          { alimento: 'Dátiles', medidaPractica: '3 unidades', gramosCc: '-' },
          { alimento: 'Higos', medidaPractica: '1 ½ unidades', gramosCc: '-' },
          { alimento: 'Manzana', medidaPractica: '4 unidades (aros)', gramosCc: '-' },
          { alimento: 'Pasitas', medidaPractica: '2 cucharadas', gramosCc: '-' },
        ],
      },
    ],
    tipsNutricionales: [
      'Las frutas cítricas, son muy buena fuente de vitamina C.',
      'La cantidad de fruta a utilizarse en la preparación de jugos naturales o batidos de frutas, es el equivalente en gramos de una ración.',
    ],
  },

  // =========================================================================
  // LISTA Nº 4: ALMIDONES, CEREALES Y PANES (Páginas 6, 7 y 8)
  // =========================================================================
  {
    id: 'lista-4-almidones',
    numero: 4,
    titulo: 'LISTA Nº 4: ALMIDONES, CEREALES Y PANES',
    paginaFuente: '6-8',
    aporteResumen:
      'Un intercambio de almidones, cereales y panes contiene: 2 a 3 gramos de proteínas, 15 gramos de carbohidratos, grasas (0 a 5 gramos) fibra dietética y aportan 80 calorías.',
    introTabla: 'De manera práctica, un intercambio de almidones corresponde a:',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        nombre: 'Cereales',
        items: [
          { alimento: 'Arepa de maíz', medidaPractica: '1 unidad (pequeña)', gramosCc: '40' },
          { alimento: 'Tortilla de maíz (13 cm diámetro)', medidaPractica: '1 unidad', gramosCc: '-' },
          { alimento: 'Mazorca', medidaPractica: '½ unidad', gramosCc: '70' },
          { alimento: 'Arroz cocido', medidaPractica: '½ taza', gramosCc: '80' },
          { alimento: 'Cereales cocidos en agua', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Cereales integrales (Special K, All Bran, etc.)', medidaPractica: '½ taza', gramosCc: '20' },
          { alimento: 'Hojuelas de maíz azucaradas', medidaPractica: '½ taza', gramosCc: '20' },
          { alimento: 'Maíz (en granos)', medidaPractica: '½ taza', gramosCc: '120' },
          { alimento: 'Arroz inflado', medidaPractica: '¾ taza', gramosCc: '25' },
          { alimento: 'Hojuelas de maíz', medidaPractica: '¾ taza', gramosCc: '25' },
          { alimento: 'Cotufas (sin grasa)', medidaPractica: '3 tazas', gramosCc: '25' },
          { alimento: 'Granola baja en grasa', medidaPractica: '¼ taza', gramosCc: '20' },
          { alimento: 'Muesli', medidaPractica: '¼ taza', gramosCc: '20' },
          {
            alimento:
              'Pastas — De trigo: Plumas, Pastina, Macarrones, Fideos, Fidellines, Tornillos, Vermicelli, Tallarines, Espaguetis, Linguinis, Lasagna, Coditos, etc.',
            medidaPractica: '½ taza',
            gramosCc: '70',
          },
          {
            alimento: 'Pastas sin gluten: pasta de arroz y pasta de maíz.',
            medidaPractica: '½ taza',
            gramosCc: '70',
          },
          { alimento: 'Avena (en hojuelas)', medidaPractica: '2 cucharadas', gramosCc: '16' },
          { alimento: 'Chía', medidaPractica: '2 cucharadas', gramosCc: '16' },
          { alimento: 'Germen de trigo (sin miel)', medidaPractica: '2 cucharadas', gramosCc: '16' },
          { alimento: 'Harina de arroz, avena, cebada o maicena', medidaPractica: '2 cucharadas', gramosCc: '16' },
        ],
      },
      {
        nombre: 'Tubérculos y Plátano',
        items: [
          { alimento: 'Apio, ñame, ocumo, yuca, topocho', medidaPractica: '1 trozo (pequeño)', gramosCc: '60' },
          {
            alimento: 'Apio, batata, ñame, papa ocumo (puré sin grasa ni leche) / Papa (puré sin grasa ni leche)',
            medidaPractica: '½ taza',
            gramosCc: '110',
          },
          { alimento: 'Batata', medidaPractica: '1 trozo', gramosCc: '65' },
          { alimento: 'Papa', medidaPractica: '1 unidad (pequeña)', gramosCc: '100' },
          { alimento: 'Papa amarilla colombiana (mini)', medidaPractica: '5 unidades', gramosCc: '100' },
          { alimento: 'Plátano', medidaPractica: '¼ unidad', gramosCc: '50' },
        ],
      },
      {
        nombre: 'Leguminosas',
        items: [
          { alimento: 'Arvejas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Caraotas negras, blancas y rojas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Frijoles (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Frijol Bayo (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Garbanzos (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Guisantes (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Habas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Lentejas (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Quinchoncho (Sin agregado de grasa)', medidaPractica: '½ taza', gramosCc: '100' },
          { alimento: 'Quínoa', medidaPractica: '¼ taza', gramosCc: '40' },
        ],
      },
      {
        nombre: 'Panes',
        items: [
          { alimento: 'Árabe-pita', medidaPractica: '¼ unidad (grande) / ½ unidad (mediano)', gramosCc: '30' },
          { alimento: 'Bajo en calorías (ligero)', medidaPractica: '2 rebanadas', gramosCc: '36' },
          { alimento: 'Sueco', medidaPractica: '2 rebanadas', gramosCc: '20' },
          { alimento: 'Crotones (sin grasa)', medidaPractica: '1 taza', gramosCc: '-' },
          { alimento: 'Francés, Italiano, Canilla o Campesino', medidaPractica: '¼ unidad', gramosCc: '30' },
          { alimento: 'Hamburguesa, perro caliente o francés', medidaPractica: '½ unidad', gramosCc: '-' },
          { alimento: 'Panecillos', medidaPractica: '½ unidad', gramosCc: '30' },
          { alimento: 'Ázimo (matzoh)', medidaPractica: '½ unidad', gramosCc: '30' },
          { alimento: 'Pan de banquete', medidaPractica: '1 unidad pequeña', gramosCc: '30' },
          { alimento: 'Rallado o miga de pan', medidaPractica: '3 cucharadas rasas', gramosCc: '-' },
          { alimento: 'Sándwich blanco o integral', medidaPractica: '1 rebanada', gramosCc: '30' },
        ],
      },
      {
        nombre: 'Galletas',
        items: [
          { alimento: 'De soda ¹', medidaPractica: '3 unidades (1 paquete)', gramosCc: '25' },
          { alimento: 'Dulces tipo María ²', medidaPractica: '3 unidades (1 paquete)', gramosCc: '20' },
          { alimento: 'Integrales ²', medidaPractica: '3 unidades (1 paquete)', gramosCc: '30' },
          { alimento: 'De arroz ¹', medidaPractica: '2 unidades grandes o 3 unidades pequeñas', gramosCc: '20' },
          { alimento: 'De maíz ¹', medidaPractica: '2 unidades grandes o 5 unidades pequeñas', gramosCc: '20' },
          { alimento: 'Dulces sin glutten ²', medidaPractica: '3 unidades pequeñas', gramosCc: '20' },
        ],
      },
      {
        nombre: 'Alimentos preparados',
        items: [
          { alimento: 'Cachapa ¹', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { alimento: 'Panqueca (9 cm diámetro) ¹', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { alimento: 'Ponqué (6 cm diámetro) ³', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
        ],
      },
      {
        nombre: 'Otros',
        items: [
          { alimento: 'Casabe', medidaPractica: '1 trozo pequeño', gramosCc: '20' },
          { alimento: 'Casabitos', medidaPractica: '5 unidades', gramosCc: '20' },
          { alimento: 'Hallaquita o bollito de maíz', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { alimento: 'Hallaquita o bollito de arroz', medidaPractica: '1 unidad pequeña', gramosCc: '50' },
          { alimento: 'Petit pois frescos, congelados o enlatados sin sodio', medidaPractica: '½ taza', gramosCc: '-' },
          { alimento: 'Señoritas', medidaPractica: '2 unidades', gramosCc: '20' },
          { alimento: 'Taco mexicano', medidaPractica: '2 unidades', gramosCc: '-' },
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
  // LISTA Nº 5: CARNES O SUSTITUTOS (Página 9)
  // =========================================================================
  {
    id: 'lista-5-carnes',
    numero: 5,
    titulo: 'LISTA Nº 5: CARNES O SUSTITUTOS',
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
        nombre: 'Carnes Magras',
        items: [
          {
            alimento: 'Animales de caza: faisán (sin piel), venado, búfalo, ganso (sin piel), conejo',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molido, mechado o desmenuzado sin aliños)',
            gramosCc: '30',
          },
          {
            alimento: 'Aves de corral: pollo, gallina o pavo (carne blanca s/piel)',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molido, mechado o desmenuzado sin aliños)',
            gramosCc: '30',
          },
          {
            alimento: 'Pescados: fresco o congelado, lenguado, bacalao, atún',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molido, mechado o desmenuzado sin aliños)',
            gramosCc: '30',
          },
          { alimento: 'Sardina Fresca', medidaPractica: '5 unidades', gramosCc: '35' },
          { alimento: 'Huevos: claras (gallina)', medidaPractica: '2 unidades', gramosCc: '50' },
          { alimento: 'Jamón de pierna', medidaPractica: '1 lonja gruesa o 2 finas', gramosCc: '30' },
          { alimento: 'Pechuga de pavo o pollo', medidaPractica: '1 lonja gruesa o 2 finas', gramosCc: '30' },
          { alimento: 'Mariscos y/o moluscos: almejas, langosta, camarón', medidaPractica: '-', gramosCc: '30' },
          { alimento: 'Queso: Parmesano rallado', medidaPractica: '1 cucharada rasa', gramosCc: '15' },
          { alimento: 'Queso: Requesón', medidaPractica: '¼ taza', gramosCc: '30' },
        ],
      },
      {
        nombre: 'Carnes Semigordas',
        items: [
          { alimento: 'Animales de caza: cordero (costilla), ternera (chuleta)', medidaPractica: '1 trozo pequeño', gramosCc: '30' },
          {
            alimento: 'Aves de corral: pollo, gallina o pavo (carne oscura c/ piel)',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          {
            alimento: 'Res: la mayoría de las carnes res entran en esta categoría',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          {
            alimento: 'Cerdo: lomo',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          {
            alimento: 'Pescados: cualquier tipo',
            medidaPractica: '1 trozo pequeño o 2 cucharadas (molida, mechado o desmenuzado, sin aliños)',
            gramosCc: '30',
          },
          { alimento: 'Huevos: Entero (gallina)', medidaPractica: '1 unidad', gramosCc: '50' },
          { alimento: 'Quesos (con 5 g de grasa): Mozzarella', medidaPractica: '1 reb gruesa o 2 finas', gramosCc: '30' },
          { alimento: 'Quesos (con 5 g de grasa): Mozzarella de búfala', medidaPractica: '1 reb gruesa o ¼ unid.', gramosCc: '30' },
          { alimento: 'Quesos (con 5 g de grasa): Guayanés, Ricotta o Cuajada', medidaPractica: '¼ taza', gramosCc: '30' },
          { alimento: 'Quesos (con 5 g de grasa): Primavera, Palmita, Palmizulia o Paisa', medidaPractica: '-', gramosCc: '30' },
        ],
      },
      {
        nombre: 'Carnes gordas',
        items: [
          { alimento: 'Bologna', medidaPractica: '1 rebanada', gramosCc: '30' },
          { alimento: 'Salami', medidaPractica: '5 rebanadas', gramosCc: '30' },
          { alimento: 'Salchicha', medidaPractica: '1 unidad regular', gramosCc: '30' },
          { alimento: 'Queso amarillo tipo Gouda', medidaPractica: '1 reb gruesa o 2 finas', gramosCc: '30' },
        ],
      },
    ],
  },

  // =========================================================================
  // LISTA Nº 6: GRASAS (Página 10)
  // =========================================================================
  {
    id: 'lista-6-grasas',
    numero: 6,
    titulo: 'LISTA Nº 6: GRASAS',
    paginaFuente: 10,
    aporteResumen: 'Un intercambio de grasas contiene: 5 gramos de grasas y aportan 45 calorías.',
    tipoTabla: 'estandar',
    subgrupos: [
      {
        nombre: 'Grasas Monoinsaturadas',
        items: [
          { alimento: 'Aceite (canola, oliva, maní)', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Aceitunas: Negras', medidaPractica: '8 unidades grandes', gramosCc: '30' },
          { alimento: 'Aceitunas: Verdes (rellenas)', medidaPractica: '10 unidades grandes', gramosCc: '30' },
          { alimento: 'Aguacate', medidaPractica: '1/8 unidad / 2 cucharadas trituradas', gramosCc: '30' },
          { alimento: 'Mantequilla de almendra o maní', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { alimento: 'Nueces: Almendras', medidaPractica: '6 unidades', gramosCc: '6' },
          { alimento: 'Nueces: Maní (en concha)', medidaPractica: '10 unidades', gramosCc: '6' },
          { alimento: 'Nueces: Nuez lisa', medidaPractica: '2 unidades', gramosCc: '-' },
          { alimento: 'Semillas de ajonjolí', medidaPractica: '1 cucharada', gramosCc: '-' },
        ],
      },
      {
        nombre: 'Grasas Poliinsaturadas',
        items: [
          { alimento: 'Aceite: maíz, girasol o soya', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Mayonesa (regular)', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Aderezo bajo en grasas (Miracle Whip®)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { alimento: 'Linaza en polvo', medidaPractica: '2 cucharadas', gramosCc: '20' },
          { alimento: 'Margarina sin sólidos de leche tipo Kosher', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Mayonesa (ligera)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { alimento: 'Aderezo bajo en grasas (Miracle Whip®)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { alimento: 'Nueces', medidaPractica: '2 unidades', gramosCc: '-' },
        ],
      },
      {
        nombre: 'Grasas Saturadas',
        items: [
          { alimento: 'Aceite de coco', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Coco endulzado, rallado', medidaPractica: '2 cucharadas', gramosCc: '-' },
          { alimento: 'Mantequilla', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Manteca de cerdo', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Margarina regular', medidaPractica: '1 cucharadita', gramosCc: '5' },
          { alimento: 'Margarina (ligera)', medidaPractica: '2 cucharaditas', gramosCc: '10' },
          { alimento: 'Queso crema regular', medidaPractica: '1 cucharada', gramosCc: '15' },
          { alimento: 'Queso fundido estilo americano', medidaPractica: '1 cucharada', gramosCc: '15' },
          {
            alimento: 'Tocineta (cocida)',
            medidaPractica: '2 unidades finas tostaditas o 1 unidad gruesa tostadita',
            gramosCc: '9',
          },
        ],
      },
    ],
  },
]
