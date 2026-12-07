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
import { fInv, fPdf, tInv } from '../modelos/distribuciones';
import { disenoSimple, mco, varcovWhite } from '../modelos/mco';
import { histograma } from '../modelos/simple';
import {
  PGDHetero,
  XH_MAX,
  XH_MIN,
  desvH,
  goldfeldQuandt,
  mcpFactible,
  montecarloH,
  muestraH,
  white,
} from '../modelos/supuestos';
import { resumen } from '../modelos/multiple';
import {
  barras,
  discontinua,
  entero,
  histogramaP,
  nube,
  num,
  rango,
  refMaddala,
  valorP,
} from './_comun';

const SIM_ID = 'e1-heterocedasticidad';
// Gasto (Y) frente a ingreso (X): la varianza del gasto crece con el ingreso, Var(u) = σ²·X^h.
const DEF = {
  enfoque: 'deteccion' as string,
  b0: 5,
  b1: 2,
  sigma: 1,
  h: 2,
  n: 60,
  semilla: 1,
  R: 300,
  alfa: 0.05,
};
type P = typeof DEF;

export const pgd = (p: P): PGDHetero => ({
  b0: p.b0,
  b1: p.b1,
  sigma: p.sigma,
  h: p.h,
  n: entero(p.n),
  semilla: entero(p.semilla),
});

export function resolver(p: P) {
  const q = pgd(p);
  const m = muestraH(q);
  const X = disenoSimple(m.x);
  const r = mco(X, m.y);
  const w = varcovWhite(X, r);
  return {
    q,
    m,
    r,
    eeWhite: [Math.sqrt(w[0][0]), Math.sqrt(w[1][1])],
    gq: goldfeldQuandt(m),
    wh: white(m, r),
    mcp: mcpFactible(m, r),
  };
}

function deteccion(p: P): Simulacion {
  const { q, m, r, gq, wh } = resolver(p);
  const xs = linspace(XH_MIN, XH_MAX, 120);
  const e2 = r.residuos.map((e) => e * e);
  const A: Panel = {
    id: '',
    titulo: 'A · Datos y recta de MCO: la dispersión crece con X',
    tituloX: 'X (ingreso)',
    tituloY: 'Y (gasto)',
    rangoX: [0, XH_MAX + 1],
    rangoY: rango(
      [
        ...m.y,
        ...xs.map((x) => q.b0 + q.b1 * x + 2 * desvH(q, x)),
        ...xs.map((x) => q.b0 + q.b1 * x - 2 * desvH(q, x)),
      ],
      0.04,
    ),
    dominio: { x: [0, 0.52], y: [0, 1] },
    movil: { x: [0, 1], y: [0.58, 1] },
  };
  const aux = xs.map((x) => wh.aux.b[0] + wh.aux.b[1] * x + wh.aux.b[2] * x * x);
  const B: Panel = {
    id: '2',
    titulo: 'B · Residuos al cuadrado e² y regresión auxiliar de White',
    tituloX: 'X',
    tituloY: 'e²',
    rangoX: [0, XH_MAX + 1],
    rangoY: [0, Math.max(...e2, ...aux) * 1.08],
    dominio: { x: [0.6, 1], y: [0.58, 1] },
    movil: { x: [0, 1], y: [0.29, 0.48] },
  };
  B.enlaceX = 'x';
  const fMax = Math.max(4, Math.min(gq.F * 1.2, 30));
  const fs = linspace(1e-3, fMax, 200);
  const C: Panel = {
    id: '3',
    titulo: `C · Goldfeld-Quandt: F(${gq.gl2}, ${gq.gl1}) bajo homocedasticidad`,
    tituloX: 'F = (SCR₂/gl₂)/(SCR₁/gl₁)',
    tituloY: 'Densidad',
    rangoX: [0, fMax],
    rangoY: [0, Math.max(...fs.map((x) => fPdf(x, gq.gl2, gq.gl1))) * 1.2],
    dominio: { x: [0.6, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.19] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);

  const banda = (s: number) => xs.map((x) => q.b0 + q.b1 * x + s * 2 * desvH(q, x));
  discontinua(fig, () => curvaP(fig, A, xs, banda(1), 'E[Y|X] ± 2·σ(X) (verdadero)', SUAVE), 'dot');
  discontinua(fig, () => curvaP(fig, A, xs, banda(-1), 'E[Y|X] − 2·σ(X)', SUAVE), 'dot');
  nube(fig, A, m.x, m.y, 'Observaciones', AZUL);
  curvaP(
    fig,
    A,
    [XH_MIN, XH_MAX],
    [XH_MIN, XH_MAX].map((x) => r.b[0] + r.b[1] * x),
    'Recta de MCO',
    DORADO,
    'final',
    'MCO',
  );
  // Los tercios que compara Goldfeld-Quandt.
  const k = Math.floor((m.x.length - gq.c) / 2);
  for (const [a, b, nombre] of [
    [m.x[0], m.x[k - 1], 'Grupo 1 de Goldfeld-Quandt (X bajos)'],
    [m.x[m.x.length - k], m.x[m.x.length - 1], 'Grupo 2 de Goldfeld-Quandt (X altos)'],
  ] as const)
    (fig.layout.shapes ??= []).push({
      type: 'rect',
      xref: 'x',
      yref: 'y domain',
      x0: a,
      x1: b,
      y0: 0,
      y1: 1,
      fillcolor: 'rgba(183, 156, 255, 0.08)',
      line: { width: 0 },
      layer: 'below',
      name: nombre,
    });

  nube(fig, B, m.x, e2, 'Residuos al cuadrado', MORADO);
  curvaP(fig, B, xs, aux, 'Auxiliar de White: e² = a + bX + cX²', DORADO, 'final', 'White');

  const fCrit = fInv(1 - p.alfa, gq.gl2, gq.gl1);
  const xr = linspace(Math.min(fCrit, fMax), fMax, 60);
  fig.data.push({
    type: 'scatter',
    x: xr,
    y: xr.map((x) => fPdf(x, gq.gl2, gq.gl1)),
    xaxis: 'x3',
    yaxis: 'y3',
    mode: 'lines',
    fill: 'tozeroy',
    fillcolor: 'rgba(255, 122, 133, 0.35)',
    line: { color: ROJO, width: 1 },
    name: `Región de rechazo (α = ${fmt(p.alfa, 2)})`,
    hoverinfo: 'skip',
  });
  curvaP(
    fig,
    C,
    fs,
    fs.map((x) => fPdf(x, gq.gl2, gq.gl1)),
    'Densidad F',
    VERDE,
    'final',
    'F',
  );
  const fv = Math.min(gq.F, fMax);
  equilibrioP(
    fig,
    C,
    fv,
    fPdf(fv, gq.gl2, gq.gl1),
    'F observado de Goldfeld-Quandt',
    'F',
    gq.p < p.alfa ? ROJO : DORADO,
    { decX: 2, decY: 3 },
  );

  const panel: Bloque[] = [
    lectura(
      'Pruebas de heterocedasticidad',
      tabla(
        [
          [
            'Goldfeld-Quandt',
            `F = ${num(gq.F, 3)}`,
            valorP(gq.p),
            gq.p < p.alfa ? 'Rechaza' : 'No rechaza',
          ],
          [
            'White (nR², χ²₂)',
            `LM = ${num(wh.LM, 3)}`,
            valorP(wh.p),
            wh.p < p.alfa ? 'Rechaza' : 'No rechaza',
          ],
        ],
        ['Prueba', 'Estadístico', 'valor p', `H₀ homocedástica (α = ${fmt(p.alfa, 2)})`],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        q.h === 0
          ? 'Con h = 0 el error es homocedástico: las pruebas rechazan solo por azar, más o menos el α % de las veces.'
          : `Con Var(u) = σ²·X^${fmt(q.h, 1)} la desviación del error en X = 20 es ${fmt(desvH(q, 20) / desvH(q, 1), 1)} veces la de X = 1: la nube se abre como un abanico.`,
        'pequeno texto-suave',
      ),
      texto(
        `Goldfeld-Quandt ordena por X, omite las ${gq.c} observaciones centrales y compara la varianza de los residuos de los extremos. White regresa e² sobre X y X² y no exige conocer la forma de la heterocedasticidad.`,
        'pequeno texto-suave',
      ),
      refMaddala('cap. 5.1–5.2, «Heteroskedasticity»: introducción y detección.'),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

function correccion(p: P): Simulacion {
  const { q, m, r, eeWhite, mcp } = resolver(p);
  const mc = montecarloH(q, entero(p.R));
  const sM = resumen(mc.map((x) => x.bMCO));
  const sP = resumen(mc.map((x) => x.bMCP));
  const tc = tInv(1 - p.alfa / 2, q.n - 2);
  const cobertura = (ee: (x: (typeof mc)[0]) => number, b: (x: (typeof mc)[0]) => number) =>
    mc.filter((x) => Math.abs(b(x) - q.b1) <= tc * ee(x)).length / mc.length;
  const cobs = [
    cobertura(
      (x) => x.eeClasico,
      (x) => x.bMCO,
    ),
    cobertura(
      (x) => x.eeWhite,
      (x) => x.bMCO,
    ),
    cobertura(
      (x) => x.eeMCP,
      (x) => x.bMCP,
    ),
  ];
  const [lo, hi] = rango([...mc.map((x) => x.bMCO), ...mc.map((x) => x.bMCP)], 0.04);
  const hM = histograma(
    mc.map((x) => x.bMCO),
    lo,
    hi,
    40,
  );
  const hP = histograma(
    mc.map((x) => x.bMCP),
    lo,
    hi,
    40,
  );

  const A: Panel = {
    id: '',
    titulo: `A · β̂₁ en ${mc.length} muestras: MCO frente a MCP factible`,
    tituloX: 'β̂₁',
    tituloY: 'Densidad',
    rangoX: [lo, hi],
    rangoY: [0, Math.max(...hM.densidad, ...hP.densidad) * 1.15],
    dominio: { x: [0, 0.52], y: [0.5, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const C: Panel = {
    id: '3',
    titulo: `C · Cobertura real de los intervalos al ${fmt((1 - p.alfa) * 100, 0)} %`,
    tituloX: '',
    tituloY: 'Cobertura',
    rangoX: [0.4, 3.6],
    rangoY: [0, 1.12],
    dominio: { x: [0, 0.52], y: [0, 0.38] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const B: Panel = {
    id: '2',
    titulo: 'B · Muestra: recta de MCO y de MCP',
    tituloX: 'X',
    tituloY: 'Y',
    rangoX: [0, XH_MAX + 1],
    rangoY: rango(m.y, 0.05),
    dominio: { x: [0.6, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);
  histogramaP(fig, A, hM.centros, hM.densidad, hM.ancho, 'β̂₁ de MCO', ROJO);
  histogramaP(fig, A, hP.centros, hP.densidad, hP.ancho, 'β̂₁ de MCP factible', VERDE);
  fig.layout.barmode = 'overlay';
  equilibrioP(fig, A, q.b1, 0, 'Verdadero β₁', 'β₁', DORADO, {
    decX: 3,
    lecturas: false,
    posicion: 'top right',
  });

  barras(fig, C, ['ee clásico', 'ee de White', 'MCP'], cobs, [ROJO, MORADO, VERDE], 'Cobertura');
  discontinua(
    fig,
    () => curvaP(fig, C, [0.4, 3.6], [1 - p.alfa, 1 - p.alfa], 'Cobertura nominal', SUAVE),
    'dash',
  );

  nube(fig, B, m.x, m.y, 'Observaciones', AZUL);
  curvaP(
    fig,
    B,
    [XH_MIN, XH_MAX],
    [XH_MIN, XH_MAX].map((x) => r.b[0] + r.b[1] * x),
    'Recta de MCO',
    ROJO,
    'final',
    'MCO',
  );
  curvaP(
    fig,
    B,
    [XH_MIN, XH_MAX],
    [XH_MIN, XH_MAX].map((x) => mcp.r.b[0] + mcp.r.b[1] * x),
    'Recta de MCP factible',
    VERDE,
    'final',
    'MCP',
  );

  const eeReal = sM.de;
  const meanCl = mc.reduce((s, x) => s + x.eeClasico, 0) / mc.length;
  const meanW = mc.reduce((s, x) => s + x.eeWhite, 0) / mc.length;
  const panel: Bloque[] = [
    lectura(
      'Esta muestra',
      tabla(
        [
          ['MCO, ee clásico', num(r.b[1], 4), num(r.ee[1], 4)],
          ['MCO, ee de White', num(r.b[1], 4), num(eeWhite[1], 4)],
          [`MCP factible (ĥ = ${fmt(mcp.h, 2)})`, num(mcp.r.b[1], 4), num(mcp.r.ee[1], 4)],
        ],
        ['', 'β̂₁', 'ee'],
      ),
    ),
    lectura(
      'Monte Carlo',
      tabla(
        [
          ['Desv. real de β̂₁ (MCO / MCP)', `${num(eeReal, 4)} / ${num(sP.de, 4)}`],
          ['Promedio del ee clásico / de White', `${num(meanCl, 4)} / ${num(meanW, 4)}`],
          ['Cobertura: clásico / White / MCP', cobs.map((c) => `${fmt(c * 100, 1)} %`).join(' / ')],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `MCO sigue insesgado (media ${fmt(sM.media, 3)}), pero su ee clásico ${meanCl < eeReal ? 'subestima' : 'sobrestima'} la dispersión real (${fmt(meanCl, 3)} frente a ${fmt(eeReal, 3)}), así que sus intervalos cubren el ${fmt(cobs[0] * 100, 1)} % en vez del ${fmt((1 - p.alfa) * 100, 0)} %. El ee de White corrige la inferencia sin cambiar β̂₁.`,
        'pequeno texto-suave',
      ),
      texto(
        `MCP pondera cada observación por 1/X^ĥ: da menos peso a las ruidosas y es más eficiente (desviación ${fmt(sP.de, 3)} frente a ${fmt(eeReal, 3)}).`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 5.3–5.4, consecuencias de la heterocedasticidad y soluciones (MCP y errores de White).',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export function calcular(p: P): Simulacion {
  try {
    if (!(p.alfa > 0 && p.alfa < 0.5)) throw new ErrorParametro('α debe estar entre 0 y 0.5.');
    if (!(p.R >= 50 && p.R <= 2000))
      throw new ErrorParametro('El número de réplicas debe estar entre 50 y 2 000.');
    return p.enfoque === 'correccion' ? correccion(p) : deteccion(p);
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
        valor: 'deteccion',
        titulo: 'Detección: Goldfeld-Quandt y White',
        resumen:
          'La nube se abre con X: residuos al cuadrado, regresión auxiliar de White y F de Goldfeld-Quandt.',
      },
      {
        valor: 'correccion',
        titulo: 'Consecuencias y corrección',
        resumen:
          'MCO sigue insesgado pero su ee clásico miente: errores robustos de White y MCP factible en Monte Carlo.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso generador de datos: Y = β₀ + β₁X + u, Var(u) = σ²·Xʰ',
      controles: [
        {
          id: 'b1',
          etiqueta: 'Pendiente verdadera β₁',
          tipo: 'slider',
          min: -2,
          max: 5,
          paso: 0.1,
        },
        {
          id: 'sigma',
          etiqueta: 'Escala del error σ',
          tipo: 'slider',
          min: 0.1,
          max: 5,
          paso: 0.1,
        },
        {
          id: 'h',
          etiqueta: 'Exponente de la heterocedasticidad h',
          tipo: 'slider',
          min: 0,
          max: 3,
          paso: 0.1,
        },
      ],
    },
    {
      titulo: 'Muestra',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 20, max: 300, paso: 1 },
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
    {
      titulo: 'Monte Carlo',
      visibleSi: (p) => p['enfoque'] === 'correccion',
      controles: [
        { id: 'R', etiqueta: 'Número de réplicas R', tipo: 'slider', min: 100, max: 600, paso: 50 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
