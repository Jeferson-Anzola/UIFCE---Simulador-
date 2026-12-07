import { Bloque, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  MORADO,
  ROJO,
  SUAVE,
  VERDE,
  aviso,
  figuraVacia,
  lectura,
  resultados,
  tabla,
  texto,
} from '../../core/tema';
import { Panel, curvaP, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { histograma } from '../modelos/simple';
import {
  PGDMultiple,
  corta,
  larga,
  montecarloM,
  muestraM,
  regresores,
  resumen,
  sesgoOmitida,
  varianzas,
} from '../modelos/multiple';
import { discontinua, entero, histogramaP, nube, num, rango, refMaddala } from './_comun';

const SIM_ID = 'e1-omitida';
// Salario (Y) según educación (X₁) y habilidad (X₂), correlacionadas con ρ = 0.6.
const DEF = {
  caso: 'omitida' as string,
  b0: 5,
  b1: 1,
  b2: 0.8,
  rho: 0.6,
  sigma: 3,
  n: 50,
  s1: 2,
  s2: 2,
  semilla: 1,
  R: 400,
};
type P = typeof DEF;

export const pgd = (p: P): PGDMultiple => ({
  b0: p.b0,
  b1: p.b1,
  b2: p.caso === 'irrelevante' ? 0 : p.b2,
  rho: p.rho,
  sigma: p.sigma,
  n: entero(p.n),
  s1: p.s1,
  s2: p.s2,
  semilla: entero(p.semilla),
});

export function resolver(p: P) {
  const q = pgd(p);
  if (!(p.R >= 50 && p.R <= 2000))
    throw new ErrorParametro('El número de réplicas debe estar entre 50 y 2 000.');
  const mc = montecarloM(q, entero(p.R));
  return {
    q,
    mc,
    largo: resumen(mc.map((r) => r.b1L)),
    corto: resumen(mc.map((r) => r.b1C)),
    sesgo: sesgoOmitida(q),
    v: varianzas(q),
  };
}

export function calcular(p: P): Simulacion {
  let res: ReturnType<typeof resolver>;
  try {
    res = resolver(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const { q, mc, largo, corto, sesgo, v } = res;
  const irrelevante = p.caso === 'irrelevante';
  const b1L = mc.map((r) => r.b1L);
  const b1C = mc.map((r) => r.b1C);
  const [lo, hi] = rango([...b1L, ...b1C, q.b1], 0.05);
  const hL = histograma(b1L, lo, hi, 40);
  const hC = histograma(b1C, lo, hi, 40);
  const nrm = (m: number, s: number) => (x: number) =>
    Math.exp(-0.5 * ((x - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const gx = linspace(lo, hi, 161);
  const dL = gx.map(nrm(q.b1, Math.sqrt(v.larga)));
  const dC = gx.map(nrm(q.b1 + sesgo.sesgo, Math.sqrt(v.corta)));

  const A: Panel = {
    id: '',
    titulo: `A · β̂₁ en ${mc.length} muestras: con X₂ (larga) y sin X₂ (corta)`,
    tituloX: 'Estimación de β₁',
    tituloY: 'Densidad',
    rangoX: [lo, hi],
    rangoY: [0, Math.max(...hL.densidad, ...hC.densidad, ...dL, ...dC) * 1.15],
    dominio: { x: [0, 0.52], y: [0, 1] },
    movil: { x: [0, 1], y: [0.58, 1] },
  };
  const rhos = linspace(-0.95, 0.95, 77);
  const B: Panel = irrelevante
    ? {
        id: '2',
        titulo: 'B · Costo de incluir X₂: Var(larga)/Var(corta) = FIV',
        tituloX: 'Correlación ρ entre X₁ y X₂',
        tituloY: 'FIV = 1/(1 − ρ²)',
        rangoX: [-1, 1],
        rangoY: [0, Math.max(12, v.fiv * 1.2)],
        dominio: { x: [0.6, 1], y: [0.58, 1] },
        movil: { x: [0, 1], y: [0.29, 0.48] },
      }
    : {
        id: '2',
        titulo: 'B · Sesgo de la regresión corta según ρ',
        tituloX: 'Correlación ρ entre X₁ y X₂',
        tituloY: 'Sesgo E[β̃₁] − β₁',
        rangoX: [-1, 1],
        rangoY: rango([0, ...rhos.map((r) => (q.b2 * r * q.s2) / q.s1), sesgo.sesgo], 0.1),
        dominio: { x: [0.6, 1], y: [0.58, 1] },
        movil: { x: [0, 1], y: [0.29, 0.48] },
      };
  const { x1, x2 } = regresores(q);
  const C: Panel = {
    id: '3',
    titulo: 'C · Los regresores: X₂ frente a X₁',
    tituloX: 'X₁',
    tituloY: 'X₂',
    rangoX: rango(x1, 0.08),
    rangoY: rango(x2, 0.08),
    dominio: { x: [0.6, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.19] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);

  histogramaP(fig, A, hL.centros, hL.densidad, hL.ancho, 'β̂₁ con X₂ (regresión larga)', VERDE);
  histogramaP(fig, A, hC.centros, hC.densidad, hC.ancho, 'β̃₁ sin X₂ (regresión corta)', ROJO);
  fig.layout.barmode = 'overlay';
  curvaP(fig, A, gx, dL, 'Teórica larga N(β₁, σ²/(S₁₁(1 − r²)))', VERDE, 'final');
  curvaP(fig, A, gx, dC, 'Teórica corta N(β₁ + β₂δ̂, σ²/S₁₁)', ROJO, 'final');
  equilibrioP(fig, A, q.b1, 0, 'Verdadero β₁', 'β₁', DORADO, {
    decX: 3,
    lecturas: false,
    posicion: 'top right',
  });
  if (!irrelevante)
    equilibrioP(fig, A, corto.media, 0, 'Promedio de β̃₁ (corta)', 'E[β̃₁]', ROJO, {
      decX: 3,
      lecturas: false,
      posicion: 'top left',
    });

  if (irrelevante) {
    curvaP(
      fig,
      B,
      rhos,
      rhos.map((r) => 1 / (1 - r * r)),
      'FIV teórico 1/(1 − ρ²)',
      MORADO,
      'final',
      'FIV',
    );
    equilibrioP(
      fig,
      B,
      v.r12,
      (largo.de / corto.de) ** 2,
      'Var(larga)/Var(corta) en Monte Carlo',
      'MC',
      DORADO,
      { decX: 2, decY: 2 },
    );
  } else {
    curvaP(
      fig,
      B,
      rhos,
      rhos.map((r) => (q.b2 * r * q.s2) / q.s1),
      'Sesgo poblacional β₂·ρ·s₂/s₁',
      MORADO,
      'final',
      'β₂ρs₂/s₁',
    );
    discontinua(fig, () => curvaP(fig, B, [-1, 1], [0, 0], 'Sin sesgo', SUAVE), 'dot');
    equilibrioP(fig, B, v.r12, corto.media - q.b1, 'Sesgo en Monte Carlo', 'MC', DORADO, {
      decX: 2,
      decY: 3,
    });
  }

  nube(fig, C, x1, x2, 'Observaciones (X₁, X₂)', AZUL);

  const sesgoMC = corto.media - q.b1;
  const panel: Bloque[] = [
    lectura(
      'Monte Carlo',
      tabla(
        [
          ['Media', num(largo.media, 4), num(corto.media, 4)],
          ['Sesgo', num(largo.media - q.b1, 4), num(sesgoMC, 4)],
          ['Desv. estándar', num(largo.de, 4), num(corto.de, 4)],
          [
            'ECM = sesgo² + var',
            num((largo.media - q.b1) ** 2 + largo.de ** 2, 5),
            num(sesgoMC ** 2 + corto.de ** 2, 5),
          ],
        ],
        ['', 'Larga (con X₂)', 'Corta (sin X₂)'],
      ),
    ),
    lectura(
      'Fórmulas con esta X',
      tabla(
        [
          ['δ̂ = S₁₂/S₁₁ (X₂ sobre X₁)', num(sesgo.delta, 4)],
          ['Sesgo β₂·δ̂', num(sesgo.sesgo, 4)],
          ['r₁₂ muestral', num(v.r12, 3)],
          ['FIV = 1/(1 − r₁₂²)', num(v.fiv, 3)],
        ],
        ['', 'Valor'],
      ),
    ),
  ];
  const ej = larga(muestraM(q));
  const ec = corta(muestraM(q));
  panel.push(
    lectura(
      'Lectura',
      texto(
        irrelevante
          ? `X₂ no afecta a Y (β₂ = 0): las dos regresiones son insesgadas, pero incluir X₂ multiplica la varianza de β̂₁ por el FIV = ${fmt(v.fiv, 2)}, porque X₂ se lleva parte de la variación de X₁. Es una pérdida de eficiencia, no un sesgo.`
          : `Omitir X₂ sesga β̃₁ en β₂·δ̂ = ${fmt(sesgo.sesgo, 3)}: la regresión corta atribuye a X₁ el efecto de X₂ con el que se mueve. En Monte Carlo el sesgo es ${fmt(sesgoMC, 3)}.`,
        'pequeno texto-suave',
      ),
      texto(
        irrelevante
          ? 'Con ρ = 0 incluir una variable irrelevante casi no cuesta; con regresores muy correlacionados el costo crece sin límite.'
          : `El sesgo desaparece si β₂ = 0 o si X₁ y X₂ no están correlacionadas (ρ = 0). En la muestra principal: β̂₁ = ${fmt(ej.b[1], 3)} con X₂ y ${fmt(ec.b[1], 3)} sin X₂.`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 4.9, «Omission of Relevant Variables and Inclusion of Irrelevant Variables».',
      ),
    ),
  );
  return { fig, panel: [resultados(panel)] };
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'caso',
    opciones: [
      {
        valor: 'omitida',
        titulo: 'Omitir una variable relevante',
        resumen: 'X₂ sí afecta a Y y está correlacionada con X₁: la regresión sin X₂ es sesgada.',
      },
      {
        valor: 'irrelevante',
        titulo: 'Incluir una variable irrelevante',
        resumen: 'X₂ no afecta a Y (β₂ = 0): incluirla no sesga, pero aumenta la varianza de β̂₁.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso generador de datos: Y = β₀ + β₁X₁ + β₂X₂ + u',
      controles: [
        { id: 'b1', etiqueta: 'Efecto de X₁, β₁', tipo: 'slider', min: -2, max: 3, paso: 0.05 },
        {
          id: 'rho',
          etiqueta: 'Correlación ρ entre X₁ y X₂',
          tipo: 'slider',
          min: -0.95,
          max: 0.95,
          paso: 0.05,
        },
        {
          id: 'sigma',
          etiqueta: 'Desviación del error σ',
          tipo: 'slider',
          min: 0.5,
          max: 10,
          paso: 0.5,
        },
      ],
    },
    {
      titulo: 'Variable omitida X₂',
      visibleSi: (p) => p['caso'] !== 'irrelevante',
      controles: [
        { id: 'b2', etiqueta: 'Efecto de X₂, β₂', tipo: 'slider', min: -2, max: 3, paso: 0.05 },
      ],
    },
    {
      titulo: 'Muestra y Monte Carlo',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 10, max: 300, paso: 1 },
        {
          id: 's2',
          etiqueta: 'Dispersión de X₂ (s₂)',
          tipo: 'slider',
          min: 0.5,
          max: 5,
          paso: 0.25,
        },
        {
          id: 'R',
          etiqueta: 'Número de réplicas R',
          tipo: 'slider',
          min: 100,
          max: 1000,
          paso: 50,
        },
        { id: 'semilla', etiqueta: 'Semilla', tipo: 'slider', min: 1, max: 100, paso: 1 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
