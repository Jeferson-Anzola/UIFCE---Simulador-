/**
 * Macro 3 · Pantalla común de Ramsey-Cass-Koopmans (básico y con progreso técnico exógeno).
 *
 * Paneles: A · diagrama de fases (k̂, ĉ) con los loci k̂̇ = 0 y ĉ̇ = 0, la senda de silla, las flechas de
 * la dinámica y la regla de oro; B · k̂(t)/k̂* y ĉ(t)/ĉ*; C · tasa de ahorro e interés; D · ln(Y/L).
 * Dos escenarios: transición desde k̂₀ = (k̂₀/k̂*)·k̂*, o choque permanente no anticipado desde el
 * estado estacionario inicial (E₀ → salto de ĉ a E₁ → convergencia a E₂).
 */
import { Bloque, Figura, Params, Simulacion } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  MORADO,
  NARANJA,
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
import {
  ParamsRamsey,
  PuntoRamsey,
  ResRamsey,
  consumoSilla,
  cPunto,
  estadoEstacionario,
  kPunto,
  locusK,
  sendaSilla,
  transicion,
} from '../modelos/ramsey';
import {
  Choque,
  Panel,
  cadena,
  cambio,
  curvaP,
  equilibrioP,
  figuraPaneles,
  flecha,
} from '../../macro2/simuladores/_paneles';
import { pct, refSala } from './_comun';

export const DELTAS_RAMSEY = ['dA', 'drho', 'dn', 'dx'];

const num = (p: Params, k: string, def = 0): number => {
  const v = p[k];
  return v === undefined ? def : (v as number);
};

export function escenariosRamsey(p: Params): [ParamsRamsey, ParamsRamsey] {
  const b: ParamsRamsey = {
    A: num(p, 'A'),
    alpha: num(p, 'alpha'),
    delta: num(p, 'delta'),
    n: num(p, 'n'),
    rho: num(p, 'rho'),
    theta: num(p, 'theta'),
    x: num(p, 'x'),
  };
  if (p['escenario'] !== 'choque') return [b, { ...b }];
  return [
    b,
    {
      ...b,
      A: b.A + num(p, 'dA'),
      rho: b.rho + num(p, 'drho'),
      n: b.n + num(p, 'dn'),
      x: b.x + num(p, 'dx'),
    },
  ];
}

const hayChoque = (p: Params): boolean =>
  p['escenario'] === 'choque' && DELTAS_RAMSEY.some((d) => num(p, d) !== 0);

/** Horizonte: unas cinco vidas medias de la transición, redondeado a decenas. */
export const horizonteRamsey = (r: ResRamsey): number =>
  Math.min(300, Math.max(40, Math.ceil((5 * r.vidaMedia) / 10) * 10));

/** Capital inicial: k̂₀/k̂*·k̂* en transición; el estado estacionario inicial si hay choque. */
export function capitalInicialRamsey(p: Params, r0: ResRamsey): number {
  if (p['escenario'] === 'choque') return r0.k;
  const rel = num(p, 'k0rel', 1);
  if (!Number.isFinite(rel) || rel <= 0) throw new ErrorParametro('k₀/k* debe ser positivo.');
  return rel * r0.k;
}

const finito = (v: number): number | null => (Number.isFinite(v) ? v : null);

/** Flecha corta en la dirección (signo de k̇, signo de ċ) en un punto del diagrama de fases. */
function flechasFase(fig: Figura, P: Panel, q: ParamsRamsey, puntos: [number, number][]): void {
  const dx = (P.rangoX[1] - P.rangoX[0]) * 0.06;
  const dy = (P.rangoY[1] - P.rangoY[0]) * 0.07;
  for (const [k, c] of puntos) {
    if (!(k > 0 && c > 0 && c < P.rangoY[1] && k < P.rangoX[1])) continue;
    const sk = Math.sign(kPunto(q, k, c));
    const sc = Math.sign(cPunto(q, k, c));
    if (sk) flecha(fig, P, [k, c], [k + sk * dx, c], SUAVE);
    if (sc) flecha(fig, P, [k, c], [k, c + sc * dy], SUAVE);
  }
}

export interface OpcionesRamsey {
  simId: string;
  /** Con progreso técnico: rótulos en unidades eficientes y la SCE con pendiente x. */
  tecnologia: boolean;
  referencia: string;
}

export function calcularRamsey(p: Params, op: OpcionesRamsey): Simulacion {
  const [b, q] = escenariosRamsey(p);
  let r0: ResRamsey;
  let r1: ResRamsey;
  let kIni: number;
  try {
    r0 = estadoEstacionario(b);
    r1 = estadoEstacionario(q);
    kIni = capitalInicialRamsey(p, r0);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const choque = hayChoque(p);
  const sufijo = op.tecnologia ? ' por trabajador eficiente' : ' por trabajador';
  const hat = op.tecnologia ? '̂' : '';
  const kL = `k${hat}`;
  const cL = `c${hat}`;

  // ---------- Escalas
  const kmax = Math.max(
    Math.min(Math.max(r0.kOro, r1.kOro) * 1.15, Math.max(r0.k, r1.k) * 4),
    r0.k * 1.6,
    r1.k * 1.6,
    kIni * 1.25,
  );
  const ks = linspace(kmax / 300, kmax, 240);
  const cmax =
    Math.max(locusK(b, Math.min(r0.kOro, kmax)), locusK(q, Math.min(r1.kOro, kmax)), r0.c, r1.c) *
    1.25;
  const senda0 = choque ? sendaSilla(b, kmax / 300, kmax) : null;
  const senda1 = sendaSilla(q, Math.min(kmax / 300, kIni * 0.9), kmax);
  const c0 = consumoSilla(senda1, kIni) ?? r1.c;

  const T = horizonteRamsey(r1);
  const tr = transicion(q, kIni, T, 201, senda1);
  const t0 = choque ? -T / 8 : 0;
  // Tramo previo al choque: la economía está en su estado estacionario inicial.
  const previo: PuntoRamsey[] = choque
    ? [t0, 0].map((t) => ({
        t,
        k: r0.k,
        c: r0.c,
        y: r0.y,
        s: r0.s,
        r: r0.r,
        lnY: Math.log(r0.y) + b.x * t,
      }))
    : [];
  const serie = [...previo, ...tr];
  const ts = serie.map((s) => s.t);

  // ---------- Paneles
  const FASE: Panel = {
    id: '',
    titulo: `A · Diagrama de fases (${kL}, ${cL}) y senda de silla`,
    tituloX: `Capital${sufijo} ${kL}`,
    tituloY: `Consumo${sufijo} ${cL}`,
    rangoX: [0, kmax],
    rangoY: [0, cmax],
    dominio: { x: [0, 0.55], y: [0, 1] },
    movil: { x: [0, 1], y: [0.63, 1] },
  };
  const rel = serie.flatMap((s) => [s.k / r1.k, s.c / r1.c]);
  const relLo = Math.min(...rel, 1);
  const relHi = Math.max(...rel, 1);
  const pad = Math.max(0.05, (relHi - relLo) * 0.1);
  const TRA: Panel = {
    id: '2',
    titulo: `B · ${kL}(t)/${kL}* y ${cL}(t)/${cL}*: convergencia por la silla`,
    tituloX: '',
    tituloY: 'Relativo al estado estacionario',
    rangoX: [t0, T],
    rangoY: [relLo - pad, relHi + pad],
    dominio: { x: [0.65, 1], y: [0.72, 1] },
    movil: { x: [0, 1], y: [0.43, 0.57] },
    enlaceX: 'x4',
  };
  const tasas = serie.flatMap((s) => [s.s, s.r]);
  const tLo = Math.min(...tasas, 0);
  const tHi = Math.max(...tasas);
  const TAS: Panel = {
    id: '3',
    titulo: 'C · Tasa de ahorro s(t) y tipo de interés r(t)',
    tituloX: '',
    tituloY: 'Tasa',
    rangoX: [t0, T],
    rangoY: [tLo, tHi + (tHi - tLo) * 0.15 + 0.01],
    dominio: { x: [0.65, 1], y: [0.37, 0.63] },
    movil: { x: [0, 1], y: [0.22, 0.36] },
    enlaceX: 'x4',
  };
  const sce = (t: number) => Math.log(r1.y) + q.x * t;
  const lns = [...serie.map((s) => s.lnY), sce(t0), sce(T)];
  const lnLo = Math.min(...lns);
  const lnHi = Math.max(...lns);
  const lnPad = Math.max(0.05, (lnHi - lnLo) * 0.08);
  const LNY: Panel = {
    id: '4',
    titulo: 'D · ln(Y/L): producto por persona',
    tituloX: 'Tiempo t',
    tituloY: 'ln (Y/L)',
    rangoX: [t0, T],
    rangoY: [lnLo - lnPad, lnHi + lnPad],
    dominio: { x: [0.65, 1], y: [0, 0.27] },
    movil: { x: [0, 1], y: [0, 0.15] },
  };
  const fig = figuraPaneles(op.simId, [FASE, TRA, TAS, LNY], 1500);
  fig.layout.xaxis2.showticklabels = false;
  fig.layout.xaxis3.showticklabels = false;

  // ---------- Panel A: fases
  const tope = (v: number) => (v >= 0 && v <= cmax * 1.5 ? v : null);
  const kCambia = choque && (b.A !== q.A || b.n !== q.n || b.x !== q.x);
  if (kCambia)
    curvaP(
      fig,
      FASE,
      ks,
      ks.map((k) => tope(locusK(b, k))),
      `${kL}̇ = 0`,
      ROJO,
      'inicial',
      `${kL}̇=0₀`,
    );
  curvaP(
    fig,
    FASE,
    ks,
    ks.map((k) => tope(locusK(q, k))),
    `${kL}̇ = 0`,
    ROJO,
    'final',
    `${kL}̇ = 0`,
  );
  if (choque && r0.k !== r1.k)
    curvaP(fig, FASE, [r0.k, r0.k], [0, cmax], `${cL}̇ = 0`, AZUL, 'inicial', `${cL}̇=0₀`);
  curvaP(fig, FASE, [r1.k, r1.k], [0, cmax], `${cL}̇ = 0`, AZUL, 'final', `${cL}̇ = 0`);
  const trazaSenda = (s: typeof senda1) => {
    const xs: (number | null)[] = [];
    const ys: (number | null)[] = [];
    s.k.forEach((k, i) => {
      if (k <= kmax && s.c[i] <= cmax * 1.5) {
        xs.push(finito(k));
        ys.push(finito(s.c[i]));
      }
    });
    return [xs, ys] as const;
  };
  if (senda0) {
    const [x0, y0] = trazaSenda(senda0);
    curvaP(fig, FASE, x0, y0, 'Senda de silla', DORADO, 'inicial', 'silla₀');
  }
  const [x1, y1] = trazaSenda(senda1);
  curvaP(fig, FASE, x1, y1, 'Senda de silla', DORADO, 'final', 'senda de silla');
  // Regla de oro sobre el locus k̇ = 0.
  if (r1.kOro <= kmax)
    equilibrioP(fig, FASE, r1.kOro, r1.cOro, 'Regla de oro (máximo de k̇ = 0)', 'oro', NARANJA, {
      simbolo: 'star',
      lecturas: false,
      posicion: 'top center',
    });
  flechasFase(fig, FASE, q, [
    [r1.k * 0.45, locusK(q, r1.k * 0.45) * 0.45],
    [r1.k * 0.45, Math.min(locusK(q, r1.k * 0.45) + cmax * 0.3, cmax * 0.9)],
    [r1.k + (kmax - r1.k) * 0.55, locusK(q, r1.k + (kmax - r1.k) * 0.55) * 0.5],
    [
      r1.k + (kmax - r1.k) * 0.55,
      Math.min(locusK(q, r1.k + (kmax - r1.k) * 0.55) + cmax * 0.25, cmax * 0.92),
    ],
  ]);
  const dec = { decX: 2, decY: 3 };
  if (choque) {
    equilibrioP(fig, FASE, r0.k, r0.c, 'Estado estacionario inicial', 'E₀', SUAVE, {
      ...dec,
      lecturas: false,
    });
    equilibrioP(
      fig,
      FASE,
      r0.k,
      c0,
      `Salto del consumo a la nueva silla (${kL} no salta)`,
      'E₁',
      VERDE,
      {
        ...dec,
        simbolo: 'square',
        lecturas: false,
        posicion: 'bottom right',
      },
    );
    flecha(fig, FASE, [r0.k, r0.c], [r0.k, c0], VERDE);
  } else if (Math.abs(kIni - r1.k) > 1e-9 * r1.k)
    equilibrioP(fig, FASE, kIni, c0, `Punto de partida: ${cL}₀ sobre la silla`, 'E₀', VERDE, {
      ...dec,
      simbolo: 'square',
      lecturas: false,
      posicion: 'bottom right',
    });
  const mitad = tr[Math.floor(tr.length / 6)];
  flecha(fig, FASE, [kIni, c0], [mitad.k, mitad.c], DORADO);
  equilibrioP(fig, FASE, r1.k, r1.c, 'Estado estacionario', choque ? 'E₂' : 'E*', DORADO, {
    ...dec,
    simbolo: 'diamond',
  });

  // ---------- Panel B: trayectorias relativas
  curvaP(fig, TRA, [t0, T], [1, 1], 'Estado estacionario final', SUAVE, 'intermedio');
  curvaP(
    fig,
    TRA,
    ts,
    serie.map((s) => finito(s.k / r1.k)),
    `${kL}(t)/${kL}*`,
    AZUL,
    'final',
    `${kL}/${kL}*`,
  );
  curvaP(
    fig,
    TRA,
    ts,
    serie.map((s) => finito(s.c / r1.c)),
    `${cL}(t)/${cL}*`,
    MORADO,
    'final',
    `${cL}/${cL}*`,
  );

  // ---------- Panel C: ahorro e interés
  curvaP(
    fig,
    TAS,
    ts,
    serie.map((s) => finito(s.s)),
    'Tasa de ahorro s(t)',
    VERDE,
    'final',
    's(t)',
  );
  curvaP(
    fig,
    TAS,
    ts,
    serie.map((s) => finito(s.r)),
    'Tipo de interés r(t)',
    ROJO,
    'final',
    'r(t)',
  );
  curvaP(fig, TAS, [t0, T], [r1.r, r1.r], `r* = ρ + θx = ${fmt(r1.r, 4)}`, ROJO, 'intermedio');

  // ---------- Panel D: ln(Y/L)
  curvaP(
    fig,
    LNY,
    [t0, T],
    [sce(t0), sce(T)],
    'Senda de crecimiento equilibrado',
    SUAVE,
    'intermedio',
    op.tecnologia ? `pendiente x = ${fmt(q.x, 3)}` : 'y*',
  );
  curvaP(
    fig,
    LNY,
    ts,
    serie.map((s) => finito(s.lnY)),
    'ln(Y/L)',
    AZUL,
    'final',
    'ln(Y/L)',
  );

  // ---------- Lecturas
  const sIni = tr[0].s;
  const sFin = tr[tr.length - 1].s;
  const regla = 1 / q.theta;
  const lecturas: Bloque[] = [
    texto(
      `Regla de oro modificada: f′(${kL}*) = δ + ρ + θx, así que ${kL}* = ${fmt(r1.k, 3)} < ${kL} oro = ${fmt(r1.kOro, 3)}. ` +
        `Los hogares descuentan el futuro (ρ − n − (1 − θ)x = ${fmt(r1.margen, 4)} > 0) y no les conviene acumular hasta la regla de oro: no hay ineficiencia dinámica.`,
      'pequeno texto-suave',
    ),
    texto(
      `La senda de silla es la única que cumple a la vez la ecuación de Euler y la condición de transversalidad: ` +
        `el consumo «salta» a ella y luego ${kL} y ${cL} convergen juntos a una velocidad λ = ${fmt(-r1.lambda, 4)} (vida media ${fmt(r1.vidaMedia, 1)} períodos).`,
      'pequeno texto-suave',
    ),
    texto(
      Math.abs(sFin - sIni) < 1e-4
        ? `La tasa de ahorro es constante en la transición (s* = ${fmt(r1.s, 3)} = 1/θ): Ramsey reproduce a Solow.`
        : `La tasa de ahorro no es constante como en Solow: va de ${fmt(sIni, 3)} a s* = ${fmt(r1.s, 3)}. ` +
            `Regla: si s* ${r1.s > regla ? '>' : '<'} 1/θ = ${fmt(regla, 3)}, la tasa de ahorro ${r1.s > regla === kIni < r1.k ? 'sube' : 'baja'} mientras ${kL} ${kIni < r1.k ? 'crece' : 'decrece'} hacia ${kL}*.`,
      'pequeno texto-suave',
    ),
  ];
  if (op.tecnologia)
    lecturas.push(
      texto(
        `En la senda de crecimiento equilibrado ${kL}, ${cL} e ŷ son constantes y las variables por persona crecen a x = ${pct(q.x)}: ` +
          `el crecimiento de largo plazo es exógeno. Un x mayor eleva r* = ρ + θx y reduce ${kL}*.`,
        'pequeno texto-suave',
      ),
    );
  const bloques: Bloque[] = [];
  if (choque) bloques.push(cadenaRamsey(p, r0, r1, c0, kL, cL));
  bloques.push(
    lectura(
      'Estado estacionario',
      tabla(
        [
          [`Capital ${kL}*`, fmt(r0.k, 3), fmt(r1.k, 3)],
          [`Consumo ${cL}*`, fmt(r0.c, 3), fmt(r1.c, 3)],
          [op.tecnologia ? 'Producto ŷ*' : 'Producto y*', fmt(r0.y, 3), fmt(r1.y, 3)],
          ['Tipo de interés r* = ρ + θx', fmt(r0.r, 4), fmt(r1.r, 4)],
          ['Tasa de ahorro s*', fmt(r0.s, 3), fmt(r1.s, 3)],
          [`Regla de oro ${kL} oro`, fmt(r0.kOro, 3), fmt(r1.kOro, 3)],
          ['Velocidad de convergencia λ', fmt(-r0.lambda, 4), fmt(-r1.lambda, 4)],
        ].map((f) => (choque ? f : [f[0], f[2]])),
        choque ? ['', 'Antes', 'Después'] : ['', 'Valor'],
      ),
    ),
    lectura(
      'Transición',
      tabla(
        [
          [`${kL}₀`, fmt(kIni, 3)],
          [`${cL}₀ sobre la silla`, fmt(c0, 3)],
          ['Ahorro inicial s(0)', fmt(sIni, 3)],
          ['Interés inicial r(0)', fmt(tr[0].r, 4)],
        ],
        ['', 'Valor'],
      ),
    ),
    lectura('Lectura', ...lecturas, refSala(op.referencia)),
  );
  return { fig, panel: [resultados(bloques)] };
}

export function cadenaRamsey(
  p: Params,
  r0: ResRamsey,
  r1: ResRamsey,
  c0: number,
  kL: string,
  cL: string,
): Bloque {
  const partes: string[] = [];
  if (num(p, 'dA') !== 0) partes.push(`ΔA = ${fmt(num(p, 'dA'), 2)}`);
  if (num(p, 'drho') !== 0) partes.push(`Δρ = ${fmt(num(p, 'drho'), 3)}`);
  if (num(p, 'dn') !== 0) partes.push(`Δn = ${fmt(num(p, 'dn'), 3)}`);
  if (num(p, 'dx') !== 0) partes.push(`Δx = ${fmt(num(p, 'dx'), 3)}`);
  const salto = c0 - r0.c;
  return cadena(
    `Choque permanente no anticipado: ${partes.join(', ')}.`,
    `En t = 0 ${kL} no puede cambiar, pero el consumo salta a la nueva senda de silla: ${cL} ${cambio(r0.c, c0, 3)}` +
      (Math.abs(salto) < 1e-9
        ? '.'
        : salto < 0
          ? ' (los hogares ahorran más).'
          : ' (los hogares consumen más).'),
    `Luego ${kL} y ${cL} viajan por la silla hasta E₂: ${kL}* ${cambio(r0.k, r1.k, 3)}, ${cL}* ${cambio(r0.c, r1.c, 3)}.`,
    'Largo plazo: efecto nivel. La tasa de crecimiento por persona vuelve a x; solo cambia la posición de la senda.',
  );
}

/** Botones de choque comunes. */
export const choquesRamsey = (tecnologia: boolean): Choque[] => [
  { valor: 'ninguno', etiqueta: 'Sin choque', cambios: {} },
  { valor: 'paciencia', etiqueta: 'Hogares más pacientes (Δρ = −0.01)', cambios: { drho: -0.01 } },
  { valor: 'productividad', etiqueta: '+ Productividad (ΔA = +0.2)', cambios: { dA: 0.2 } },
  tecnologia
    ? { valor: 'progreso', etiqueta: '+ Progreso técnico (Δx = +0.01)', cambios: { dx: 0.01 } }
    : {
        valor: 'poblacion',
        etiqueta: '+ Crecimiento de la población (Δn = +0.01)',
        cambios: { dn: 0.01 },
      },
];

/** Planteamientos comunes: transición o choque. */
export const PLANTEAMIENTOS_RAMSEY = {
  param: 'escenario',
  opciones: [
    {
      valor: 'transicion',
      titulo: 'Transición desde k₀',
      resumen: 'La economía parte con poco (o mucho) capital y converge por la senda de silla.',
    },
    {
      valor: 'choque',
      titulo: 'Choque permanente',
      resumen:
        'Desde el estado estacionario, un cambio no anticipado: el consumo salta y la economía se ajusta.',
    },
  ],
};
