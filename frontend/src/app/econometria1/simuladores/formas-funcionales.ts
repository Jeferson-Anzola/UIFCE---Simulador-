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
import {
  FORMAS,
  Forma,
  PGDForma,
  X_MAX,
  X_MIN,
  ajustar,
  elasticidad,
  logDependiente,
  marginal,
  muestraForma,
  nivel,
  transX,
} from '../modelos/formas';
import { discontinua, entero, nube, num, rango, refMaddala, valorP } from './_comun';

const SIM_ID = 'e1-formas';

/** Parámetros verdaderos de ejemplo de cada forma (se cargan al elegirla). */
export const PRESETS: Record<Forma, { a: number; b: number; sigma: number }> = {
  loglog: { a: 1, b: 0.6, sigma: 0.15 },
  loglin: { a: 1, b: 0.08, sigma: 0.1 },
  linlog: { a: 2, b: 3, sigma: 0.6 },
  reciproca: { a: 2, b: 8, sigma: 0.4 },
};

const DEF = { forma: 'loglog' as string, ...PRESETS.loglog, n: 60, semilla: 1, x0: 10 };
type P = typeof DEF;

export const forma = (p: P): Forma =>
  FORMAS.includes(p.forma as Forma) ? (p.forma as Forma) : 'loglog';
export const pgd = (p: P): PGDForma => ({
  forma: forma(p),
  a: p.a,
  b: p.b,
  sigma: p.sigma,
  n: entero(p.n),
  semilla: entero(p.semilla),
});

const TEXTO: Record<Forma, { ecuacion: string; gy: string; hx: string; coef: string }> = {
  loglog: {
    ecuacion: 'ln Y = a + b·ln X + u',
    gy: 'ln Y',
    hx: 'ln X',
    coef: 'b es la elasticidad (constante)',
  },
  loglin: {
    ecuacion: 'ln Y = a + b·X + u',
    gy: 'ln Y',
    hx: 'X',
    coef: 'b es la semielasticidad: Y crece 100·b % por unidad de X',
  },
  linlog: {
    ecuacion: 'Y = a + b·ln X + u',
    gy: 'Y',
    hx: 'ln X',
    coef: 'b/100 es el cambio de Y cuando X sube 1 %',
  },
  reciproca: {
    ecuacion: 'Y = a + b/X + u',
    gy: 'Y',
    hx: '1/X',
    coef: 'a es la asíntota de Y cuando X crece',
  },
};

export function resolver(p: P) {
  const q = pgd(p);
  const m = muestraForma(q);
  return { q, m, aj: ajustar(q.forma, m) };
}

export function calcular(p: P): Simulacion {
  let res: ReturnType<typeof resolver>;
  try {
    if (!(p.x0 >= X_MIN && p.x0 <= X_MAX))
      throw new ErrorParametro(`x₀ debe estar entre ${X_MIN} y ${X_MAX}.`);
    res = resolver(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const { q, m, aj } = res;
  const f = q.forma;
  const { r, lineal } = aj;
  const [a, b] = r.b;
  const tx = TEXTO[f];
  const xs = linspace(X_MIN, X_MAX, 160);
  const curva = xs.map((x) => nivel(f, a, b, x));
  const verdadera = xs.map((x) => nivel(f, p.a, p.b, x));
  const rectaLin = xs.map((x) => lineal.b[0] + lineal.b[1] * x);
  const tX = m.x.map((x) => transX(f, x));
  const tY = m.y.map((y) => (logDependiente(f) ? Math.log(y) : y));
  const thx = rango(tX, 0.05);

  const A: Panel = {
    id: '',
    titulo: `A · Escala original: ${tx.ecuacion}`,
    tituloX: 'X',
    tituloY: 'Y',
    rangoX: [0, X_MAX + 1],
    rangoY: rango([...m.y, ...curva], 0.06),
    dominio: { x: [0, 0.52], y: [0, 1] },
    movil: { x: [0, 1], y: [0.58, 1] },
  };
  const B: Panel = {
    id: '2',
    titulo: `B · Escala transformada: ${tx.gy} frente a ${tx.hx} (recta)`,
    tituloX: tx.hx,
    tituloY: tx.gy,
    rangoX: thx,
    rangoY: rango([...tY, a + b * thx[0], a + b * thx[1]], 0.06),
    dominio: { x: [0.6, 1], y: [0.58, 1] },
    movil: { x: [0, 1], y: [0.29, 0.48] },
  };
  const elas = xs.map((x) => elasticidad(f, a, b, x));
  const elasLin = xs.map((x) => (lineal.b[1] * x) / (lineal.b[0] + lineal.b[1] * x));
  const finitos = (v: number[]) =>
    v.map((e) => (Number.isFinite(e) && Math.abs(e) < 50 ? e : null));
  const C: Panel = {
    id: '3',
    titulo: 'C · Elasticidad de Y respecto a X según X',
    tituloX: 'X',
    tituloY: 'ε = (dY/dX)·(X/Y)',
    rangoX: [0, X_MAX + 1],
    rangoY: rango(
      [...finitos(elas), ...finitos(elasLin), 0].filter((v): v is number => v !== null),
      0.1,
    ),
    dominio: { x: [0.6, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.19] },
  };
  C.enlaceX = 'x';
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);

  discontinua(fig, () => curvaP(fig, A, xs, verdadera, 'Curva verdadera', SUAVE), 'dash');
  discontinua(fig, () =>
    curvaP(fig, A, xs, rectaLin, 'Recta lineal ingenua Y = c + d·X', ROJO, 'final', 'lineal'),
  );
  nube(fig, A, m.x, m.y, 'Observaciones', AZUL);
  curvaP(fig, A, xs, curva, `Curva estimada (${f})`, DORADO, 'final', 'estimada');
  const y0 = nivel(f, a, b, p.x0);
  equilibrioP(fig, A, p.x0, y0, 'Punto evaluado x₀', 'x₀', MORADO, { decY: 2 });

  nube(fig, B, tX, tY, 'Datos transformados', AZUL);
  curvaP(
    fig,
    B,
    thx,
    thx.map((h) => a + b * h),
    'Recta de MCO en la escala transformada',
    DORADO,
    'final',
    'MCO',
  );

  curvaP(fig, C, xs, finitos(elas), 'Elasticidad de la forma estimada', DORADO, 'final', f);
  discontinua(fig, () =>
    curvaP(fig, C, xs, finitos(elasLin), 'Elasticidad de la recta lineal', ROJO, 'final', 'lineal'),
  );
  const e0 = elasticidad(f, a, b, p.x0);
  if (Number.isFinite(e0) && e0 >= C.rangoY[0] && e0 <= C.rangoY[1])
    equilibrioP(fig, C, p.x0, e0, 'Elasticidad en x₀', 'ε(x₀)', MORADO, { decY: 3 });

  const panel: Bloque[] = [
    lectura(
      `MCO de ${tx.gy} sobre ${tx.hx}`,
      tabla(
        [
          ['a', num(p.a, 3), num(a, 4), num(r.ee[0], 4), valorP(r.p[0])],
          ['b', num(p.b, 3), num(b, 4), num(r.ee[1], 4), valorP(r.p[1])],
        ],
        ['', 'Verdadero', 'Estimado', 'ee', 'valor p'],
      ),
    ),
    lectura(
      `En x₀ = ${fmt(p.x0, 1)}`,
      tabla(
        [
          ['Ŷ(x₀)', num(y0, 3)],
          ['Efecto marginal dY/dX', num(marginal(f, a, b, p.x0), 4)],
          ['Elasticidad', num(e0, 4)],
          ['R² en la escala estimada', num(r.r2, 4)],
          ['R² de Y en niveles (forma / lineal)', `${num(aj.r2Niveles, 4)} / ${num(lineal.r2, 4)}`],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `${tx.ecuacion}: ${tx.coef}. El modelo es no lineal en X pero lineal en a y b, así que MCO sobre las variables transformadas lo estima (panel B).`,
        'pequeno texto-suave',
      ),
      texto(
        logDependiente(f)
          ? `El R² de ln Y (${fmt(r.r2, 3)}) no se compara con el R² de la recta lineal en Y: las variables dependientes son distintas. Por eso se reporta también el R² en niveles (${fmt(aj.r2Niveles, 3)} frente a ${fmt(lineal.r2, 3)}).`
          : `Las dos regresiones explican la misma Y, así que sus R² sí se comparan: ${fmt(r.r2, 3)} frente a ${fmt(lineal.r2, 3)} de la recta lineal.`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 3.9, «Alternative Functional Forms for Regression Equations», y 5.6 (lineal frente a log-lineal).',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'forma',
    opciones: [
      {
        valor: 'loglog',
        titulo: 'Log-log: elasticidad constante',
        resumen:
          'ln Y = a + b·ln X: demanda o producción Cobb-Douglas; b es la elasticidad en cualquier punto.',
      },
      {
        valor: 'loglin',
        titulo: 'Log-lin: tasa de crecimiento',
        resumen: 'ln Y = a + b·X: con X = tiempo, b es la tasa de crecimiento instantánea de Y.',
      },
      {
        valor: 'linlog',
        titulo: 'Lin-log: curva de Engel',
        resumen: 'Y = a + b·ln X: el gasto en un bien sube con el ingreso, pero cada vez menos.',
      },
      {
        valor: 'reciproca',
        titulo: 'Recíproca: curva de Phillips',
        resumen: 'Y = a + b/X: Y se acerca a la asíntota a cuando X crece.',
      },
    ],
  },
  alCambiar: (ant: Params, nuevo: Params) =>
    nuevo['forma'] !== ant['forma'] && FORMAS.includes(nuevo['forma'] as Forma)
      ? { ...PRESETS[nuevo['forma'] as Forma] }
      : null,
  grupos: [
    {
      titulo: 'Parámetros verdaderos',
      controles: [
        { id: 'a', etiqueta: 'Intercepto a', tipo: 'slider', min: -5, max: 10, paso: 0.1 },
        { id: 'b', etiqueta: 'Coeficiente b', tipo: 'slider', min: -2, max: 10, paso: 0.01 },
        {
          id: 'sigma',
          etiqueta: 'Desviación del error σ',
          tipo: 'slider',
          min: 0.01,
          max: 3,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Muestra (X entre 1 y 20)',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 10, max: 300, paso: 1 },
        {
          id: 'semilla',
          etiqueta: 'Semilla (otra muestra)',
          tipo: 'slider',
          min: 1,
          max: 100,
          paso: 1,
        },
        {
          id: 'x0',
          etiqueta: 'Punto x₀ donde se evalúa',
          tipo: 'slider',
          min: 1,
          max: 20,
          paso: 0.5,
        },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
