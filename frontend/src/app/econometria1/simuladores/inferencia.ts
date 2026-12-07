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
import { Perturbacion } from '../modelos/azar';
import { tPdf } from '../modelos/distribuciones';
import {
  Cola,
  PGDSimple,
  densidadNormal,
  eeVerdadero,
  estimar,
  histograma,
  montecarlo,
  muestra,
  potencia,
  pruebaT,
} from '../modelos/simple';
import { discontinua, entero, histogramaP, nube, num, rango, refMaddala, valorP } from './_comun';

const SIM_ID = 'e1-inferencia';
// Y = 10 + 0.8·X + u con σ = 10, n = 20 y X ~ N(50, 10²): β̂₁ varía bastante entre muestras.
const DEF = {
  enfoque: 'muestral' as string,
  b0: 10,
  b1: 0.8,
  sigma: 10,
  n: 20,
  mx: 50,
  sx: 10,
  semilla: 1,
  errores: 'normal' as string,
  R: 500,
  nivel: 0.95,
  b10: 0.5,
  alfa: 0.05,
  cola: 'dos' as string,
};
type P = typeof DEF;

export const pgd = (p: P): PGDSimple => ({
  b0: p.b0,
  b1: p.b1,
  sigma: p.sigma,
  n: entero(p.n),
  mx: p.mx,
  sx: p.sx,
  semilla: entero(p.semilla),
  errores: (['normal', 'uniforme', 'asimetrica'].includes(p.errores)
    ? p.errores
    : 'normal') as Perturbacion,
});

const COLAS: Record<string, string> = {
  dos: 'β₁ ≠ b₁⁰',
  derecha: 'β₁ > b₁⁰',
  izquierda: 'β₁ < b₁⁰',
};
const cola = (p: P): Cola => (p.cola === 'derecha' || p.cola === 'izquierda' ? p.cola : 'dos');

/** Resumen de Monte Carlo: media y desviación de β̂₁, cobertura y rechazos (lo usan teoría y retos). */
export function resumenMC(p: P) {
  const q = pgd(p);
  const rep = montecarlo(q, entero(p.R), p.nivel);
  const b = rep.map((r) => r.b1);
  const m = b.reduce((s, v) => s + v, 0) / b.length;
  const de = Math.sqrt(b.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, b.length - 1));
  return {
    rep,
    media: m,
    de,
    eeTeorico: eeVerdadero(q),
    cobertura: rep.filter((r) => r.cubre).length / rep.length,
  };
}

function validarP(p: P): void {
  if (!(p.nivel > 0.5 && p.nivel < 1))
    throw new ErrorParametro('El nivel de confianza debe estar entre 0.5 y 1.');
  if (!(p.alfa > 0 && p.alfa < 0.5))
    throw new ErrorParametro('El nivel de significancia α debe estar entre 0 y 0.5.');
  if (!Number.isFinite(p.b10) || Math.abs(p.b10) > 1e4)
    throw new ErrorParametro('El valor de H₀ debe ser un número finito.');
  if (!(p.R >= 50 && p.R <= 5000))
    throw new ErrorParametro('El número de réplicas debe estar entre 50 y 5 000.');
}

function muestral(p: P): Simulacion {
  const mc = resumenMC(p);
  const q = pgd(p);
  const b1s = mc.rep.map((r) => r.b1);
  const s = mc.eeTeorico;
  const [lo, hi] = [p.b1 - 4.2 * s, p.b1 + 4.2 * s];
  const h = histograma(b1s, lo, hi, 36);
  const gs = linspace(lo, hi, 161);
  const dens = gs.map((v) => densidadNormal(v, p.b1, s));
  const tStat = mc.rep.map((r) => (r.b1 - p.b1) / r.ee);
  const gl = q.n - 2;
  const tLim = 4.5;
  const ht = histograma(tStat, -tLim, tLim, 36);
  const ts = linspace(-tLim, tLim, 161);

  const A: Panel = {
    id: '',
    titulo: `A · Distribución muestral de β̂₁ en ${fmt(mc.rep.length, 0)} muestras`,
    tituloX: 'β̂₁',
    tituloY: 'Densidad',
    rangoX: [lo, hi],
    rangoY: [0, Math.max(...dens, ...h.densidad) * 1.15],
    dominio: { x: [0, 0.52], y: [0.5, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const C: Panel = {
    id: '3',
    titulo: 't = (β̂₁ − β₁)/ee(β̂₁) frente a la t de Student',
    tituloX: 't',
    tituloY: 'Densidad',
    rangoX: [-tLim, tLim],
    rangoY: [0, Math.max(...ts.map((t) => tPdf(t, gl)), ...ht.densidad) * 1.15],
    dominio: { x: [0, 0.52], y: [0, 0.38] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  C.titulo = 'C · ' + C.titulo;
  const K = Math.min(40, mc.rep.length);
  const ints = mc.rep.slice(0, K);
  const B: Panel = {
    id: '2',
    titulo: `B · Los primeros ${K} intervalos al ${fmt(p.nivel * 100, 0)} %`,
    tituloX: 'β₁',
    tituloY: 'Muestra',
    rangoX: rango([...ints.flatMap((r) => [r.li, r.ls]), p.b1], 0.05),
    rangoY: [0, K + 1],
    dominio: { x: [0.6, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);

  histogramaP(fig, A, h.centros, h.densidad, h.ancho, 'β̂₁ de las réplicas', AZUL);
  curvaP(fig, A, gs, dens, 'Normal teórica N(β₁, σ²/Sxx)', DORADO, 'final', 'N(β₁, σ²/Sxx)');
  equilibrioP(fig, A, p.b1, densidadNormal(p.b1, p.b1, s), 'Verdadero β₁', 'β₁', DORADO, {
    decX: 3,
    decY: 2,
    lecturas: false,
  });
  equilibrioP(fig, A, mc.media, 0, 'Promedio de β̂₁', 'E[β̂₁]', MORADO, {
    decX: 3,
    lecturas: false,
    posicion: 'top right',
  });

  const cubre = ints.map((r, i) => ({ ...r, i: i + 1 })).filter((r) => r.cubre);
  const falla = ints.map((r, i) => ({ ...r, i: i + 1 })).filter((r) => !r.cubre);
  for (const [grupo, color, nombre] of [
    [cubre, VERDE, 'Intervalos que contienen β₁'],
    [falla, ROJO, 'Intervalos que no contienen β₁'],
  ] as const) {
    if (!grupo.length) continue;
    fig.data.push({
      type: 'scatter',
      x: grupo.flatMap((r) => [r.li, r.ls, null]),
      y: grupo.flatMap((r) => [r.i, r.i, null]),
      xaxis: 'x2',
      yaxis: 'y2',
      mode: 'lines',
      name: nombre,
      line: { color, width: 3 },
      hoverinfo: 'skip',
    });
    fig.data.push({
      type: 'scatter',
      x: grupo.map((r) => r.b1),
      y: grupo.map((r) => r.i),
      xaxis: 'x2',
      yaxis: 'y2',
      mode: 'markers',
      name: nombre + ' (β̂₁)',
      marker: { color, size: 6 },
      hovertemplate: 'β̂₁ = %{x:.3f}<extra></extra>',
    });
  }
  discontinua(
    fig,
    () => curvaP(fig, B, [p.b1, p.b1], [0, K + 1], 'Verdadero β₁', DORADO, 'final', 'β₁'),
    'dash',
  );

  histogramaP(fig, C, ht.centros, ht.densidad, ht.ancho, 't de las réplicas', MORADO);
  curvaP(
    fig,
    C,
    ts,
    ts.map((t) => tPdf(t, gl)),
    `t de Student con ${gl} g.l.`,
    DORADO,
    'final',
    `t(${gl})`,
  );

  const sesgo = mc.media - p.b1;
  const err = q.errores ?? 'normal';
  const panel: Bloque[] = [
    lectura(
      'Monte Carlo',
      tabla(
        [
          ['Media de β̂₁ (β₁ verdadero)', `${num(mc.media, 4)} (${num(p.b1, 2)})`],
          ['Desv. de β̂₁ en las réplicas', num(mc.de, 4)],
          ['Desv. teórica σ/√Sxx', num(s, 4)],
          [`Cobertura de los IC al ${fmt(p.nivel * 100, 0)} %`, `${fmt(mc.cobertura * 100, 1)} %`],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `Insesgadez: el promedio de β̂₁ en ${mc.rep.length} muestras queda a ${fmt(sesgo, 4)} de β₁, y su dispersión (${fmt(mc.de, 4)}) es la teórica σ/√Sxx = ${fmt(s, 4)}. ` +
          'Sube n o σₓ para concentrar la distribución; sube σ para abrirla.',
        'pequeno texto-suave',
      ),
      texto(
        err === 'normal'
          ? `Con errores normales, (β̂₁ − β₁)/ee sigue exactamente una t con ${gl} g.l. y la cobertura de los intervalos se acerca a ${fmt(p.nivel * 100, 0)} %.`
          : `Con errores ${err === 'uniforme' ? 'uniformes' : 'asimétricos'} MCO sigue siendo insesgado (Gauss-Markov no pide normalidad); la t ya no es exacta, pero con n grande el TLC la vuelve una buena aproximación.`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 2.8–2.10 (intervalos y pruebas) y cap. 3.5, «Statistical Inference in the Linear Regression Model».',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

function prueba(p: P): Simulacion {
  const q = pgd(p);
  const m = muestra(q);
  const r = estimar(m);
  const c = cola(p);
  const pt = pruebaT(r, p.b10, p.alfa, c);
  const gl = r.gl;
  const tLim = Math.max(4.5, Math.abs(pt.t) * 1.15);
  const ts = linspace(-tLim, tLim, 241);
  const s = eeVerdadero(q);
  const bs = linspace(p.b10 - 5 * s, p.b10 + 5 * s, 61);
  const pot = bs.map((b) => potencia(q, b, p.b10, p.alfa, c));
  const [xlo, xhi] = rango(m.x, 0.06);

  const A: Panel = {
    id: '',
    titulo: 'A · Muestra y recta de MCO',
    tituloX: 'X',
    tituloY: 'Y',
    rangoX: [xlo, xhi],
    rangoY: rango([...m.y, ...[xlo, xhi].map((x) => r.b[0] + r.b[1] * x)], 0.06),
    dominio: { x: [0, 0.44], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const B: Panel = {
    id: '2',
    titulo: `B · Distribución t(${gl}) bajo H₀ y regiones de rechazo`,
    tituloX: 't',
    tituloY: 'Densidad',
    rangoX: [-tLim, tLim],
    rangoY: [0, tPdf(0, gl) * 1.25],
    dominio: { x: [0.52, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const C: Panel = {
    id: '3',
    titulo: 'C · Función de potencia: P(rechazar H₀) según el β₁ verdadero',
    tituloX: 'β₁ verdadero',
    tituloY: 'Potencia',
    rangoX: [bs[0], bs[bs.length - 1]],
    rangoY: [0, 1.05],
    dominio: { x: [0.52, 1], y: [0, 0.42] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);

  nube(fig, A, m.x, m.y, 'Observaciones', AZUL);
  curvaP(
    fig,
    A,
    [xlo, xhi],
    [xlo, xhi].map((x) => r.b[0] + r.b[1] * x),
    'Recta de MCO',
    DORADO,
    'final',
    'MCO',
  );

  // Regiones de rechazo sombreadas.
  const region = (a: number, b: number) => {
    const xs = linspace(a, b, 60);
    fig.data.push({
      type: 'scatter',
      x: xs,
      y: xs.map((t) => tPdf(t, gl)),
      xaxis: 'x2',
      yaxis: 'y2',
      mode: 'lines',
      fill: 'tozeroy',
      fillcolor: 'rgba(255, 122, 133, 0.35)',
      line: { color: ROJO, width: 1 },
      name: `Región de rechazo (α = ${fmt(p.alfa, 2)})`,
      hoverinfo: 'skip',
    });
  };
  if (c === 'dos') {
    region(-tLim, pt.criticos[0]);
    region(pt.criticos[1], tLim);
  } else if (c === 'derecha') region(pt.criticos[0], tLim);
  else region(-tLim, pt.criticos[0]);
  curvaP(
    fig,
    B,
    ts,
    ts.map((t) => tPdf(t, gl)),
    `Densidad t(${gl})`,
    VERDE,
    'final',
    'H₀',
  );
  const tVis = Math.max(-tLim, Math.min(tLim, pt.t));
  equilibrioP(fig, B, tVis, tPdf(tVis, gl), 't observado', 't', pt.rechaza ? ROJO : DORADO, {
    decX: 3,
    decY: 3,
  });

  curvaP(fig, C, bs, pot, 'Potencia de la prueba', MORADO, 'final', 'potencia');
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        C,
        [bs[0], bs[bs.length - 1]],
        [p.alfa, p.alfa],
        'Nivel α (tamaño de la prueba)',
        SUAVE,
      ),
    'dot',
  );
  const potAhora = potencia(q, p.b1, p.b10, p.alfa, c);
  if (p.b1 >= bs[0] && p.b1 <= bs[bs.length - 1])
    equilibrioP(fig, C, p.b1, potAhora, 'Potencia con el β₁ verdadero', 'β₁', DORADO, {
      decX: 3,
      decY: 3,
    });

  const panel: Bloque[] = [
    lectura(
      `Prueba t de H₀: β₁ = ${fmt(p.b10, 2)} frente a H₁: ${COLAS[c].replace('b₁⁰', fmt(p.b10, 2))}`,
      tabla(
        [
          ['β̂₁ (ee)', `${num(r.b[1], 4)} (${num(r.ee[1], 4)})`],
          ['t = (β̂₁ − b₁⁰)/ee', num(pt.t, 3)],
          ['Valor(es) crítico(s)', pt.criticos.map((v) => num(v, 3)).join(' y ')],
          ['Valor p', valorP(pt.p)],
          ['Decisión', pt.rechaza ? 'Se rechaza H₀' : 'No se rechaza H₀'],
          ['Potencia si β₁ = ' + fmt(p.b1, 2), num(potAhora, 3)],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        pt.rechaza
          ? `t = ${fmt(pt.t, 2)} cae en la región de rechazo: con valor p ${valorP(pt.p)} < α = ${fmt(p.alfa, 2)}, los datos contradicen H₀.`
          : `t = ${fmt(pt.t, 2)} no cae en la región de rechazo (valor p ${valorP(pt.p)} ≥ α): no rechazar H₀ no prueba que sea cierta.`,
        'pequeno texto-suave',
      ),
      texto(
        `La potencia es la probabilidad de rechazar H₀ cuando es falsa; en b₁⁰ vale α (error tipo I). ${p.b1 === p.b10 ? 'Aquí H₀ es cierta: cualquier rechazo es un error tipo I.' : `Con β₁ = ${fmt(p.b1, 2)} la prueba rechaza el ${fmt(potAhora * 100, 1)} % de las veces; 1 − potencia es el error tipo II.`} Más n o menos σ hacen la curva más empinada.`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 2.9 (pruebas de hipótesis, errores tipo I y II, potencia) y 3.5 (pruebas t sobre los coeficientes).',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export function calcular(p: P): Simulacion {
  try {
    validarP(p);
    return p.enfoque === 'prueba' ? prueba(p) : muestral(p);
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
        valor: 'muestral',
        titulo: 'Distribución muestral (Monte Carlo)',
        resumen:
          'Repite el experimento cientos de veces con la misma X: insesgadez, varianza σ²/Sxx, cobertura de los intervalos y la t de Student.',
      },
      {
        valor: 'prueba',
        titulo: 'Prueba t y potencia',
        resumen:
          'Contrasta H₀: β₁ = b₁⁰ a una o dos colas, con regiones de rechazo, valor p y la función de potencia exacta.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso generador de datos: Y = β₀ + β₁X + u',
      controles: [
        {
          id: 'b1',
          etiqueta: 'Pendiente verdadera β₁',
          tipo: 'slider',
          min: -1,
          max: 2,
          paso: 0.05,
        },
        {
          id: 'sigma',
          etiqueta: 'Desviación del error σ',
          tipo: 'slider',
          min: 1,
          max: 40,
          paso: 1,
        },
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 5, max: 200, paso: 1 },
        { id: 'sx', etiqueta: 'Dispersión de X (σₓ)', tipo: 'slider', min: 2, max: 30, paso: 1 },
        {
          id: 'semilla',
          etiqueta: 'Semilla (otra muestra)',
          tipo: 'slider',
          min: 1,
          max: 100,
          paso: 1,
        },
      ],
    },
    {
      titulo: 'Monte Carlo',
      visibleSi: (p) => p['enfoque'] !== 'prueba',
      controles: [
        {
          id: 'errores',
          etiqueta: 'Distribución del error',
          tipo: 'selector',
          opciones: [
            { valor: 'normal', etiqueta: 'Normal' },
            { valor: 'uniforme', etiqueta: 'Uniforme' },
            { valor: 'asimetrica', etiqueta: 'Asimétrica (χ²₁ centrada)' },
          ],
        },
        {
          id: 'R',
          etiqueta: 'Número de réplicas R',
          tipo: 'slider',
          min: 100,
          max: 600,
          paso: 50,
        },
        {
          id: 'nivel',
          etiqueta: 'Nivel de confianza 1 − α',
          tipo: 'slider',
          min: 0.8,
          max: 0.99,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Prueba de hipótesis',
      visibleSi: (p) => p['enfoque'] === 'prueba',
      controles: [
        { id: 'b10', etiqueta: 'Valor bajo H₀, b₁⁰', tipo: 'slider', min: -1, max: 2, paso: 0.05 },
        {
          id: 'cola',
          etiqueta: 'Hipótesis alternativa',
          tipo: 'selector',
          opciones: [
            { valor: 'dos', etiqueta: 'Dos colas: β₁ ≠ b₁⁰' },
            { valor: 'derecha', etiqueta: 'Cola derecha: β₁ > b₁⁰' },
            { valor: 'izquierda', etiqueta: 'Cola izquierda: β₁ < b₁⁰' },
          ],
        },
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
