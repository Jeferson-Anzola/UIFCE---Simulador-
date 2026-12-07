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
import {
  PGDMultiple,
  Restriccion,
  dentroElipse,
  elipse,
  muestraM,
  pruebaRestriccion,
} from '../modelos/multiple';
import { barras, discontinua, entero, num, rango, refMaddala, valorP } from './_comun';

const SIM_ID = 'e1-prueba-f';

/** Valores verdaderos de ejemplo de cada planteamiento (se cargan al elegirlo). */
export const PRESETS: Record<Restriccion, { b1: number; b2: number; rho: number; sigma: number }> =
  {
    // Dos regresores muy correlacionados con efectos pequeños: F conjunta significativa, t individuales no.
    significancia: { b1: 0.3, b2: 0.3, rho: 0.9, sigma: 1.5 },
    // Cobb-Douglas ln Q = β₀ + β₁ ln K + β₂ ln L + u con rendimientos constantes (β₁ + β₂ = 1).
    suma: { b1: 0.3, b2: 0.7, rho: 0.5, sigma: 0.5 },
  };

const DEF = {
  restriccion: 'significancia' as string,
  b0: 1,
  ...PRESETS.significancia,
  n: 30,
  s1: 2,
  s2: 2,
  semilla: 1,
  alfa: 0.05,
};
type P = typeof DEF;

export const tipo = (p: P): Restriccion => (p.restriccion === 'suma' ? 'suma' : 'significancia');
export const pgd = (p: P): PGDMultiple => ({
  b0: p.b0,
  b1: p.b1,
  b2: p.b2,
  rho: p.rho,
  sigma: p.sigma,
  n: entero(p.n),
  s1: p.s1,
  s2: p.s2,
  semilla: entero(p.semilla),
});

export function resolver(p: P) {
  const q = pgd(p);
  const m = muestraM(q);
  return { q, m, f: pruebaRestriccion(m, tipo(p)) };
}

export function calcular(p: P): Simulacion {
  let res: ReturnType<typeof resolver>;
  try {
    if (!(p.alfa > 0 && p.alfa < 0.5)) throw new ErrorParametro('α debe estar entre 0 y 0.5.');
    res = resolver(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const { q, f } = res;
  const t = tipo(p);
  const r = f.nr;
  const fc = fInv(1 - p.alfa, f.q, r.gl);
  const rechaza = f.p < p.alfa;
  const fMax = Math.max(fc * 2.2, Math.min(f.F * 1.15, 60), 4);
  const xs = linspace(1e-3, fMax, 240);
  const dens = xs.map((x) => fPdf(x, f.q, r.gl));
  const yTop = Math.min(Math.max(...dens), 1.2) * 1.15;

  const A: Panel = {
    id: '',
    titulo: `A · F(${f.q}, ${r.gl}) bajo H₀ y región de rechazo`,
    tituloX: 'F',
    tituloY: 'Densidad',
    rangoX: [0, fMax],
    rangoY: [0, yTop],
    dominio: { x: [0, 0.46], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.72, 1] },
  };
  const C: Panel = {
    id: '3',
    titulo: 'C · Suma de residuos: restringida frente a no restringida',
    tituloX: '',
    tituloY: 'SCR',
    rangoX: [0.4, 2.6],
    rangoY: [0, Math.max(f.scrR, r.scr) * 1.2],
    dominio: { x: [0, 0.46], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0.45, 0.64] },
  };
  const el = elipse(r, p.alfa);
  const tc = tInv(1 - p.alfa / 2, r.gl);
  const ic = [1, 2].map((j) => [r.b[j] - tc * r.ee[j], r.b[j] + tc * r.ee[j]]);
  const B: Panel = {
    id: '2',
    titulo: 'B · Región de confianza conjunta de (β₁, β₂) e hipótesis nula',
    tituloX: t === 'suma' ? 'β₁ (elasticidad del capital)' : 'β₁',
    tituloY: t === 'suma' ? 'β₂ (elasticidad del trabajo)' : 'β₂',
    rangoX: rango([...el.x, ...ic[0], t === 'significancia' ? 0 : r.b[1], q.b1], 0.08),
    rangoY: rango([...el.y, ...ic[1], t === 'significancia' ? 0 : r.b[2], q.b2], 0.08),
    dominio: { x: [0.54, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.38] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1350);

  const xr = linspace(fc, fMax, 80);
  fig.data.push({
    type: 'scatter',
    x: xr,
    y: xr.map((x) => fPdf(x, f.q, r.gl)),
    xaxis: 'x',
    yaxis: 'y',
    mode: 'lines',
    fill: 'tozeroy',
    fillcolor: 'rgba(255, 122, 133, 0.35)',
    line: { color: ROJO, width: 1 },
    name: `Región de rechazo (α = ${fmt(p.alfa, 2)})`,
    hoverinfo: 'skip',
  });
  curvaP(
    fig,
    A,
    xs,
    dens.map((d) => Math.min(d, yTop)),
    `Densidad F(${f.q}, ${r.gl})`,
    VERDE,
    'final',
    'F',
  );
  const fVis = Math.min(f.F, fMax);
  equilibrioP(
    fig,
    A,
    fVis,
    Math.min(fPdf(Math.max(fVis, 1e-3), f.q, r.gl), yTop),
    'F observado',
    'F',
    rechaza ? ROJO : DORADO,
    { decX: 2, decY: 3 },
  );

  curvaP(
    fig,
    B,
    el.x,
    el.y,
    `Elipse de confianza al ${fmt((1 - p.alfa) * 100, 0)} %`,
    VERDE,
    'final',
    'elipse',
  );
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        B,
        [ic[0][0], ic[0][1], ic[0][1], ic[0][0], ic[0][0]],
        [ic[1][0], ic[1][0], ic[1][1], ic[1][1], ic[1][0]],
        'Rectángulo de intervalos t individuales',
        MORADO,
      ),
    'dash',
  );
  if (t === 'suma') {
    const bx = B.rangoX;
    discontinua(
      fig,
      () =>
        curvaP(
          fig,
          B,
          bx,
          bx.map((x) => 1 - x),
          'H₀: β₁ + β₂ = 1 (rendimientos constantes)',
          ROJO,
          'final',
          'β₁ + β₂ = 1',
        ),
      'dash',
    );
    equilibrioP(fig, B, f.bR[1], f.bR[2], 'Estimación restringida', 'R', ROJO, {
      lecturas: false,
      posicion: 'bottom left',
    });
  } else equilibrioP(fig, B, 0, 0, 'H₀: β₁ = β₂ = 0', 'H₀', ROJO, { lecturas: false });
  equilibrioP(fig, B, r.b[1], r.b[2], 'Estimación no restringida (β̂₁, β̂₂)', 'β̂', DORADO, {
    lecturas: false,
  });
  equilibrioP(fig, B, q.b1, q.b2, 'Valor verdadero', 'β', SUAVE, {
    lecturas: false,
    simbolo: 'x',
    posicion: 'top right',
  });

  barras(
    fig,
    C,
    ['SCR restringida', 'SCR no restringida'],
    [f.scrR, r.scr],
    [ROJO, AZUL],
    'Suma de residuos al cuadrado',
  );

  const h0 = t === 'suma' ? 'β₁ + β₂ = 1' : 'β₁ = β₂ = 0';
  const enElipse = t === 'significancia' ? dentroElipse(r, p.alfa, 0, 0) : null;
  const tSuma =
    t === 'suma'
      ? (r.b[1] + r.b[2] - 1) / Math.sqrt(r.varcov[1][1] + r.varcov[2][2] + 2 * r.varcov[1][2])
      : NaN;
  const panel: Bloque[] = [
    lectura(
      `Prueba F de H₀: ${h0}`,
      tabla(
        [
          ['SCR restringida (SCRᵣ)', num(f.scrR, 3)],
          ['SCR no restringida', num(r.scr, 3)],
          ['Restricciones q y g.l. n − k', `${f.q} y ${r.gl}`],
          ['F = [(SCRᵣ − SCR)/q] / [SCR/(n − k)]', num(f.F, 3)],
          ['F crítico y valor p', `${num(fc, 3)} y ${valorP(f.p)}`],
          ['Decisión', rechaza ? 'Se rechaza H₀' : 'No se rechaza H₀'],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura(
      'Coeficientes no restringidos',
      tabla(
        [
          ['β₁', num(q.b1, 2), num(r.b[1], 3), num(r.ee[1], 3), valorP(r.p[1])],
          ['β₂', num(q.b2, 2), num(r.b[2], 3), num(r.ee[2], 3), valorP(r.p[2])],
        ],
        ['', 'Verdadero', 'Estimado', 'ee', 'valor p (t)'],
      ),
    ),
  ];
  const lect: Bloque[] = [
    texto(
      `F compara cuánto empeora el ajuste al imponer H₀ (SCR sube de ${fmt(r.scr, 2)} a ${fmt(f.scrR, 2)}) con la varianza del error. ` +
        (rechaza
          ? `F = ${fmt(f.F, 2)} supera el crítico ${fmt(fc, 2)}: se rechaza H₀.`
          : `F = ${fmt(f.F, 2)} no supera el crítico ${fmt(fc, 2)}: no se rechaza H₀.`),
      'pequeno texto-suave',
    ),
  ];
  if (t === 'significancia')
    lect.push(
      texto(
        enElipse === false && (r.p[1] > p.alfa || r.p[2] > p.alfa)
          ? 'El origen queda fuera de la elipse aunque una t individual no sea significativa: con regresores correlacionados las pruebas individuales y la conjunta pueden discrepar.'
          : 'La F se rechaza exactamente cuando el punto de H₀ queda fuera de la elipse de confianza conjunta.',
        'pequeno texto-suave',
      ),
    );
  else
    lect.push(
      texto(
        `Con una sola restricción, F = t² de la prueba de β₁ + β₂ = 1: t = ${fmt(tSuma, 3)} y t² = ${fmt(tSuma * tSuma, 3)}. La regresión restringida usa ln(Q/L) sobre ln(K/L).`,
        'pequeno texto-suave',
      ),
    );
  lect.push(
    refMaddala(
      'cap. 4.8, «Analysis of Variance and Tests of Hypotheses», y 4.11 (pruebas de restricciones lineales).',
    ),
  );
  panel.push(lectura('Lectura', ...lect));
  return { fig, panel: [resultados(panel)] };
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 680,
  planteamientos: {
    param: 'restriccion',
    opciones: [
      {
        valor: 'significancia',
        titulo: 'Significancia conjunta: β₁ = β₂ = 0',
        resumen: '¿Explican algo los regresores en conjunto? F frente a las t individuales.',
      },
      {
        valor: 'suma',
        titulo: 'Rendimientos constantes: β₁ + β₂ = 1',
        resumen:
          'Cobb-Douglas en logaritmos: regresión restringida en ln(Q/L) y prueba F de la restricción.',
      },
    ],
  },
  alCambiar: (ant: Params, nuevo: Params) =>
    nuevo['restriccion'] !== ant['restriccion']
      ? { ...PRESETS[nuevo['restriccion'] === 'suma' ? 'suma' : 'significancia'] }
      : null,
  grupos: [
    {
      titulo: 'Proceso generador de datos: Y = β₀ + β₁X₁ + β₂X₂ + u',
      controles: [
        { id: 'b1', etiqueta: 'β₁ verdadero', tipo: 'slider', min: -1, max: 2, paso: 0.05 },
        { id: 'b2', etiqueta: 'β₂ verdadero', tipo: 'slider', min: -1, max: 2, paso: 0.05 },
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
          min: 0.1,
          max: 10,
          paso: 0.1,
        },
      ],
    },
    {
      titulo: 'Muestra y prueba',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 10, max: 300, paso: 1 },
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
