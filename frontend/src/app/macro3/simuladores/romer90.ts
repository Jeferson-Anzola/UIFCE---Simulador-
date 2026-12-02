/**
 * Macro 3 · Variedad de productos con I+D: Romer (1990) y su versión «de laboratorio»
 * (Sala-i-Martin, cap. 9; Aghion y Howitt, 2009, sección 3.2). Panel A: Euler frente a arbitraje y
 * rendimiento social; panel B: efecto escala; panel C: sendas de consumo de mercado y planificador.
 */
import { Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  NARANJA,
  VERDE,
  aviso,
  figuraVacia,
  lectura,
  resultados,
  tabla,
  texto,
} from '../../core/tema';
import {
  ParamsRomer90,
  ResRomer90,
  arbitraje,
  rendimientoSocial,
  resolver,
} from '../modelos/romer90';
import { Panel, curvaP, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { pct, refSala } from './_comun';

const SIM_ID = 'm3-romer90';
/** λ por defecto de cada versión: trabajo da g = 2 % y g* = 8 %; laboratorio da g = 2 % y g* = 14 %. */
export const LAMBDA_DEF: Record<string, number> = { trabajo: 0.01, equipo: 0.064 };
// Trabajo: r = α·λ·L₁ = 0.5·0.01·8 = 0.04 = ρ + θg con g = 2 % (L₂ = 2 de 10 investigan).
const DEF = {
  modelo: 'trabajo' as string,
  alpha: 0.5,
  lambda: 0.01,
  L: 10,
  rho: 0.02,
  theta: 1,
  politica: 'ninguna' as string,
  sI: 0,
};
type P = typeof DEF;
const T = 60;

export const params = (p: P): ParamsRomer90 => ({ ...p });

/**
 * Consumo por variedad C/M al inicio (M₀ = 1): en «trabajo» C = Y − X; en el laboratorio también se
 * descuenta el gasto en I+D, R = Ṁ/λ = g·M/λ. Devuelve null si no es positivo.
 */
export function consumoInicial(q: ParamsRomer90, r: ResRomer90, plan: boolean): number | null {
  const pib = Math.exp(plan ? r.nivelPlan : r.nivel);
  const c = q.modelo === 'equipo' ? pib - (plan ? r.gPlan : r.g) / q.lambda : pib;
  return c > 0 ? c : null;
}

export function calcular(p: P): Simulacion {
  const q = params(p);
  const q0: ParamsRomer90 = { ...q, politica: 'ninguna', sI: 0 };
  let r: ResRomer90;
  let r0: ResRomer90;
  try {
    r = resolver(q);
    r0 = resolver(q0);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const trabajo = q.modelo === 'trabajo';
  const conPolitica = q.politica !== 'ninguna';
  const social = rendimientoSocial(q);

  // ---------------- Panel A: (g, r)
  const techoG = trabajo ? q.lambda * q.L : Infinity;
  const gmax = Math.min(techoG, Math.max(r.gPlan, r.g, 0.02) * 1.35 + 0.01);
  const gs = linspace(0, gmax, 81);
  const arb = gs.map((g) => arbitraje(q, g));
  const arb0 = gs.map((g) => arbitraje(q0, g));
  const rmax = Math.max(q.rho + q.theta * gmax, social, r.r, Math.min(arb[0], social * 2)) * 1.1;
  const EUL: Panel = {
    id: '',
    titulo: trabajo
      ? 'A · Euler r = ρ + θg frente al arbitraje de la I+D'
      : 'A · Euler r = ρ + θg frente al rendimiento del laboratorio',
    tituloX: 'Tasa de crecimiento g',
    tituloY: 'Tipo de interés r',
    rangoX: [0, gmax],
    rangoY: [0, rmax],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };

  // ---------------- Panel B: efecto escala
  const Ls = linspace(Math.max(0.5, q.L / 10), q.L * 2, 60);
  const escala = Ls.map((L) => {
    try {
      const x = resolver({ ...q, L });
      return { g: x.g, gp: x.gPlan };
    } catch (e) {
      if (e instanceof ErrorParametro) return { g: null, gp: null };
      throw e;
    }
  });
  const vals = escala.flatMap((x) => [x.g, x.gp]).filter((v): v is number => v !== null);
  const ESC: Panel = {
    id: '2',
    titulo: 'B · Efecto escala: g según la población L',
    tituloX: 'Población L',
    tituloY: 'g',
    rangoX: [0, Ls[Ls.length - 1]],
    rangoY: [0, Math.max(...vals, 0.02) * 1.1],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };

  // ---------------- Panel C: ln C(t) con M₀ = 1
  const ts = Array.from({ length: 61 }, (_, i) => (T * i) / 60);
  const ruta = (c: number | null, g: number) =>
    ts.map((t) => (c === null ? null : Math.log(c) + g * t));
  const cM = consumoInicial(q, r, false);
  const cP = consumoInicial(q, r, true);
  const c0 = consumoInicial(q0, r0, false);
  const lnM = ruta(cM, r.g);
  const lnP = ruta(cP, r.gPlan);
  const ln0 = ruta(c0, r0.g);
  const todos = [...lnM, ...lnP, ...(conPolitica ? ln0 : [])].filter(
    (v): v is number => v !== null,
  );
  const lo = todos.length ? Math.min(...todos) : 0;
  const hi = todos.length ? Math.max(...todos) : 1;
  const TRA: Panel = {
    id: '3',
    titulo: 'C · ln C(t): mercado frente a planificador',
    tituloX: 'Tiempo t',
    tituloY: 'ln C',
    rangoX: [0, T],
    rangoY: [lo - 0.08 * (hi - lo + 0.1), hi + 0.08 * (hi - lo + 0.1)],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [EUL, ESC, TRA], 1150);

  const gg = [0, gmax];
  curvaP(
    fig,
    EUL,
    gg,
    gg.map((g) => q.rho + q.theta * g),
    'Euler r = ρ + θg',
    AZUL,
    'final',
    'Euler',
  );
  if (conPolitica)
    curvaP(fig, EUL, gs, arb0, 'Rendimiento privado sin política', VERDE, 'inicial', 'privado₀');
  curvaP(
    fig,
    EUL,
    gs,
    arb,
    trabajo
      ? 'Rendimiento privado de la I+D: k·λ·(L − g/λ)/(1 − s_I)'
      : 'Rendimiento privado del laboratorio: λπ/(1 − s_I)',
    VERDE,
    'final',
    'privado',
  );
  curvaP(
    fig,
    EUL,
    gg,
    [social, social],
    trabajo ? 'Rendimiento social λL' : 'Rendimiento social λΨ',
    NARANJA,
    'final',
    'social',
  );
  equilibrioP(fig, EUL, r.gPlan, r.rPlan, 'Planificador', 'g*', NARANJA, {
    decX: 4,
    decY: 4,
    simbolo: 'star',
  });
  equilibrioP(fig, EUL, r.g, r.r, 'Mercado', 'g', DORADO, { decX: 4, decY: 4, simbolo: 'diamond' });

  curvaP(
    fig,
    ESC,
    Ls,
    escala.map((x) => x.g),
    'g de mercado según L',
    DORADO,
    'final',
    'mercado',
  );
  curvaP(
    fig,
    ESC,
    Ls,
    escala.map((x) => x.gp),
    'g del planificador según L',
    NARANJA,
    'final',
    'planificador',
  );
  equilibrioP(fig, ESC, q.L, r.g, 'Economía actual (mercado)', 'L', DORADO, {
    decX: 2,
    decY: 4,
    lecturas: false,
  });

  if (conPolitica) curvaP(fig, TRA, ts, ln0, 'Mercado sin política', VERDE, 'inicial');
  curvaP(
    fig,
    TRA,
    ts,
    lnM,
    conPolitica ? 'Mercado con política' : 'Mercado',
    DORADO,
    'final',
    'mercado',
  );
  curvaP(fig, TRA, ts, lnP, 'Planificador', NARANJA, 'final', 'planificador');

  // ---------------- Lecturas
  const cruce =
    cM !== null && cP !== null && r.gPlan > r.g && cP < cM
      ? Math.log(cM / cP) / (r.gPlan - r.g)
      : null;
  const filas: [string, number, number][] = [
    ['Crecimiento g', r.g, r.gPlan],
    ['Tipo de interés r', r.r, r.rPlan],
    ['Cantidad de cada intermedio x', r.x, r.xPlan],
  ];
  if (trabajo) filas.push(['Trabajadores en I+D L₂', r.L2, r.L2Plan]);
  const politicaTxt =
    q.politica === 'id'
      ? Math.abs(q.sI - r.sIOpt) < 1e-9
        ? `Con s_I = ${fmt(r.sIOpt, 2)} el rendimiento privado de investigar iguala al social y el mercado crece como el planificador.`
        : `El subsidio a la I+D que iguala g con g* es s_I* = ${fmt(r.sIOpt, 3)}; hoy s_I = ${fmt(q.sI, 2)}.`
      : q.politica === 'intermedios'
        ? trabajo
          ? 'El subsidio a la compra de intermedios elimina la distorsión estática (x = x*), pero no la dinámica: el inventor sigue sin cobrar por el conocimiento que deja a los demás investigadores, así que g < g*.'
          : 'En el laboratorio la única distorsión es el precio de monopolio: el subsidio a la compra de intermedios (a la tasa 1 − α) la elimina por completo y g = g*.'
        : `Sin política, el subsidio a la I+D que lleva el mercado al óptimo es s_I* = ${fmt(r.sIOpt, 3)}.`;
  return {
    fig,
    panel: [
      resultados([
        lectura(
          'Mercado frente a planificador',
          tabla(filas, ['', 'Mercado', 'Planificador']),
          tabla([['Subsidio óptimo a la I+D s_I*', r.sIOpt]]),
        ),
        lectura(
          'Lectura',
          texto(
            trabajo
              ? 'Dos distorsiones: el monopolista vende cada intermedio a 1/α (distorsión estática, x < x*) y el inventor no cobra por el conocimiento M que usarán los investigadores futuros (distorsión dinámica). El mercado investiga poco.'
              : 'En el laboratorio la I+D usa bien final y no hay desbordamiento de conocimiento: la única distorsión es el precio de monopolio, que reduce el beneficio de innovar por debajo del rendimiento social.',
            'pequeno texto-suave',
          ),
          texto(politicaTxt, 'pequeno texto-suave'),
          ...(cruce !== null && cruce <= T
            ? [
                texto(
                  `Panel C: el planificador sacrifica consumo hoy (más investigación) y supera al mercado hacia t ≈ ${fmt(cruce, 1)}.`,
                  'pequeno texto-suave',
                ),
              ]
            : []),
          texto(
            `Efecto escala: duplicar L eleva el crecimiento de mercado (hoy ${pct(r.g)}), una predicción que Jones (1995) rechaza.`,
            'pequeno texto-suave',
          ),
          refSala(
            'cap. 9 (9.5 laboratorio, 9.8 políticas, 9.9 Romer 1990 con trabajo en I+D); Aghion y Howitt (2009), sección 3.2.',
          ),
        ),
      ]),
    ],
  };
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'modelo',
    opciones: [
      {
        valor: 'trabajo',
        titulo: 'Romer (1990): investigadores y conocimiento compartido',
        resumen:
          'Ṁ = λ·M·L₂: el stock de ideas hace más productivos a los investigadores. Dos distorsiones, efecto escala.',
      },
      {
        valor: 'equipo',
        titulo: 'Modelo de laboratorio (lab-equipment)',
        resumen:
          'Ṁ = λ·R con R en bien final: crecimiento tipo AK; la única distorsión es el precio de monopolio.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Tecnología: Y = L₁^(1−α)·Σ xᵢ^α',
      controles: [
        {
          id: 'alpha',
          etiqueta: 'Elasticidad de los intermedios α (1/α = margen del monopolista)',
          tipo: 'slider',
          min: 0.1,
          max: 0.9,
          paso: 0.05,
        },
        {
          id: 'lambda',
          etiqueta: 'Productividad de la I+D λ',
          tipo: 'slider',
          min: 0.002,
          max: 0.1,
          paso: 0.002,
        },
        { id: 'L', etiqueta: 'Población L', tipo: 'slider', min: 2, max: 30, paso: 1 },
      ],
    },
    {
      titulo: 'Preferencias',
      controles: [
        {
          id: 'rho',
          etiqueta: 'Tasa de descuento ρ',
          tipo: 'slider',
          min: 0.005,
          max: 0.08,
          paso: 0.005,
        },
        {
          id: 'theta',
          etiqueta: 'Aversión a la desigualdad intertemporal θ',
          tipo: 'slider',
          min: 0.5,
          max: 4,
          paso: 0.1,
        },
      ],
    },
    {
      titulo: 'Política económica',
      controles: [
        {
          id: 'politica',
          etiqueta: 'Instrumento',
          tipo: 'selector',
          opciones: [
            { valor: 'ninguna', etiqueta: 'Ninguno' },
            { valor: 'id', etiqueta: 'Subsidio a la I+D' },
            { valor: 'intermedios', etiqueta: 'Subsidio a los intermedios' },
          ],
        },
      ],
    },
    {
      titulo: 'Subsidio a la I+D',
      visibleSi: (p) => p['politica'] === 'id',
      controles: [
        {
          id: 'sI',
          etiqueta: 'Fracción del costo de investigar que paga el Estado s_I',
          tipo: 'slider',
          min: 0,
          max: 0.95,
          paso: 0.05,
        },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
  alCambiar: (anterior: Params, nuevo: Params): Params | null =>
    nuevo['modelo'] !== anterior['modelo']
      ? { lambda: LAMBDA_DEF[nuevo['modelo'] as string] ?? 0.01 }
      : null,
};
