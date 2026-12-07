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
import { PGDSimple, estimar, momentos, muestra, prediccion, scrPendiente } from '../modelos/simple';
import { ResultadoMCO } from '../modelos/mco';
import {
  barras,
  discontinua,
  entero,
  nube,
  num,
  rango,
  refMaddala,
  segmentos,
  valorP,
} from './_comun';

const SIM_ID = 'e1-mco-simple';
// Consumo (Y) frente a ingreso (X): Y = 10 + 0.8·X + u, σ = 5, n = 30, X ~ N(50, 15²).
const DEF = {
  enfoque: 'ajuste' as string,
  b0: 10,
  b1: 0.8,
  sigma: 5,
  n: 30,
  mx: 50,
  sx: 15,
  semilla: 1,
  bPrueba: 0.5,
  x0: 80,
  nivel: 0.95,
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
});

/** Muestra y estimación del estado de los controles (lo usan la teoría y los retos). */
export function resolver(p: P): { m: ReturnType<typeof muestra>; r: ResultadoMCO } {
  const m = muestra(pgd(p));
  return { m, r: estimar(m) };
}

function tablaCoef(p: P, r: ResultadoMCO): Bloque {
  return tabla(
    [
      ['β₀ (intercepto)', num(p.b0), num(r.b[0]), num(r.ee[0]), num(r.t[0], 2), valorP(r.p[0])],
      ['β₁ (pendiente)', num(p.b1), num(r.b[1]), num(r.ee[1]), num(r.t[1], 2), valorP(r.p[1])],
    ],
    ['', 'Verdadero', 'Estimado', 'ee', 't', 'valor p'],
  );
}

export function calcular(p: P): Simulacion {
  let res: ReturnType<typeof resolver>;
  try {
    if (!(p.nivel > 0.5 && p.nivel < 1))
      throw new ErrorParametro('El nivel de confianza debe estar entre 0.5 y 1.');
    if (
      ![p.bPrueba, p.x0].every(Number.isFinite) ||
      Math.abs(p.bPrueba) > 1e4 ||
      Math.abs(p.x0) > 1e6
    )
      throw new ErrorParametro('La pendiente de prueba y x₀ deben ser números finitos razonables.');
    res = resolver(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const { m, r } = res;
  const q = momentos(m);
  const pred = p.enfoque === 'prediccion';
  const [xlo, xhi] = rango([...m.x, ...(pred ? [p.x0] : [])], 0.06);
  const xs = linspace(xlo, xhi, 120);
  const recta = (b0: number, b1: number) => xs.map((x) => b0 + b1 * x);
  const ajusteMCO = recta(r.b[0], r.b[1]);
  // Recta de prueba: pasa por (x̄, ȳ) con la pendiente elegida.
  const a = q.my - p.bPrueba * q.mx;
  const bandas = pred ? xs.map((x) => prediccion(m, r, x, p.nivel)) : [];
  const yVals = [
    ...m.y,
    ...ajusteMCO,
    ...(pred ? bandas.flatMap((b) => b.pred) : recta(a, p.bPrueba)),
  ];
  const [ylo, yhi] = rango(yVals, 0.06);

  const A: Panel = {
    id: '',
    titulo: pred
      ? 'A · Recta de MCO con bandas de confianza y de predicción'
      : 'A · Nube de puntos, recta de MCO y tu recta',
    tituloX: 'X (ingreso)',
    tituloY: 'Y (consumo)',
    rangoX: [xlo, xhi],
    rangoY: [ylo, yhi],
    dominio: { x: [0, 0.52], y: [0, 1] },
    movil: { x: [0, 1], y: [0.58, 1] },
  };
  const B: Panel = pred
    ? {
        id: '2',
        titulo: 'B · Semiancho de los intervalos según x₀',
        tituloX: 'x₀',
        tituloY: 't·ee',
        rangoX: [xlo, xhi],
        rangoY: [0, 1],
        dominio: { x: [0.6, 1], y: [0.58, 1] },
        movil: { x: [0, 1], y: [0.29, 0.48] },
      }
    : {
        id: '2',
        titulo: 'B · SCR según la pendiente: el mínimo es β̂₁',
        tituloX: 'Pendiente b',
        tituloY: 'SCR(b)',
        rangoX: [0, 1],
        rangoY: [0, 1],
        dominio: { x: [0.6, 1], y: [0.58, 1] },
        movil: { x: [0, 1], y: [0.29, 0.48] },
      };
  const C: Panel = {
    id: '3',
    titulo: pred ? 'C · Residuos frente a valores ajustados' : 'C · Descomposición SCT = SCE + SCR',
    tituloX: pred ? 'Ŷ' : '',
    tituloY: pred ? 'e = Y − Ŷ' : 'Suma de cuadrados',
    rangoX: [0, 1],
    rangoY: [0, 1],
    dominio: { x: [0.6, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.19] },
  };

  // Rangos de los paneles B y C.
  let bs: number[] = [];
  if (pred) {
    const sem = bandas.map((b) => b.tc * b.eePred);
    B.rangoY = [0, Math.max(...sem) * 1.15];
    const [elo, ehi] = rango(
      r.residuos.map(Math.abs).flatMap((v) => [v, -v]),
      0.1,
    );
    C.rangoX = rango(r.ajustados, 0.06);
    C.rangoY = [elo, ehi];
  } else {
    const ancho = Math.max(Math.abs(p.bPrueba - r.b[1]) * 1.3, 4 * r.ee[1], 0.2);
    B.rangoX = [r.b[1] - ancho, r.b[1] + ancho];
    bs = linspace(B.rangoX[0], B.rangoX[1], 121);
    const scrs = bs.map((b) => scrPendiente(m, b));
    B.rangoY = [0, Math.max(...scrs) * 1.08];
    C.rangoX = [0.4, 4.6];
    C.rangoY = [0, Math.max(r.sct, scrPendiente(m, p.bPrueba)) * 1.2];
  }
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);

  // Panel A.
  discontinua(
    fig,
    () => curvaP(fig, A, xs, recta(p.b0, p.b1), 'Recta verdadera E[Y|X] = β₀ + β₁X', SUAVE),
    'dash',
  );
  if (!pred) {
    const yPrueba = m.x.map((x) => a + p.bPrueba * x);
    segmentos(fig, A, m.x, m.y, yPrueba, 'Residuos de tu recta', ROJO);
    curvaP(
      fig,
      A,
      xs,
      recta(a, p.bPrueba),
      `Tu recta (b = ${fmt(p.bPrueba, 2)})`,
      ROJO,
      'final',
      'tu recta',
    );
  } else {
    discontinua(fig, () =>
      curvaP(
        fig,
        A,
        xs,
        bandas.map((b) => b.pred[0]),
        'Banda de predicción (inferior)',
        MORADO,
      ),
    );
    discontinua(fig, () =>
      curvaP(
        fig,
        A,
        xs,
        bandas.map((b) => b.pred[1]),
        'Banda de predicción (superior)',
        MORADO,
      ),
    );
    curvaP(
      fig,
      A,
      xs,
      bandas.map((b) => b.media[0]),
      'Banda de confianza de E[Y|x] (inferior)',
      VERDE,
      'final',
    );
    curvaP(
      fig,
      A,
      xs,
      bandas.map((b) => b.media[1]),
      'Banda de confianza de E[Y|x] (superior)',
      VERDE,
      'final',
    );
  }
  nube(fig, A, m.x, m.y, 'Observaciones', AZUL);
  curvaP(fig, A, xs, ajusteMCO, 'Recta de MCO Ŷ = β̂₀ + β̂₁X', DORADO, 'final', 'MCO');
  equilibrioP(fig, A, q.mx, q.my, 'Punto de medias (x̄, ȳ)', '(x̄, ȳ)', DORADO, { lecturas: false });
  const pr = prediccion(m, r, p.x0, p.nivel);
  if (pred) {
    fig.data.push({
      type: 'scatter',
      x: [p.x0, p.x0, null, p.x0 + 0, p.x0],
      y: [pr.pred[0], pr.pred[1], null, pr.media[0], pr.media[1]],
      xaxis: 'x',
      yaxis: 'y',
      mode: 'lines',
      name: 'Intervalos en x₀',
      line: { color: MORADO, width: 5 },
      hoverinfo: 'skip',
    });
    equilibrioP(fig, A, p.x0, pr.y0, 'Pronóstico ŷ₀', 'ŷ₀', MORADO, { decY: 2 });
  }

  // Panel B.
  if (pred) {
    curvaP(
      fig,
      B,
      xs,
      bandas.map((b) => b.tc * b.eePred),
      'Semiancho de predicción t·ee(ŷ₀ − Y₀)',
      MORADO,
      'final',
      'predicción',
    );
    curvaP(
      fig,
      B,
      xs,
      bandas.map((b) => b.tc * b.eeMedia),
      'Semiancho de confianza t·ee(ŷ₀)',
      VERDE,
      'final',
      'confianza',
    );
    equilibrioP(fig, B, q.mx, pr.tc * Math.sqrt(r.s2 / r.n), 'Mínimo en x̄', 'x̄', DORADO, {
      lecturas: false,
    });
  } else {
    curvaP(
      fig,
      B,
      bs,
      bs.map((b) => scrPendiente(m, b)),
      'SCR(b) de rectas que pasan por (x̄, ȳ)',
      VERDE,
      'final',
      'SCR(b)',
    );
    equilibrioP(fig, B, r.b[1], r.scr, 'Mínimo: β̂₁ de MCO', 'β̂₁', DORADO, { decX: 3, decY: 1 });
    equilibrioP(fig, B, p.bPrueba, scrPendiente(m, p.bPrueba), 'Tu pendiente', 'b', ROJO, {
      lecturas: false,
    });
  }

  // Panel C.
  if (pred) {
    nube(fig, C, r.ajustados, r.residuos, 'Residuos', AZUL);
    curvaP(fig, C, C.rangoX, [0, 0], 'e = 0', SUAVE, 'final');
  } else {
    barras(
      fig,
      C,
      ['SCT', 'SCE', 'SCR', 'SCR tuya'],
      [r.sct, r.sce, r.scr, scrPendiente(m, p.bPrueba)],
      [AZUL, VERDE, DORADO, ROJO],
      'Sumas de cuadrados',
    );
  }

  const panel: Bloque[] = [
    lectura('Estimación por MCO', tablaCoef(p, r)),
    lectura(
      'Bondad de ajuste',
      tabla(
        [
          ['SCT = Σ(Y − Ȳ)²', num(r.sct, 2)],
          ['SCE = Σ(Ŷ − Ȳ)²', num(r.sce, 2)],
          ['SCR = Σe²', num(r.scr, 2)],
          ['R² = SCE/SCT', num(r.r2, 4)],
          ['σ̂ = √(SCR/(n − 2))', num(Math.sqrt(r.s2), 3)],
        ],
        ['', 'Valor'],
      ),
    ),
  ];
  const lect: Bloque[] = [];
  if (pred) {
    lect.push(
      texto(
        `En x₀ = ${fmt(p.x0, 1)} el pronóstico es ŷ₀ = ${fmt(pr.y0, 2)}. Intervalo de confianza de E[Y|x₀] al ${fmt(p.nivel * 100, 0)} %: [${fmt(pr.media[0], 2)}, ${fmt(pr.media[1], 2)}]; ` +
          `intervalo de predicción de una nueva Y₀: [${fmt(pr.pred[0], 2)}, ${fmt(pr.pred[1], 2)}].`,
        'pequeno texto-suave',
      ),
      texto(
        'Las dos bandas son más angostas en x̄ y se abren al alejarse: extrapolar es más incierto. La de predicción nunca baja de t·σ̂, porque suma la varianza del error de la nueva observación.',
        'pequeno texto-suave',
      ),
    );
  } else {
    const scrT = scrPendiente(m, p.bPrueba);
    lect.push(
      texto(
        `Tu recta deja SCR = ${fmt(scrT, 1)}; la de MCO, ${fmt(r.scr, 1)} (${fmt((scrT / r.scr - 1) * 100, 1)} % menos). Ninguna recta por (x̄, ȳ) deja menos residuos al cuadrado que β̂₁ = Sxy/Sxx = ${fmt(r.b[1], 3)}.`,
        'pequeno texto-suave',
      ),
      texto(
        `Con constante, SCT = SCE + SCR y R² = ${fmt(r.r2, 3)}: el ${fmt(r.r2 * 100, 1)} % de la variación de Y se explica por X. Sube σ para ver caer el R² sin que β̂₁ deje de ser insesgado.`,
        'pequeno texto-suave',
      ),
    );
  }
  lect.push(
    refMaddala(
      'cap. 3, «Simple Regression»: 3.4 (mínimos cuadrados), 3.6 (análisis de varianza) y 3.7 (predicción).',
    ),
  );
  panel.push(lectura('Lectura', ...lect));
  return { fig, panel: [resultados(panel)] };
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'enfoque',
    opciones: [
      {
        valor: 'ajuste',
        titulo: 'Ajuste por MCO y R²',
        resumen:
          'Mueve una recta de prueba y compara su suma de residuos al cuadrado con la de MCO; descompón SCT = SCE + SCR.',
      },
      {
        valor: 'prediccion',
        titulo: 'Predicción e intervalos',
        resumen:
          'Pronostica Y en un x₀ con el intervalo de confianza de la media y el intervalo de predicción de una nueva observación.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso generador de datos: Y = β₀ + β₁X + u',
      controles: [
        {
          id: 'b0',
          etiqueta: 'Intercepto verdadero β₀',
          tipo: 'slider',
          min: -20,
          max: 40,
          paso: 1,
        },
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
          min: 0.5,
          max: 30,
          paso: 0.5,
        },
      ],
    },
    {
      titulo: 'Muestra',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 5, max: 300, paso: 1 },
        { id: 'sx', etiqueta: 'Dispersión de X (σₓ)', tipo: 'slider', min: 1, max: 30, paso: 1 },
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
      titulo: 'Tu recta (pasa por x̄, ȳ)',
      visibleSi: (p) => p['enfoque'] !== 'prediccion',
      controles: [
        {
          id: 'bPrueba',
          etiqueta: 'Pendiente de prueba b',
          tipo: 'slider',
          min: -1,
          max: 2.5,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Predicción',
      visibleSi: (p) => p['enfoque'] === 'prediccion',
      controles: [
        { id: 'x0', etiqueta: 'Valor x₀ a pronosticar', tipo: 'slider', min: 0, max: 120, paso: 1 },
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
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
