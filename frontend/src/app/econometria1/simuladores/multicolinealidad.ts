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
import { tInv } from '../modelos/distribuciones';
import {
  PGDMultiple,
  ecmRidge,
  elipse,
  larga,
  montecarloM,
  muestraM,
  ridge,
  ridgeMomentos,
  momentosX,
  regresores,
  erroresM,
  varianzas,
} from '../modelos/multiple';
import { media } from '../modelos/algebra';
import { discontinua, entero, nube, num, rango, refMaddala, valorP } from './_comun';

const SIM_ID = 'e1-multicolinealidad';
const DEF = {
  enfoque: 'colinealidad' as string,
  b0: 5,
  b1: 1,
  b2: 1,
  rho: 0.95,
  sigma: 4,
  n: 30,
  s1: 2,
  s2: 2,
  semilla: 1,
  R: 300,
  alfa: 0.05,
  k: 0.1,
};
type P = typeof DEF;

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

export const KS = linspace(0, 1, 21);

function validarP(p: P): void {
  if (!(p.R >= 50 && p.R <= 2000))
    throw new ErrorParametro('El número de réplicas debe estar entre 50 y 2 000.');
  if (!(p.alfa > 0 && p.alfa < 0.5)) throw new ErrorParametro('α debe estar entre 0 y 0.5.');
  if (!(p.k >= 0 && p.k <= 10))
    throw new ErrorParametro('La constante ridge k debe estar entre 0 y 10.');
}

function colinealidad(p: P): Simulacion {
  const q = pgd(p);
  const m = muestraM(q);
  const r = larga(m);
  const v = varianzas(q);
  const mc = montecarloM(q, entero(p.R));
  const el = elipse(r, p.alfa);
  const tc = tInv(1 - p.alfa / 2, r.gl);
  const ic = [1, 2].map((j) => [r.b[j] - tc * r.ee[j], r.b[j] + tc * r.ee[j]]);
  const { x1, x2 } = m;

  const A: Panel = {
    id: '',
    titulo: `A · Regresores con r₁₂ = ${fmt(v.r12, 3)}`,
    tituloX: 'X₁',
    tituloY: 'X₂',
    rangoX: rango(x1, 0.08),
    rangoY: rango(x2, 0.08),
    dominio: { x: [0, 0.4], y: [0.5, 1] },
    movil: { x: [0, 1], y: [0.72, 1] },
  };
  const C: Panel = {
    id: '3',
    titulo: 'C · Factor de inflación de varianza',
    tituloX: 'r₁₂',
    tituloY: 'FIV = 1/(1 − r²)',
    rangoX: [-1, 1],
    rangoY: [0, Math.max(25, v.fiv * 1.2)],
    dominio: { x: [0, 0.4], y: [0, 0.38] },
    movil: { x: [0, 1], y: [0.45, 0.64] },
  };
  const nube2 = mc.slice(0, 400);
  const B: Panel = {
    id: '2',
    titulo: 'B · Estimaciones (β̂₁, β̂₂): nube de Monte Carlo y elipse de confianza',
    tituloX: 'β̂₁',
    tituloY: 'β̂₂',
    rangoX: rango([...nube2.map((x) => x.b1L), ...el.x, q.b1, 0], 0.05),
    rangoY: rango([...nube2.map((x) => x.b2L), ...el.y, q.b2, 0], 0.05),
    dominio: { x: [0.48, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.38] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1350);

  nube(fig, A, x1, x2, 'Observaciones (X₁, X₂)', AZUL);
  nube(
    fig,
    B,
    nube2.map((x) => x.b1L),
    nube2.map((x) => x.b2L),
    'β̂ en las réplicas de Monte Carlo',
    SUAVE,
    {
      marker: { size: 4, color: SUAVE, opacity: 0.45 },
    },
  );
  curvaP(
    fig,
    B,
    el.x,
    el.y,
    `Elipse de confianza conjunta al ${fmt((1 - p.alfa) * 100, 0)} %`,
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
        'Rectángulo de intervalos individuales',
        MORADO,
      ),
    'dash',
  );
  discontinua(fig, () => curvaP(fig, B, B.rangoX, [0, 0], 'β₂ = 0', SUAVE), 'dot');
  discontinua(fig, () => curvaP(fig, B, [0, 0], B.rangoY, 'β₁ = 0', SUAVE), 'dot');
  equilibrioP(fig, B, q.b1, q.b2, 'Verdadero (β₁, β₂)', 'β', DORADO, { lecturas: false });
  equilibrioP(fig, B, r.b[1], r.b[2], 'Estimación de esta muestra', 'β̂', ROJO, {
    lecturas: false,
    posicion: 'bottom right',
  });

  const rs = linspace(-0.97, 0.97, 79);
  curvaP(
    fig,
    C,
    rs,
    rs.map((x) => 1 / (1 - x * x)),
    'FIV = 1/(1 − r²)',
    MORADO,
    'final',
    'FIV',
  );
  equilibrioP(fig, C, v.r12, v.fiv, 'FIV de esta muestra', 'FIV', DORADO, { decX: 3, decY: 2 });

  const bm = mc.map((x) => x.b1L);
  const mm = media(bm);
  const de = Math.sqrt(bm.reduce((s, x) => s + (x - mm) ** 2, 0) / (bm.length - 1));
  const panel: Bloque[] = [
    lectura(
      'Estimación de la muestra',
      tabla(
        [
          ['β₁', num(q.b1, 2), num(r.b[1], 3), num(r.ee[1], 3), num(r.t[1], 2), valorP(r.p[1])],
          ['β₂', num(q.b2, 2), num(r.b[2], 3), num(r.ee[2], 3), num(r.t[2], 2), valorP(r.p[2])],
        ],
        ['', 'Verdadero', 'Estimado', 'ee', 't', 'valor p'],
      ),
      tabla(
        [
          ['F conjunta (β₁ = β₂ = 0)', `${num(r.F, 2)} (p ${valorP(r.pF)})`],
          ['R²', num(r.r2, 3)],
          ['r₁₂ y FIV', `${num(v.r12, 3)} y ${num(v.fiv, 2)}`],
          ['Desv. de β̂₁: teórica / Monte Carlo', `${num(Math.sqrt(v.larga), 3)} / ${num(de, 3)}`],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `Con r₁₂ = ${fmt(v.r12, 2)} la varianza de cada pendiente se multiplica por ${fmt(v.fiv, 1)}: los datos no separan el efecto de X₁ del de X₂. ` +
          'La nube de Monte Carlo es una elipse alargada con pendiente negativa: si β̂₁ sale alto, β̂₂ sale bajo.',
        'pequeno texto-suave',
      ),
      texto(
        r.pF < p.alfa && (r.p[1] > p.alfa || r.p[2] > p.alfa)
          ? 'Síntoma clásico: la F conjunta es significativa, pero alguna t individual no lo es. El origen queda fuera de la elipse aunque caiga dentro del rectángulo de los intervalos individuales.'
          : 'MCO sigue siendo insesgado y MELI: la multicolinealidad no es un error de especificación, es falta de información en la muestra. Más n o más dispersión de los regresores la alivian.',
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 7.1–7.4 (multicolinealidad y sus medidas) y 4.8 (regiones de confianza conjuntas).',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

function conRidge(p: P): Simulacion {
  const q = pgd(p);
  const m = muestraM(q);
  const kmax = Math.max(1, p.k * 1.2);
  const ks = linspace(0, kmax, 81);
  const traza = ks.map((k) => ridge(m, k));
  // Una sola pasada de Monte Carlo para la curva y para k = 0 y el k elegido (mismas réplicas).
  const todo = ecmRidge(q, [...KS.map((k) => k * kmax), 0, p.k], entero(p.R));
  const ecm = todo.slice(0, KS.length);
  const ecmK = todo.slice(KS.length);
  // Nube de (β̂₁, β̂₂) de MCO y ridge con el k elegido.
  const { x1, x2 } = regresores(q);
  const mk = momentosX(x1, x2);
  const d1 = x1.map((v) => v - media(x1));
  const d2 = x2.map((v) => v - media(x2));
  const nMCO: { b1: number; b2: number }[] = [];
  const nR: { b1: number; b2: number }[] = [];
  for (let r = 0; r < Math.min(300, entero(p.R)); r++) {
    const u = erroresM(q, r);
    let s1y = 0;
    let s2y = 0;
    for (let i = 0; i < q.n; i++) {
      const yc = q.b1 * d1[i] + q.b2 * d2[i] + u[i];
      s1y += d1[i] * yc;
      s2y += d2[i] * yc;
    }
    nMCO.push(ridgeMomentos(mk, s1y, s2y, 0));
    nR.push(ridgeMomentos(mk, s1y, s2y, p.k));
  }

  const A: Panel = {
    id: '',
    titulo: 'A · Traza ridge de esta muestra',
    tituloX: 'Constante ridge k',
    tituloY: 'Coeficiente',
    rangoX: [0, kmax],
    rangoY: rango([...traza.flatMap((t) => [t.b1, t.b2]), q.b1, q.b2], 0.08),
    dominio: { x: [0, 0.46], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.72, 1] },
  };
  const B: Panel = {
    id: '2',
    titulo: 'B · ECM de β̂₁ ridge = sesgo² + varianza (Monte Carlo)',
    tituloX: 'k',
    tituloY: 'ECM',
    rangoX: [0, kmax],
    rangoY: [0, Math.max(...ecm.flatMap((e) => [e.ecm, e.sesgo2, e.varianza])) * 1.12],
    dominio: { x: [0, 0.46], y: [0, 0.42] },
    movil: { x: [0, 1], y: [0.45, 0.64] },
  };
  B.enlaceX = 'x';
  const C: Panel = {
    id: '3',
    titulo: `C · (β̂₁, β̂₂): MCO frente a ridge con k = ${fmt(p.k, 2)}`,
    tituloX: 'β̂₁',
    tituloY: 'β̂₂',
    rangoX: rango([...nMCO.map((x) => x.b1), ...nR.map((x) => x.b1)], 0.05),
    rangoY: rango([...nMCO.map((x) => x.b2), ...nR.map((x) => x.b2)], 0.05),
    dominio: { x: [0.54, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.38] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1350);

  curvaP(
    fig,
    A,
    ks,
    traza.map((t) => t.b1),
    'β̂₁ ridge',
    AZUL,
    'final',
    'β̂₁(k)',
  );
  curvaP(
    fig,
    A,
    ks,
    traza.map((t) => t.b2),
    'β̂₂ ridge',
    VERDE,
    'final',
    'β̂₂(k)',
  );
  discontinua(fig, () => curvaP(fig, A, [0, kmax], [q.b1, q.b1], 'Verdadero β₁', AZUL), 'dot');
  discontinua(fig, () => curvaP(fig, A, [0, kmax], [q.b2, q.b2], 'Verdadero β₂', VERDE), 'dot');
  const tk = ridge(m, p.k);
  equilibrioP(fig, A, p.k, tk.b1, 'β̂₁ con el k elegido', 'k', DORADO, { decX: 2, decY: 3 });

  const kk = ecm.map((e) => e.k);
  curvaP(
    fig,
    B,
    kk,
    ecm.map((e) => e.ecm),
    'ECM',
    DORADO,
    'final',
    'ECM',
  );
  curvaP(
    fig,
    B,
    kk,
    ecm.map((e) => e.sesgo2),
    'Sesgo²',
    ROJO,
    'final',
    'sesgo²',
  );
  curvaP(
    fig,
    B,
    kk,
    ecm.map((e) => e.varianza),
    'Varianza',
    MORADO,
    'final',
    'varianza',
  );
  equilibrioP(fig, B, p.k, ecmK[1].ecm, 'ECM con el k elegido', 'k', DORADO, { lecturas: false });

  nube(
    fig,
    C,
    nMCO.map((x) => x.b1),
    nMCO.map((x) => x.b2),
    'MCO (k = 0)',
    SUAVE,
    { marker: { size: 4, color: SUAVE, opacity: 0.45 } },
  );
  nube(
    fig,
    C,
    nR.map((x) => x.b1),
    nR.map((x) => x.b2),
    `Ridge (k = ${fmt(p.k, 2)})`,
    ROJO,
    { marker: { size: 4, color: ROJO, opacity: 0.55 } },
  );
  equilibrioP(fig, C, q.b1, q.b2, 'Verdadero (β₁, β₂)', 'β', DORADO, { lecturas: false });

  const iMin = ecm.reduce((b, e, i) => (e.ecm < ecm[b].ecm ? i : b), 0);
  const panel: Bloque[] = [
    lectura(
      'β̂₁: MCO frente a ridge (Monte Carlo)',
      tabla(
        [
          ['Sesgo²', num(ecmK[0].sesgo2, 5), num(ecmK[1].sesgo2, 5)],
          ['Varianza', num(ecmK[0].varianza, 5), num(ecmK[1].varianza, 5)],
          ['ECM', num(ecmK[0].ecm, 5), num(ecmK[1].ecm, 5)],
        ],
        ['', 'MCO (k = 0)', `Ridge (k = ${fmt(p.k, 2)})`],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `Ridge encoge los coeficientes hacia cero: introduce sesgo a cambio de menos varianza. Aquí el ECM mínimo de la rejilla está en k ≈ ${fmt(ecm[iMin].k, 2)}; ` +
          (ecmK[1].ecm < ecmK[0].ecm
            ? `con k = ${fmt(p.k, 2)} ridge gana a MCO.`
            : `con k = ${fmt(p.k, 2)} ridge ya no gana a MCO.`),
        'pequeno texto-suave',
      ),
      texto(
        'Maddala advierte que el k óptimo depende de los β verdaderos, que no se conocen: ridge no es una cura automática, y la traza que se estabiliza no garantiza menor ECM.',
        'pequeno texto-suave',
      ),
      refMaddala('cap. 7.5, «Solutions to the Multicollinearity Problem: Ridge Regression».'),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export function calcular(p: P): Simulacion {
  try {
    validarP(p);
    return p.enfoque === 'ridge' ? conRidge(p) : colinealidad(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 680,
  planteamientos: {
    param: 'enfoque',
    opciones: [
      {
        valor: 'colinealidad',
        titulo: 'Síntomas y medidas',
        resumen:
          'Regresores muy correlacionados: varianzas infladas (FIV), elipse de confianza alargada y t individuales bajas con F conjunta alta.',
      },
      {
        valor: 'ridge',
        titulo: 'Regresión ridge',
        resumen:
          'Una solución de Maddala 7.5: encoger los coeficientes con k > 0 cambia sesgo por varianza; el ECM muestra cuándo conviene.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso generador de datos: Y = β₀ + β₁X₁ + β₂X₂ + u',
      controles: [
        { id: 'b1', etiqueta: 'Efecto de X₁, β₁', tipo: 'slider', min: -2, max: 3, paso: 0.05 },
        { id: 'b2', etiqueta: 'Efecto de X₂, β₂', tipo: 'slider', min: -2, max: 3, paso: 0.05 },
        {
          id: 'rho',
          etiqueta: 'Correlación ρ entre X₁ y X₂',
          tipo: 'slider',
          min: -0.99,
          max: 0.99,
          paso: 0.01,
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
      titulo: 'Muestra y Monte Carlo',
      controles: [
        { id: 'n', etiqueta: 'Tamaño de muestra n', tipo: 'slider', min: 10, max: 300, paso: 1 },
        { id: 'R', etiqueta: 'Número de réplicas R', tipo: 'slider', min: 100, max: 400, paso: 50 },
        { id: 'semilla', etiqueta: 'Semilla', tipo: 'slider', min: 1, max: 100, paso: 1 },
      ],
    },
    {
      titulo: 'Inferencia',
      visibleSi: (p) => p['enfoque'] !== 'ridge',
      controles: [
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
      titulo: 'Ridge',
      visibleSi: (p) => p['enfoque'] === 'ridge',
      controles: [
        { id: 'k', etiqueta: 'Constante ridge k', tipo: 'slider', min: 0, max: 2, paso: 0.01 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
