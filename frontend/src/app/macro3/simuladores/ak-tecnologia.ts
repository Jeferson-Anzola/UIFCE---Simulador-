import { Bloque, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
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
import { ParamsAKOptimo, ResAKOptimo, resolver } from '../modelos/akOptimo';
import {
  Choque,
  Panel,
  alCambiarChoques,
  cadena,
  cambio,
  curvaP,
  equilibrioP,
  figuraPaneles,
  flecha,
  grupoChoques,
} from '../../macro2/simuladores/_paneles';
import { pct, refSala } from './_comun';

const SIM_ID = 'm3-ak-tecnologia';
// Ã = 0.12, δ = 0.03 ⇒ r = 0.09; con ρ = 0.03 y θ = 2: γ = 3 %; c/k = 0.12 − 0.03 − 0.01 − 0.03 = 0.05.
const DEF = {
  modelo: 'ak' as string,
  A: 0.12,
  alpha: 0.3,
  delta: 0.03,
  n: 0.01,
  rho: 0.03,
  theta: 2,
  tau: 0,
  choque: 'ninguno' as string,
  dA: 0,
  drho: 0,
  dtheta: 0,
  dtau: 0,
};
type P = typeof DEF;
const T = 50;
const K0 = 1;

export const CHOQUES: Choque[] = [
  { valor: 'ninguno', etiqueta: 'Sin choque', cambios: {} },
  {
    valor: 'impuesto',
    etiqueta: 'Impuesto a la renta del capital (Δτ = +0.25)',
    cambios: { dtau: 0.25 },
  },
  { valor: 'paciencia', etiqueta: 'Hogares más pacientes (Δρ = −0.01)', cambios: { drho: -0.01 } },
  { valor: 'productividad', etiqueta: '+ Productividad (ΔA = +0.02)', cambios: { dA: 0.02 } },
  {
    valor: 'suavizar',
    etiqueta: 'Más deseo de suavizar el consumo (Δθ = +1)',
    cambios: { dtheta: 1 },
  },
];
const DELTAS = ['dA', 'drho', 'dtheta', 'dtau'];

export function escenarios(p: P): [ParamsAKOptimo, ParamsAKOptimo] {
  const b: ParamsAKOptimo = {
    A: p.A,
    alpha: p.alpha,
    delta: p.delta,
    n: p.n,
    rho: p.rho,
    theta: p.theta,
    tau: p.tau,
    modelo: p.modelo,
  };
  return [
    b,
    { ...b, A: p.A + p.dA, rho: p.rho + p.drho, theta: p.theta + p.dtheta, tau: p.tau + p.dtau },
  ];
}

export function calcular(p: P): Simulacion {
  const [b, q] = escenarios(p);
  let r0: ResAKOptimo;
  let r1: ResAKOptimo;
  try {
    r0 = resolver(b);
    r1 = resolver(q);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const choque = DELTAS.some((d) => (p as unknown as Record<string, number>)[d] !== 0);
  const kmax = 2.5;
  const pend = r1.At - q.delta - q.n;
  const cTop = Math.max(pend, r0.At - b.delta - b.n) * kmax * 1.08;

  const FASE: Panel = {
    id: '',
    titulo: 'A · Plano (k, c): la senda óptima es un rayo',
    tituloX: 'Capital por trabajador k',
    tituloY: 'Consumo por trabajador c',
    rangoX: [0, kmax],
    rangoY: [0, Math.max(cTop, 0.01)],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const gmin = Math.min(-0.02, r0.gamma, r1.gamma, r0.gammaPlan, r1.gammaPlan) - 0.01;
  const gmax = Math.max(0.06, r0.gamma, r1.gamma, r0.gammaPlan, r1.gammaPlan) + 0.02;
  const rMax =
    Math.max(q.rho + q.theta * gmax, b.rho + b.theta * gmax, r1.At - q.delta, r0.At - b.delta) *
    1.1;
  const EUL: Panel = {
    id: '2',
    titulo: 'B · Euler r = ρ + θ·γ frente al rendimiento del capital',
    tituloX: 'Tasa de crecimiento γ',
    tituloY: 'Tipo de interés r',
    rangoX: [gmin, gmax],
    rangoY: [0, rMax],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const ts = Array.from({ length: 51 }, (_, i) => (T * i) / 50);
  const lnk = (r: ResAKOptimo) => ts.map((t) => Math.log(K0) + r.gamma * t);
  const lnc = (r: ResAKOptimo) => ts.map((t) => Math.log(r.cK * K0) + r.gamma * t);
  const todos = [...lnk(r0), ...lnk(r1), ...lnc(r0), ...lnc(r1)];
  const lo = Math.min(...todos);
  const hi = Math.max(...todos);
  const TRA: Panel = {
    id: '3',
    titulo: 'C · ln k(t) y ln c(t): crecen a la misma tasa desde el inicio',
    tituloX: 'Tiempo t',
    tituloY: 'Logaritmo',
    rangoX: [0, T],
    rangoY: [lo - 0.1 * (hi - lo + 0.2), hi + 0.1 * (hi - lo + 0.2)],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [FASE, EUL, TRA], 1150);

  // ---------- Panel A: fase
  const cambiaKdot = r1.At - q.delta - q.n !== r0.At - b.delta - b.n;
  if (choque && cambiaKdot)
    curvaP(
      fig,
      FASE,
      [0, kmax],
      [0, (r0.At - b.delta - b.n) * kmax],
      'k̇ = 0: c = (Ã − δ − n)·k',
      ROJO,
      'inicial',
      'k̇=0₀',
    );
  curvaP(
    fig,
    FASE,
    [0, kmax],
    [0, pend * kmax],
    'k̇ = 0: c = (Ã − δ − n)·k',
    ROJO,
    'final',
    'k̇ = 0',
  );
  if (choque)
    curvaP(
      fig,
      FASE,
      [0, kmax],
      [0, r0.cK * kmax],
      'Senda óptima c = (c/k)·k',
      DORADO,
      'inicial',
      'senda₀',
    );
  curvaP(
    fig,
    FASE,
    [0, kmax],
    [0, r1.cK * kmax],
    'Senda óptima c = (c/k)·k',
    DORADO,
    'final',
    'senda óptima',
  );
  const op = { decX: 2, decY: 4 };
  if (choque) {
    equilibrioP(fig, FASE, K0, r0.cK * K0, 'Antes del choque', 'E₀', SUAVE, {
      ...op,
      lecturas: false,
    });
    equilibrioP(
      fig,
      FASE,
      K0,
      r1.cK * K0,
      'Salto del consumo al nuevo rayo (k no cambia)',
      'E₁',
      VERDE,
      { ...op, simbolo: 'square' },
    );
    flecha(fig, FASE, [K0, r0.cK * K0], [K0, r1.cK * K0], VERDE);
  } else
    equilibrioP(fig, FASE, K0, r1.cK * K0, 'Punto de partida (k₀ = 1)', 'E', DORADO, {
      ...op,
      simbolo: 'diamond',
    });
  // La economía se mueve por el rayo hacia afuera si γ > 0.
  const kF = Math.min(kmax * 0.95, K0 * Math.exp(r1.gamma * 20));
  if (Math.abs(r1.gamma) > 1e-6) flecha(fig, FASE, [K0, r1.cK * K0], [kF, r1.cK * kF], DORADO);

  // ---------- Panel B: Euler
  const gs = [gmin, gmax];
  if (choque && (b.rho !== q.rho || b.theta !== q.theta))
    curvaP(
      fig,
      EUL,
      gs,
      gs.map((g) => b.rho + b.theta * g),
      'Euler r = ρ + θγ',
      AZUL,
      'inicial',
      'Euler₀',
    );
  curvaP(
    fig,
    EUL,
    gs,
    gs.map((g) => q.rho + q.theta * g),
    'Euler r = ρ + θγ',
    AZUL,
    'final',
    'Euler',
  );
  if (choque && r0.r !== r1.r)
    curvaP(
      fig,
      EUL,
      gs,
      [r0.r, r0.r],
      'Rendimiento privado (1 − τ)(Ã − δ)',
      VERDE,
      'inicial',
      'r₀',
    );
  curvaP(
    fig,
    EUL,
    gs,
    [r1.r, r1.r],
    'Rendimiento privado (1 − τ)(Ã − δ)',
    VERDE,
    'final',
    'r privado',
  );
  if (q.tau > 0) {
    const rs = r1.At - q.delta;
    curvaP(fig, EUL, gs, [rs, rs], 'Rendimiento social Ã − δ', NARANJA, 'intermedio', 'r social');
    equilibrioP(fig, EUL, r1.gammaPlan, rs, 'Planificador (sin impuesto)', 'γ*', NARANJA, {
      decX: 4,
      decY: 4,
      simbolo: 'star',
      lecturas: false,
    });
  }
  if (choque)
    equilibrioP(fig, EUL, r0.gamma, r0.r, 'Crecimiento inicial', 'γ₀', SUAVE, {
      decX: 4,
      decY: 4,
      lecturas: false,
    });
  equilibrioP(
    fig,
    EUL,
    r1.gamma,
    r1.r,
    choque ? 'Nuevo crecimiento' : 'Crecimiento de equilibrio',
    choque ? 'γ₁' : 'γ',
    DORADO,
    {
      decX: 4,
      decY: 4,
      simbolo: 'diamond',
    },
  );

  // ---------- Panel C: trayectorias
  if (choque) {
    curvaP(fig, TRA, ts, lnk(r0), 'ln k sin choque', SUAVE, 'inicial');
    curvaP(fig, TRA, ts, lnc(r0), 'ln c sin choque', SUAVE, 'inicial');
  }
  curvaP(fig, TRA, ts, lnk(r1), 'ln k(t) (y ln y = ln Ã + ln k)', AZUL, 'final', 'ln k');
  curvaP(fig, TRA, ts, lnc(r1), 'ln c(t)', MORADO, 'final', 'ln c');

  const lecturas: Bloque[] = [
    texto(
      `Con tecnología AK el producto marginal del capital es constante (Ã = ${fmt(r1.At, 4)}): no hay rendimientos decrecientes que frenen la acumulación, ` +
        `así que la economía crece a γ = (r − ρ)/θ = ${pct(r1.gamma)} desde el primer día, sin transición.`,
      'pequeno texto-suave',
    ),
    texto(
      q.tau > 0
        ? `El impuesto τ = ${fmt(q.tau, 2)} baja el rendimiento privado a ${fmt(r1.r, 4)} y el crecimiento a ${pct(r1.gamma)}; sin él sería ${pct(r1.gammaPlan)}. En AK la política fiscal afecta el crecimiento de largo plazo.`
        : `Sin distorsiones el mercado coincide con el planificador: no hay externalidades (contrasta con Romer 1986).`,
      'pequeno texto-suave',
    ),
    texto(
      `La tasa de ahorro que eligen los hogares es constante, s = (γ + δ + n)/Ã = ${fmt(r1.s, 3)}; el modelo de Solow-AK es el caso particular con esa s.`,
      'pequeno texto-suave',
    ),
  ];
  if (q.modelo === 'humano')
    lecturas.push(
      texto(
        `Capital humano: con H/K = (1 − α)/α = ${fmt(r1.hK ?? NaN, 3)} los dos capitales rinden lo mismo y Y = A·K^α·H^(1−α) = Ã·(K + H): vuelve a ser AK.`,
        'pequeno texto-suave',
      ),
    );
  const bloques: Bloque[] = [];
  if (choque) bloques.push(cadenaAK(p, r0, r1));
  bloques.push(
    lectura(
      'Solución',
      tabla(
        [
          ['Productividad efectiva Ã', r0.At, r1.At],
          ['Rendimiento privado r', r0.r, r1.r],
          ['Crecimiento γ', r0.gamma, r1.gamma],
          ['Crecimiento del planificador γ*', r0.gammaPlan, r1.gammaPlan],
          ['Consumo por unidad de capital c/k', r0.cK, r1.cK],
          ['Tasa de ahorro s', r0.s, r1.s],
        ],
        ['', choque ? 'Antes' : 'Valor', choque ? 'Después' : ''],
      ),
    ),
    lectura(
      'Lectura',
      ...lecturas,
      refSala(
        'cap. 5 (modelo AK con familias productoras, mercado y planificador; 5.7, capital humano); Aghion y Howitt (2009), sección 2.3.',
      ),
    ),
  );
  return { fig, panel: [resultados(bloques)] };
}

export function cadenaAK(p: P, r0: ResAKOptimo, r1: ResAKOptimo): Bloque {
  const partes: string[] = [];
  if (p.dA !== 0) partes.push(`ΔA = ${fmt(p.dA, 3)}`);
  if (p.drho !== 0) partes.push(`Δρ = ${fmt(p.drho, 3)}`);
  if (p.dtheta !== 0) partes.push(`Δθ = ${fmt(p.dtheta, 2)}`);
  if (p.dtau !== 0) partes.push(`Δτ = ${fmt(p.dtau, 2)}`);
  return cadena(
    `Choque: ${partes.join(', ')}.`,
    `El consumo salta de inmediato al nuevo rayo (c/k ${cambio(r0.cK, r1.cK, 4)}); k no puede saltar.`,
    `Crecimiento γ ${cambio(r0.gamma, r1.gamma, 4)}; ahorro s ${cambio(r0.s, r1.s, 3)}.`,
    'Largo plazo: es un efecto de tasa, no de nivel. A diferencia de Solow o Ramsey, el cambio en el crecimiento es permanente.',
  );
}

const choquesAlCambiar = alCambiarChoques(CHOQUES, DELTAS);

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'modelo',
    opciones: [
      {
        valor: 'ak',
        titulo: 'Un solo capital: y = A·k',
        resumen:
          'Ramsey con tecnología AK: los hogares eligen ahorrar y el crecimiento sale de sus preferencias.',
      },
      {
        valor: 'humano',
        titulo: 'Capital físico y humano: Y = A·Kᵅ·H¹⁻ᵅ',
        resumen:
          'Dos capitales acumulables: con la proporción óptima H/K la economía vuelve a ser AK (Rebelo, 1991).',
      },
    ],
  },
  grupos: [
    grupoChoques(CHOQUES),
    {
      titulo: 'Tecnología',
      controles: [
        { id: 'A', etiqueta: 'Productividad A', tipo: 'slider', min: 0.05, max: 0.4, paso: 0.005 },
        { id: 'delta', etiqueta: 'Depreciación δ', tipo: 'slider', min: 0, max: 0.1, paso: 0.005 },
        {
          id: 'n',
          etiqueta: 'Crecimiento de la población n',
          tipo: 'slider',
          min: 0,
          max: 0.04,
          paso: 0.005,
        },
      ],
    },
    {
      titulo: 'Capital humano',
      visibleSi: (p) => p['modelo'] === 'humano',
      controles: [
        {
          id: 'alpha',
          etiqueta: 'Participación del capital físico α',
          tipo: 'slider',
          min: 0.1,
          max: 0.9,
          paso: 0.05,
        },
      ],
    },
    {
      titulo: 'Preferencias y política',
      controles: [
        {
          id: 'rho',
          etiqueta: 'Tasa de descuento ρ',
          tipo: 'slider',
          min: 0.005,
          max: 0.1,
          paso: 0.005,
        },
        {
          id: 'theta',
          etiqueta: 'Aversión a la desigualdad intertemporal θ (1/θ = elasticidad de sustitución)',
          tipo: 'slider',
          min: 0.5,
          max: 5,
          paso: 0.1,
        },
        {
          id: 'tau',
          etiqueta: 'Impuesto a la renta del capital τ',
          tipo: 'slider',
          min: 0,
          max: 0.6,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Tamaño del choque',
      controles: [
        { id: 'dA', etiqueta: 'ΔA', tipo: 'slider', min: -0.04, max: 0.08, paso: 0.005 },
        { id: 'drho', etiqueta: 'Δρ', tipo: 'slider', min: -0.02, max: 0.04, paso: 0.005 },
        { id: 'dtheta', etiqueta: 'Δθ', tipo: 'slider', min: -1, max: 3, paso: 0.1 },
        { id: 'dtau', etiqueta: 'Δτ', tipo: 'slider', min: -0.3, max: 0.6, paso: 0.01 },
      ],
    },
  ],
  alCambiar: (anterior: Params, nuevo: Params) => {
    // Al pasar a capital humano se ajusta A para que Ã quede parecido y la comparación tenga sentido.
    if (nuevo['modelo'] !== anterior['modelo'])
      return { A: nuevo['modelo'] === 'humano' ? 0.22 : 0.12 };
    return choquesAlCambiar(anterior, nuevo);
  },
  calcular: (p: Params) => calcular(p as unknown as P),
};
