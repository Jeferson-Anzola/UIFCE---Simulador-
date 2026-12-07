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
import { media } from '../modelos/algebra';
import { chi2Inv } from '../modelos/distribuciones';
import {
  Enlace,
  PGDBinaria,
  XB_MAX,
  XB_MIN,
  aciertos,
  cdfEnlace,
  efectoMarginal,
  efectoMarginalPromedio,
  maximaVerosimilitud,
  mpl,
  muestraB,
  perfilVerosimilitud,
} from '../modelos/cualitativas';
import { discontinua, entero, num, rango, refMaddala, valorP } from './_comun';

const SIM_ID = 'e1-probabilidad';
// Probabilidad de comprar vivienda (Y = 1) según el ingreso (X, en millones).
const DEF = {
  enfoque: 'comparar' as string,
  enlace: 'logit' as string,
  b0: -4,
  b1: 0.8,
  n: 200,
  semilla: 1,
  x0: 5,
};
type P = typeof DEF;

export const enlace = (p: P): Enlace => (p.enlace === 'probit' ? 'probit' : 'logit');
export const pgd = (p: P): PGDBinaria => ({
  b0: p.b0,
  b1: p.b1,
  n: entero(p.n),
  semilla: entero(p.semilla),
  enlace: enlace(p),
});

export function resolver(p: P) {
  const q = pgd(p);
  const m = muestraB(q);
  const lin = mpl(m);
  const lo = maximaVerosimilitud('logit', m);
  const pr = maximaVerosimilitud('probit', m);
  return { q, m, lin, lo, pr };
}

const NOMBRE: Record<Enlace, string> = { logit: 'Logit', probit: 'Probit' };

/** Observaciones 0/1 con un pequeño desplazamiento vertical determinista para que no se tapen. */
function observaciones(fig: any, A: Panel, m: { x: number[]; y: number[] }): void {
  fig.data.push({
    type: 'scatter',
    x: m.x,
    y: m.y.map((v, i) => v + (v ? -1 : 1) * 0.03 * (((i * 37) % 11) / 10)),
    xaxis: 'x',
    yaxis: 'y',
    mode: 'markers',
    name: 'Observaciones (Y = 0 o 1)',
    marker: { size: 6, color: AZUL, opacity: 0.45, line: { width: 0 } },
    hovertemplate: 'X = %{x:.2f}<extra></extra>',
  });
}

function comparar(p: P): Simulacion {
  const { q, m, lin, lo, pr } = resolver(p);
  const est = q.enlace === 'logit' ? lo : pr;
  const xs = linspace(XB_MIN, XB_MAX, 150);
  const A: Panel = {
    id: '',
    titulo: 'A · P(Y = 1 | X): MPL, logit y probit',
    tituloX: 'X (ingreso)',
    tituloY: 'P(Y = 1)',
    rangoX: [XB_MIN, XB_MAX],
    rangoY: [-0.25, 1.25],
    dominio: { x: [0, 0.6], y: [0, 1] },
    movil: { x: [0, 1], y: [0.62, 1] },
  };
  const conv = [lin.r.b[1], lo.b[1] / 4, pr.b[1] / 2.5];
  const B: Panel = {
    id: '2',
    titulo: 'B · Pendientes en escala comparable (Amemiya)',
    tituloX: '',
    tituloY: 'Pendiente reescalada',
    rangoX: [0.4, 3.6],
    rangoY: [Math.min(0, ...conv) * 1.3, Math.max(0, ...conv) * 1.3 || 1],
    dominio: { x: [0.68, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.31, 0.54] },
  };
  // Perfil de ln L en β₁ para el enlace verdadero.
  const ancho = Math.max(4 * est.ee[1], 1e-3);
  const b1s = linspace(est.b[1] - ancho, est.b[1] + ancho, 41);
  const perfil = perfilVerosimilitud(q.enlace, m, b1s, est.b[0] - (b1s[0] - est.b[1]) * media(m.x));
  const corte = est.logL - chi2Inv(0.95, 1) / 2;
  const C: Panel = {
    id: '3',
    titulo: `C · Perfil de ln L en β₁ (${NOMBRE[q.enlace]})`,
    tituloX: 'β₁',
    tituloY: 'ln L',
    rangoX: [b1s[0], b1s[b1s.length - 1]],
    rangoY: rango([...perfil, est.logL], 0.08),
    dominio: { x: [0.68, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.23] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1200);
  observaciones(fig, A, m);
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        A,
        xs,
        xs.map((x) => cdfEnlace(q.enlace, q.b0 + q.b1 * x)),
        `P verdadera (${NOMBRE[q.enlace]})`,
        SUAVE,
      ),
    'dot',
  );
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => lin.r.b[0] + lin.r.b[1] * x),
    'MPL (MCO)',
    ROJO,
    'final',
    'MPL',
  );
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => cdfEnlace('logit', lo.b[0] + lo.b[1] * x)),
    'Logit (MV)',
    VERDE,
    'final',
    'logit',
  );
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => cdfEnlace('probit', pr.b[0] + pr.b[1] * x)),
    'Probit (MV)',
    MORADO,
  );
  (fig.layout.shapes ??= []).push(
    ...[0, 1].map((y) => ({
      type: 'line',
      xref: 'x',
      yref: 'y',
      x0: XB_MIN,
      x1: XB_MAX,
      y0: y,
      y1: y,
      line: { color: SUAVE, width: 1, dash: 'dot' },
    })),
  );

  fig.data.push({
    type: 'bar',
    x: [1, 2, 3],
    y: conv,
    xaxis: 'x2',
    yaxis: 'y2',
    name: 'Pendiente reescalada',
    marker: { color: [ROJO, VERDE, MORADO] },
    text: conv.map((v) => fmt(v, 3)),
    textposition: 'outside',
    hovertemplate: '%{y:.4f}<extra></extra>',
  });
  Object.assign(fig.layout.xaxis2, {
    tickmode: 'array',
    tickvals: [1, 2, 3],
    ticktext: ['MPL', 'Logit ÷ 4', 'Probit ÷ 2.5'],
  });

  curvaP(fig, C, b1s, perfil, 'ln L concentrada en β₁', DORADO, 'final', 'ln L');
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        C,
        [b1s[0], b1s[b1s.length - 1]],
        [corte, corte],
        'Máximo − χ²₁(0.95)/2: IC de razón de verosimilitudes',
        ROJO,
      ),
    'dash',
  );
  equilibrioP(fig, C, est.b[1], est.logL, 'Estimador de MV', 'β̂₁', VERDE, {
    decX: 3,
    decY: 2,
    lecturas: false,
    posicion: 'top center',
  });

  const fila = (nombre: string, b: number[], ee: number[], pv: number[]) => [
    nombre,
    num(b[0], 3),
    num(b[1], 4),
    num(ee[1], 4),
    valorP(pv[1]),
  ];
  const panel: Bloque[] = [
    lectura(
      'Estimaciones',
      tabla(
        [
          fila('MPL (MCO)', lin.r.b, lin.r.ee, lin.r.p),
          fila('Logit (MV)', lo.b, lo.ee, lo.p),
          fila('Probit (MV)', pr.b, pr.ee, pr.p),
        ],
        ['', 'β̂₀', 'β̂₁', 'ee(β̂₁)', 'valor p'],
      ),
      tabla(
        [
          ['ln L', '—', num(lo.logL, 2), num(pr.logL, 2)],
          [
            'R² (MCO) / pseudo R² de McFadden',
            num(lin.r.r2, 3),
            num(lo.r2McFadden, 3),
            num(pr.r2McFadden, 3),
          ],
          [
            'Aciertos con umbral 0.5',
            `${fmt(aciertos(lin.r.ajustados, m.y) * 100, 1)} %`,
            `${fmt(
              aciertos(
                m.x.map((x) => cdfEnlace('logit', lo.b[0] + lo.b[1] * x)),
                m.y,
              ) * 100,
              1,
            )} %`,
            `${fmt(
              aciertos(
                m.x.map((x) => cdfEnlace('probit', pr.b[0] + pr.b[1] * x)),
                m.y,
              ) * 100,
              1,
            )} %`,
          ],
          ['Predicciones fuera de [0, 1]', String(lin.fuera), '0', '0'],
        ],
        ['', 'MPL', 'Logit', 'Probit'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `El MPL es una recta: ${lin.fuera > 0 ? `predice ${lin.fuera} probabilidades fuera de [0, 1]` : 'en esta muestra no se sale de [0, 1], pero puede hacerlo'} y su error es heterocedástico por construcción. Logit y probit acotan la probabilidad con una curva en S y casi coinciden.`,
        'pequeno texto-suave',
      ),
      texto(
        `Sus coeficientes no se comparan directamente: la regla de Amemiya dice β̂(logit) ≈ 1.6·β̂(probit) ≈ 4·β̂(MPL); aquí el cociente logit/probit es ${fmt(lo.b[1] / pr.b[1], 2)}. La prueba de razón de verosimilitudes de β₁ = 0 da LR = ${fmt(est.LR, 2)} (valor p ${valorP(est.pLR)}).`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 8.7–8.8 (variable dependiente dicótoma y MPL) y 8.9, «The Probit and Logit Models».',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

function marginal(p: P): Simulacion {
  const { q, m, lin, lo, pr } = resolver(p);
  const est = q.enlace === 'logit' ? lo : pr;
  const xs = linspace(XB_MIN, XB_MAX, 150);
  const x0 = Math.min(XB_MAX, Math.max(XB_MIN, p.x0));
  const xbar = media(m.x);
  const p0 = cdfEnlace(q.enlace, est.b[0] + est.b[1] * x0);
  const em0 = efectoMarginal(q.enlace, est.b, x0);
  const A: Panel = {
    id: '',
    titulo: `A · ${NOMBRE[q.enlace]} estimado y su tangente en X = ${fmt(x0, 1)}`,
    tituloX: 'X (ingreso)',
    tituloY: 'P(Y = 1)',
    rangoX: [XB_MIN, XB_MAX],
    rangoY: [-0.25, 1.25],
    dominio: { x: [0, 0.6], y: [0.5, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const efL = xs.map((x) => efectoMarginal('logit', lo.b, x));
  const efP = xs.map((x) => efectoMarginal('probit', pr.b, x));
  const efV = xs.map((x) => efectoMarginal(q.enlace, [q.b0, q.b1], x));
  const B: Panel = {
    id: '2',
    titulo: 'B · Efecto marginal ∂P/∂X a lo largo de X',
    tituloX: 'X (ingreso)',
    tituloY: '∂P/∂X',
    rangoX: [XB_MIN, XB_MAX],
    rangoY: rango([0, ...efL, ...efP, ...efV, lin.r.b[1]], 0.1),
    dominio: { x: [0, 0.6], y: [0, 0.38] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const filas = [
    { nombre: 'MPL', vals: [lin.r.b[1], lin.r.b[1], lin.r.b[1]], color: ROJO },
    {
      nombre: 'Logit',
      vals: [
        efectoMarginal('logit', lo.b, x0),
        efectoMarginal('logit', lo.b, xbar),
        efectoMarginalPromedio('logit', lo.b, m.x),
      ],
      color: VERDE,
    },
    {
      nombre: 'Probit',
      vals: [
        efectoMarginal('probit', pr.b, x0),
        efectoMarginal('probit', pr.b, xbar),
        efectoMarginalPromedio('probit', pr.b, m.x),
      ],
      color: MORADO,
    },
  ];
  const todos = filas.flatMap((f) => f.vals);
  const C: Panel = {
    id: '3',
    titulo: 'C · Tres resúmenes del efecto marginal',
    tituloX: '',
    tituloY: '∂P/∂X',
    rangoX: [0.4, 3.6],
    rangoY: [Math.min(0, ...todos) * 1.3, Math.max(0, ...todos) * 1.3 || 1],
    dominio: { x: [0.68, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);
  observaciones(fig, A, m);
  curvaP(
    fig,
    A,
    xs,
    xs.map((x) => cdfEnlace(q.enlace, est.b[0] + est.b[1] * x)),
    `${NOMBRE[q.enlace]} estimado`,
    VERDE,
    'final',
    NOMBRE[q.enlace].toLowerCase(),
  );
  const tx = [Math.max(XB_MIN, x0 - 2), Math.min(XB_MAX, x0 + 2)];
  curvaP(
    fig,
    A,
    tx,
    tx.map((x) => p0 + em0 * (x - x0)),
    `Tangente: pendiente ${fmt(em0, 4)}`,
    DORADO,
    'final',
    'tangente',
  );
  equilibrioP(fig, A, x0, p0, 'Punto de evaluación', 'x₀', DORADO, { decX: 1, decY: 3 });

  discontinua(fig, () => curvaP(fig, B, xs, efV, 'Efecto marginal verdadero', SUAVE), 'dot');
  curvaP(fig, B, xs, efL, 'Logit: f(β̂₀ + β̂₁X)·β̂₁', VERDE, 'final', 'logit');
  curvaP(fig, B, xs, efP, 'Probit: φ(β̂₀ + β̂₁X)·β̂₁', MORADO);
  curvaP(
    fig,
    B,
    [XB_MIN, XB_MAX],
    [lin.r.b[1], lin.r.b[1]],
    'MPL: constante β̂₁',
    ROJO,
    'final',
    'MPL',
  );
  (fig.layout.shapes ??= []).push({
    type: 'line',
    xref: 'x2',
    yref: 'y2 domain',
    x0,
    x1: x0,
    y0: 0,
    y1: 1,
    line: { color: DORADO, width: 1, dash: 'dot' },
  });

  const off = [-0.25, 0, 0.25];
  filas.forEach((f, j) =>
    fig.data.push({
      type: 'bar',
      x: [1 + off[j], 2 + off[j], 3 + off[j]],
      y: f.vals,
      width: 0.24,
      xaxis: 'x3',
      yaxis: 'y3',
      name: f.nombre,
      marker: { color: f.color },
      hovertemplate: `${f.nombre}: %{y:.4f}<extra></extra>`,
    }),
  );
  Object.assign(fig.layout.xaxis3, {
    tickmode: 'array',
    tickvals: [1, 2, 3],
    ticktext: [`En x₀ = ${fmt(x0, 1)}`, `En X̄ = ${fmt(xbar, 2)}`, 'Promedio (EMP)'],
  });

  const panel: Bloque[] = [
    lectura(
      'Efectos marginales',
      tabla(
        filas.map((f) => [f.nombre, num(f.vals[0], 4), num(f.vals[1], 4), num(f.vals[2], 4)]),
        ['', `En x₀ = ${fmt(x0, 1)}`, `En X̄ = ${fmt(xbar, 2)}`, 'Promedio'],
      ),
      texto(
        `Probabilidad estimada en x₀: ${fmt(p0, 3)} (${NOMBRE[q.enlace].toLowerCase()}); verdadera: ${fmt(cdfEnlace(q.enlace, q.b0 + q.b1 * x0), 3)}.`,
        'pequeno texto-suave',
      ),
    ),
    lectura(
      'Lectura',
      texto(
        'En logit y probit β₁ no es el efecto de X sobre la probabilidad: ese efecto es f(β₀ + β₁X)·β₁, máximo donde P = 0.5 y casi nulo en las colas. El MPL lo supone constante.',
        'pequeno texto-suave',
      ),
      texto(
        'Por eso se reporta el efecto en un punto (la media de X) o el efecto marginal promedio en la muestra; estos últimos suelen parecerse a la pendiente del MPL.',
        'pequeno texto-suave',
      ),
      refMaddala('cap. 8.9, «The Probit and Logit Models», y 8.10 (ejemplo ilustrativo).'),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export function calcular(p: P): Simulacion {
  try {
    if (!Number.isFinite(p.x0))
      throw new ErrorParametro('El punto de evaluación x₀ debe ser un número.');
    return p.enfoque === 'marginal' ? marginal(p) : comparar(p);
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
        valor: 'comparar',
        titulo: 'MPL frente a logit y probit',
        resumen:
          'La recta del MPL se sale de [0, 1]; logit y probit, estimados por máxima verosimilitud, la acotan con una curva en S.',
      },
      {
        valor: 'marginal',
        titulo: 'Efectos marginales',
        resumen:
          'En logit y probit el efecto de X sobre la probabilidad cambia con X: en un punto, en la media y en promedio.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso: P(Y = 1 | X) = F(β₀ + β₁X)',
      controles: [
        {
          id: 'enlace',
          etiqueta: 'F verdadera',
          tipo: 'selector',
          opciones: [
            { valor: 'logit', etiqueta: 'Logística (logit)' },
            { valor: 'probit', etiqueta: 'Normal (probit)' },
          ],
        },
        { id: 'b0', etiqueta: 'Intercepto β₀', tipo: 'slider', min: -10, max: 5, paso: 0.5 },
        { id: 'b1', etiqueta: 'Pendiente β₁', tipo: 'slider', min: -1, max: 2, paso: 0.05 },
      ],
    },
    {
      titulo: 'Muestra',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 30, max: 1000, paso: 10 },
        { id: 'semilla', etiqueta: 'Semilla', tipo: 'slider', min: 1, max: 100, paso: 1 },
      ],
    },
    {
      titulo: 'Punto de evaluación',
      visibleSi: (p) => p['enfoque'] === 'marginal',
      controles: [{ id: 'x0', etiqueta: 'Ingreso x₀', tipo: 'slider', min: 0, max: 10, paso: 0.5 }],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
