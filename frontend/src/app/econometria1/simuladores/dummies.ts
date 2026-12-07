import { Bloque, Figura, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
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
import { fInv, fPdf, tInv } from '../modelos/distribuciones';
import { ResultadoMCO } from '../modelos/mco';
import { PGDDummy, XD_MAX, XD_MIN, ajustesD, chow, muestraD } from '../modelos/cualitativas';
import { discontinua, entero, nube, num, rango, refMaddala, valorP } from './_comun';

const SIM_ID = 'e1-dummies';
// Salario (Y) frente a experiencia (X) en dos grupos: A (D = 0) y B (D = 1).
const DEF = {
  enfoque: 'intercepto' as string,
  b0: 10,
  d0: 5,
  b1: 1.5,
  d1: 0.5,
  sigma: 4,
  n: 60,
  prop: 0.5,
  semilla: 1,
  alfa: 0.05,
};
type P = typeof DEF;

/** En el planteamiento de intercepto el proceso verdadero tiene pendientes iguales (δ₁ = 0). */
export const pgd = (p: P): PGDDummy => ({
  b0: p.b0,
  d0: p.d0,
  b1: p.b1,
  d1: p.enfoque === 'pendiente' ? p.d1 : 0,
  sigma: p.sigma,
  n: entero(p.n),
  prop: p.prop,
  semilla: entero(p.semilla),
});

export function resolver(p: P) {
  const q = pgd(p);
  const m = muestraD(q);
  return { q, m, ...ajustesD(m), ch: chow(m) };
}

/** Estimaciones con su intervalo de confianza (barras de error) y el valor verdadero (rombo). */
function intervalos(
  fig: Figura,
  P: Panel,
  rotulos: string[],
  r: ResultadoMCO,
  idx: number[],
  verdad: number[],
  alfa: number,
): void {
  const t = tInv(1 - alfa / 2, r.gl);
  const xs = rotulos.map((_, i) => i + 1);
  fig.data.push({
    type: 'scatter',
    x: xs,
    y: idx.map((j) => r.b[j]),
    xaxis: `x${P.id}`,
    yaxis: `y${P.id}`,
    mode: 'markers',
    name: `Estimación con IC al ${fmt((1 - alfa) * 100, 0)} %`,
    marker: { size: 10, color: AZUL },
    error_y: {
      type: 'data',
      array: idx.map((j) => t * r.ee[j]),
      color: AZUL,
      thickness: 2,
      width: 8,
    },
    hovertemplate: '%{y:.3f}<extra></extra>',
  });
  fig.data.push({
    type: 'scatter',
    x: xs,
    y: verdad,
    xaxis: `x${P.id}`,
    yaxis: `y${P.id}`,
    mode: 'markers',
    name: 'Valor verdadero',
    marker: { size: 11, color: DORADO, symbol: 'diamond' },
    hovertemplate: 'Verdadero: %{y:.3f}<extra></extra>',
  });
  const ax = fig.layout[`xaxis${P.id}`];
  ax.tickmode = 'array';
  ax.tickvals = xs;
  ax.ticktext = rotulos;
}

function rangoIC(r: ResultadoMCO, idx: number[], verdad: number[], alfa: number): [number, number] {
  const t = tInv(1 - alfa / 2, r.gl);
  return rango(
    [0, ...verdad, ...idx.flatMap((j) => [r.b[j] - t * r.ee[j], r.b[j] + t * r.ee[j]])],
    0.1,
  );
}

function dispersion(fig: Figura, A: Panel, m: { x: number[]; d: number[]; y: number[] }): void {
  const g = (v: number) => m.d.map((d, i) => (d === v ? i : -1)).filter((i) => i >= 0);
  nube(
    fig,
    A,
    g(0).map((i) => m.x[i]),
    g(0).map((i) => m.y[i]),
    'Grupo A (D = 0)',
    AZUL,
  );
  nube(
    fig,
    A,
    g(1).map((i) => m.x[i]),
    g(1).map((i) => m.y[i]),
    'Grupo B (D = 1)',
    VERDE,
  );
}

function intercepto(p: P): Simulacion {
  const { q, m, agrupado, intercepto: r, ch } = resolver(p);
  const A: Panel = {
    id: '',
    titulo: 'A · Dos grupos con la misma pendiente y distinto intercepto',
    tituloX: 'X (experiencia)',
    tituloY: 'Y (salario)',
    rangoX: [XD_MIN, XD_MAX],
    rangoY: rango(m.y, 0.06),
    dominio: { x: [0, 0.6], y: [0, 1] },
    movil: { x: [0, 1], y: [0.62, 1] },
  };
  const idx = [0, 1, 2];
  const verdad = [q.b0, q.d0, q.b1];
  const B: Panel = {
    id: '2',
    titulo: 'B · Estimaciones del modelo con D',
    tituloX: '',
    tituloY: 'Coeficiente',
    rangoX: [0.4, 3.6],
    rangoY: rangoIC(r, idx, verdad, p.alfa),
    dominio: { x: [0.68, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.31, 0.54] },
  };
  const C: Panel = {
    id: '3',
    titulo: 'C · SCR con y sin la dicótoma',
    tituloX: '',
    tituloY: 'SCR',
    rangoX: [0.4, 2.6],
    rangoY: [0, Math.max(agrupado.scr, r.scr) * 1.25],
    dominio: { x: [0.68, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.23] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1200);
  dispersion(fig, A, m);
  const xs = [XD_MIN, XD_MAX];
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => r.b[0] + r.b[2] * x),
    'Recta del grupo A: β̂₀ + β̂₁X',
    AZUL,
    'final',
    'A',
  );
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => r.b[0] + r.b[1] + r.b[2] * x),
    'Recta del grupo B: (β̂₀ + δ̂₀) + β̂₁X',
    VERDE,
    'final',
    'B',
  );
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        A,
        xs,
        xs.map((x) => agrupado.b[0] + agrupado.b[1] * x),
        'Regresión agrupada (sin D)',
        SUAVE,
      ),
    'dash',
  );

  intervalos(fig, B, ['β₀', 'δ₀', 'β₁'], r, idx, verdad, p.alfa);
  fig.data.push({
    type: 'bar',
    x: [1, 2],
    y: [agrupado.scr, r.scr],
    xaxis: 'x3',
    yaxis: 'y3',
    name: 'Suma de cuadrados de los residuos',
    marker: { color: [SUAVE, VERDE] },
    text: [fmt(agrupado.scr, 1), fmt(r.scr, 1)],
    textposition: 'outside',
    hovertemplate: '%{y:.2f}<extra></extra>',
  });
  Object.assign(fig.layout.xaxis3, {
    tickmode: 'array',
    tickvals: [1, 2],
    ticktext: ['Sin D', 'Con D'],
  });

  const panel: Bloque[] = [
    lectura(
      'Modelo con dicótoma de intercepto',
      tabla(
        [
          ['β₀ (intercepto de A)', num(r.b[0], 3), num(r.ee[0], 3), valorP(r.p[0])],
          ['δ₀ (B − A)', num(r.b[1], 3), num(r.ee[1], 3), valorP(r.p[1])],
          ['β₁ (pendiente común)', num(r.b[2], 3), num(r.ee[2], 3), valorP(r.p[2])],
        ],
        ['', 'Estimación', 'ee', 'valor p'],
      ),
      texto(
        `R² = ${fmt(r.r2, 3)} frente a ${fmt(agrupado.r2, 3)} sin la dicótoma.`,
        'pequeno texto-suave',
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `La dicótoma D desplaza la recta en paralelo: δ̂₀ = ${fmt(r.b[1], 2)} es la diferencia de Y entre B y A a igual X (verdadera: ${fmt(q.d0, 2)}). Sin D, la recta agrupada mezcla los grupos y deja esa diferencia en los residuos.`,
        'pequeno texto-suave',
      ),
      texto(
        `Con dos grupos basta una dicótoma: poner una para cada grupo junto con el intercepto es la trampa de las variables dicótomas (multicolinealidad perfecta). La prueba de Chow de este caso da F = ${fmt(ch.F, 2)} (valor p ${valorP(ch.p)}).`,
        'pequeno texto-suave',
      ),
      refMaddala('cap. 8.1–8.2, «Dummy Variables for Changes in the Intercept Term».'),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

function pendiente(p: P): Simulacion {
  const { q, m, agrupado, completo: r, ch } = resolver(p);
  const A: Panel = {
    id: '',
    titulo: 'A · Dos grupos con intercepto y pendiente propios',
    tituloX: 'X (experiencia)',
    tituloY: 'Y (salario)',
    rangoX: [XD_MIN, XD_MAX],
    rangoY: rango(m.y, 0.06),
    dominio: { x: [0, 0.6], y: [0, 1] },
    movil: { x: [0, 1], y: [0.62, 1] },
  };
  const fMax = Math.max(6, Math.min(ch.F * 1.2, 60));
  const fs = linspace(1e-3, fMax, 200);
  const B: Panel = {
    id: '2',
    titulo: `B · Prueba de Chow: F(2, ${ch.gl2}) bajo estabilidad`,
    tituloX: 'F',
    tituloY: 'Densidad',
    rangoX: [0, fMax],
    rangoY: [0, Math.max(...fs.map((x) => fPdf(x, 2, ch.gl2))) * 1.2],
    dominio: { x: [0.68, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.31, 0.54] },
  };
  const idx = [0, 1, 2, 3];
  const verdad = [q.b0, q.d0, q.b1, q.d1];
  const C: Panel = {
    id: '3',
    titulo: 'C · Estimaciones del modelo con D y D·X',
    tituloX: '',
    tituloY: 'Coeficiente',
    rangoX: [0.4, 4.6],
    rangoY: rangoIC(r, idx, verdad, p.alfa),
    dominio: { x: [0.68, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.23] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1200);
  dispersion(fig, A, m);
  const xs = [XD_MIN, XD_MAX];
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => r.b[0] + r.b[2] * x),
    'Recta del grupo A: β̂₀ + β̂₁X',
    AZUL,
    'final',
    'A',
  );
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => r.b[0] + r.b[1] + (r.b[2] + r.b[3]) * x),
    'Recta del grupo B: (β̂₀ + δ̂₀) + (β̂₁ + δ̂₁)X',
    VERDE,
    'final',
    'B',
  );
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        A,
        xs,
        xs.map((x) => agrupado.b[0] + agrupado.b[1] * x),
        'Regresión agrupada (sin D)',
        SUAVE,
      ),
    'dash',
  );

  const fCrit = fInv(1 - p.alfa, 2, ch.gl2);
  const xr = linspace(Math.min(fCrit, fMax), fMax, 60);
  fig.data.push({
    type: 'scatter',
    x: xr,
    y: xr.map((x) => fPdf(x, 2, ch.gl2)),
    xaxis: 'x2',
    yaxis: 'y2',
    mode: 'lines',
    fill: 'tozeroy',
    fillcolor: 'rgba(255, 122, 133, 0.35)',
    line: { color: ROJO, width: 1 },
    name: `Región de rechazo (α = ${fmt(p.alfa, 2)})`,
    hoverinfo: 'skip',
  });
  curvaP(
    fig,
    B,
    fs,
    fs.map((x) => fPdf(x, 2, ch.gl2)),
    'Densidad F',
    VERDE,
    'final',
    'F',
  );
  const fv = Math.min(ch.F, fMax);
  equilibrioP(
    fig,
    B,
    fv,
    fPdf(fv, 2, ch.gl2),
    'F de Chow observado',
    'F',
    ch.p < p.alfa ? ROJO : DORADO,
    { decX: 2, decY: 3 },
  );

  intervalos(fig, C, ['β₀', 'δ₀', 'β₁', 'δ₁'], r, idx, verdad, p.alfa);

  const panel: Bloque[] = [
    lectura(
      'Modelo con dicótomas de intercepto y pendiente',
      tabla(
        [
          ['β₀', num(r.b[0], 3), num(r.ee[0], 3), valorP(r.p[0])],
          ['δ₀ (cambio de intercepto)', num(r.b[1], 3), num(r.ee[1], 3), valorP(r.p[1])],
          ['β₁', num(r.b[2], 3), num(r.ee[2], 3), valorP(r.p[2])],
          ['δ₁ (cambio de pendiente)', num(r.b[3], 3), num(r.ee[3], 3), valorP(r.p[3])],
        ],
        ['', 'Estimación', 'ee', 'valor p'],
      ),
    ),
    lectura(
      'Prueba de Chow',
      tabla(
        [
          ['SCR agrupada', num(ch.scrP, 2)],
          ['SCR grupo A + SCR grupo B', `${num(ch.scrA, 2)} + ${num(ch.scrB, 2)}`],
          [`F(2, ${ch.gl2})`, num(ch.F, 3)],
          ['valor p', valorP(ch.p)],
          [
            `Decisión (α = ${fmt(p.alfa, 2)})`,
            ch.p < p.alfa ? 'Rechaza la estabilidad' : 'No rechaza la estabilidad',
          ],
        ],
        ['', ''],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        'Con D·X cada grupo tiene su propia pendiente: δ₁ mide cuánto más sube Y por unidad de X en B que en A. Estimar el modelo con D y D·X da las mismas rectas que dos regresiones separadas.',
        'pequeno texto-suave',
      ),
      texto(
        'La prueba de Chow compara la SCR agrupada con la suma de las SCR por grupo; es la F de H₀: δ₀ = δ₁ = 0 en el modelo con dicótomas.',
        'pequeno texto-suave',
      ),
      refMaddala('cap. 8.3 (cambios de pendiente), 8.5 y 4.11 (pruebas de estabilidad de Chow).'),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export function calcular(p: P): Simulacion {
  try {
    if (!(p.alfa > 0 && p.alfa < 0.5)) throw new ErrorParametro('α debe estar entre 0 y 0.5.');
    return p.enfoque === 'pendiente' ? pendiente(p) : intercepto(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'enfoque',
    opciones: [
      {
        valor: 'intercepto',
        titulo: 'Cambio de intercepto',
        resumen:
          'Dos grupos con la misma pendiente: la dicótoma D desplaza la recta en paralelo y δ₀ mide la brecha.',
      },
      {
        valor: 'pendiente',
        titulo: 'Cambio de pendiente y prueba de Chow',
        resumen:
          'Con D·X cada grupo tiene su pendiente; la prueba de Chow contrasta si una sola recta basta.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso: Y = β₀ + δ₀D + β₁X + δ₁D·X + u',
      controles: [
        {
          id: 'd0',
          etiqueta: 'Cambio de intercepto δ₀',
          tipo: 'slider',
          min: -10,
          max: 10,
          paso: 0.5,
        },
        {
          id: 'b1',
          etiqueta: 'Pendiente del grupo A β₁',
          tipo: 'slider',
          min: 0,
          max: 3,
          paso: 0.1,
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
      titulo: 'Cambio de pendiente',
      visibleSi: (p) => p['enfoque'] === 'pendiente',
      controles: [
        {
          id: 'd1',
          etiqueta: 'Cambio de pendiente δ₁',
          tipo: 'slider',
          min: -1.5,
          max: 1.5,
          paso: 0.1,
        },
      ],
    },
    {
      titulo: 'Muestra',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 20, max: 400, paso: 1 },
        {
          id: 'prop',
          etiqueta: 'Proporción del grupo B',
          tipo: 'slider',
          min: 0.1,
          max: 0.9,
          paso: 0.05,
        },
        { id: 'semilla', etiqueta: 'Semilla', tipo: 'slider', min: 1, max: 100, paso: 1 },
        {
          id: 'alfa',
          etiqueta: 'Significancia α',
          tipo: 'slider',
          min: 0.01,
          max: 0.2,
          paso: 0.01,
        },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
