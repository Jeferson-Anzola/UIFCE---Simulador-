/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Retos del Modo Desafío de Macro 3 (crecimiento económico): tres por simulador, en orden
 * Básico → Intermedio → Avanzado. Los de Solow conservan los ids m2-solow-* que tenían en Macro 2
 * para no perder el progreso guardado de los estudiantes.
 *
 * Cada `medir` llama al mismo motor con que el simulador dibuja la gráfica; las metas salen de las
 * fórmulas cerradas citadas en cada explicación y desafio.spec.ts comprueba que la `solucion` las cumple
 * sobre la rejilla real de los deslizadores.
 */
import { Params } from '../core/tipos';
import { estadoEstacionario } from '../macro3/modelos/solow';
import {
  estadoEstacionario as ssSobelow,
  gammaAK,
  trayectoria as trayAK,
} from '../macro3/modelos/ak';
import { resolver as resolverAKT } from '../macro3/modelos/akOptimo';
import { caso, resolverRomer } from '../macro3/modelos/romer86';
import { escenarios as escSolow } from '../macro3/simuladores/solow';
import { pais } from '../macro3/simuladores/ak';
import { escenarios as escAKT } from '../macro3/simuladores/ak-tecnologia';
import { frankel, romer } from '../macro3/simuladores/romer86';
import { estadoEstacionario as ssRamsey } from '../macro3/modelos/ramsey';
import { escenariosRamsey } from '../macro3/simuladores/_ramsey';
import { resolver as resolverR90 } from '../macro3/modelos/romer90';
import { resolver as resolverSch } from '../macro3/modelos/schumpeter';
import { estadoEstacionario as ssAH } from '../macro3/modelos/aghionHowitt';
import { capitalRelativo, estadoEstacionario as ssVen } from '../macro3/modelos/ventura';
import { params as paramsR90 } from '../macro3/simuladores/romer90';
import { params as paramsSch } from '../macro3/simuladores/schumpeter';
import { escenariosAH } from '../macro3/simuladores/aghion-howitt';
import { params as paramsV } from '../macro3/simuladores/ventura';
import { Reto } from './motor';

const solow = (p: Params) => estadoEstacionario(escSolow(p as any)[1]);
const akt = (p: Params) => resolverAKT(escAKT(p as any)[1]);
const ramsey = (p: Params) => ssRamsey(escenariosRamsey(p)[1]);
const r90 = (p: Params) => resolverR90(paramsR90(p as any));
const sch = (p: Params) => resolverSch(paramsSch(p as any));
const ah = (p: Params) => ssAH(escenariosAH(p)[1]);
const ven = (p: Params) => ssVen(paramsV(p as any));
const brechaAK = (p: Params): number => {
  const q = p as any;
  const a = trayAK(pais(q, 1), 1, q.T, 2);
  const b = trayAK(pais(q, 2), q.k02, q.T, 2);
  return a[1].lnY - b[1].lnY;
};
/** Crecimiento de largo plazo en Frankel: 0 si converge, s·A − δ si es AK; NaN si explota. */
const largoFrankel = (p: Params): number => {
  const q = frankel(p as any);
  const c = caso(q);
  return c === 'constantes' ? q.s * q.A - q.delta : c === 'decrecientes' ? 0 : NaN;
};

export const RETOS_MACRO3: Reto[] = [
  // Solow (A = 1, α = 0.5, s = 0.3, n + g + δ = 0.15)
  {
    id: 'm2-solow-1',
    materia: 'macro3',
    sim: 'solow',
    dificultad: 'Básico',
    titulo: 'Regla de oro',
    enunciado:
      'Ajusta la tasa de ahorro s para que el capital de estado estacionario k* sea el de la regla de oro (k = 11.11).',
    inicial: {},
    controles: ['s'],
    objetivos: [
      { etiqueta: 'Capital k*', meta: 100 / 9, medir: (p) => solow(p).k, zona: { eje: 'x' } },
    ],
    solucion: { s: 0.5 },
    explicacion:
      'La regla de oro maximiza el consumo de estado estacionario y se alcanza cuando s = α, porque entonces el producto marginal del capital iguala n + g + δ. Con α = 0.5, s = 0.5 lleva k* a (0.5/0.15)² = 11.11.',
    pista: 'En Cobb-Douglas la tasa de ahorro de la regla de oro es igual a α.',
  },
  {
    id: 'm2-solow-2',
    materia: 'macro3',
    sim: 'solow',
    dificultad: 'Intermedio',
    titulo: 'Crecimiento de la población',
    enunciado:
      'Hoy k* = 4. Cambia la tasa de crecimiento de la población n para que el capital de estado estacionario sea k* = 6.25.',
    inicial: {},
    controles: ['n'],
    objetivos: [
      { etiqueta: 'Capital k*', meta: 6.25, medir: (p) => solow(p).k, zona: { eje: 'x' } },
    ],
    solucion: { n: 0.02 },
    explicacion:
      'Con menos crecimiento poblacional la recta de reposición (n + g + δ)·k es más plana y corta a la inversión más a la derecha. Así, k* = (s/(n + 0.1))² = 6.25 exige n + 0.1 = 0.12, es decir, n = 2 %.',
    pista: 'Menos población nueva que equipar significa más capital por trabajador: baja n.',
  },
  {
    id: 'm2-solow-3',
    materia: 'macro3',
    sim: 'solow',
    dificultad: 'Avanzado',
    titulo: 'Salto de productividad',
    enunciado:
      'El producto de estado estacionario es y* = 2. Elige el choque de productividad ΔA para que suba a y* = 3.125.',
    inicial: {},
    controles: ['dA'],
    objetivos: [
      {
        etiqueta: 'Producto y*',
        meta: 3.125,
        decimales: 3,
        medir: (p) => solow(p).y,
        zona: { eje: 'y', panel: '2' },
      },
    ],
    solucion: { dA: 0.25 },
    explicacion:
      'La productividad sube el producto directamente y además eleva la inversión, que acumula más capital: con α = 0.5, y* = 2·A². Por eso basta A = 1.25 para pasar de 2 a 3.125.',
    pista:
      'El efecto de A sobre y* es más que proporcional: con α = 0.5, y* crece con A al cuadrado.',
  },
  // AK (A = 0.5, s = 0.2, δ + n = 0.06 ⇒ γ = 4 %)
  {
    id: 'm3-ak-1',
    materia: 'macro3',
    sim: 'ak',
    dificultad: 'Básico',
    titulo: 'Crecer al 5 %',
    enunciado:
      'El país 1 crece a 4 % por período. Cambia su tasa de ahorro s para que crezca al 5 % para siempre.',
    inicial: {},
    controles: ['s'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de largo plazo γ',
        meta: 0.05,
        decimales: 4,
        medir: (p) => gammaAK(pais(p as any, 1)),
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { s: 0.22 },
    explicacion:
      'En AK la tasa de crecimiento es s·A − (δ + n): cada punto de ahorro suma A = 0.5 puntos de crecimiento. Para pasar de 4 % a 5 % hace falta s·0.5 = 0.11, es decir, s = 0.22.',
    pista: 'Sube s: en AK el ahorro cambia la tasa de crecimiento, no solo el nivel.',
  },
  {
    id: 'm3-ak-2',
    materia: 'macro3',
    sim: 'ak',
    dificultad: 'Intermedio',
    titulo: 'Apagar el motor del crecimiento',
    enunciado:
      'En la versión «Sobelow» (B = 1, α = 0.5, s = 0.2, δ + n = 0.06) el crecimiento es perpetuo. Baja A hasta que aparezca un estado estacionario k* = 25.',
    inicial: { tecnologia: 'sobelow' },
    controles: ['A'],
    objetivos: [
      {
        etiqueta: 'Capital de estado estacionario k*',
        meta: 25,
        decimales: 2,
        medir: (p) => ssSobelow(pais(p as any, 1)) ?? NaN,
        zona: { eje: 'x' },
      },
    ],
    solucion: { A: 0.1 },
    explicacion:
      'Mientras s·A > δ + n la curva de ahorro nunca corta a δ + n. Con s·A < δ + n se cortan en k* = (s·B/(δ + n − s·A))², que vale 25 cuando δ + n − s·A = 0.04, es decir, A = 0.1.',
    pista:
      'La asíntota s·A debe quedar por debajo de δ + n; luego afina hasta que el corte esté en k = 25.',
  },
  {
    id: 'm3-ak-3',
    materia: 'macro3',
    sim: 'ak',
    dificultad: 'Avanzado',
    titulo: 'Cerrar la brecha a punta de ahorro',
    enunciado:
      'El país 2 tiene un cuarto del capital del país 1 (brecha de ln y = 1.386). Con s₂ y el horizonte T, logra que la brecha al final sea 0.386.',
    inicial: {},
    controles: ['s2', 'T'],
    objetivos: [
      { etiqueta: 'Brecha de ln y en T', meta: Math.log(4) - 1, decimales: 3, medir: brechaAK },
    ],
    solucion: { s2: 0.24, T: 50 },
    explicacion:
      'En AK no hay convergencia automática: la brecha solo se cierra si el país pobre crece más, (s₂ − s)·A por período. Para cerrar una unidad de ln y hace falta (s₂ − 0.2)·0.5·T = 1, por ejemplo s₂ = 0.24 durante 50 períodos.',
    pista: 'Primero sube s₂ por encima de 0.2; luego busca el T con (s₂ − 0.2)·0.5·T = 1.',
  },
  // AK con tecnología (A = 0.12, δ = 0.03, n = 0.01, ρ = 0.03, θ = 2 ⇒ γ = 3 %)
  {
    id: 'm3-akt-1',
    materia: 'macro3',
    sim: 'ak-tecnologia',
    dificultad: 'Básico',
    titulo: 'Hogares más pacientes',
    enunciado: 'La economía crece a 3 %. Cambia la tasa de descuento ρ para que crezca al 4 %.',
    inicial: {},
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'Crecimiento γ',
        meta: 0.04,
        decimales: 4,
        medir: (p) => akt(p).gamma,
        zona: { eje: 'x', panel: '2' },
      },
    ],
    solucion: { rho: 0.01 },
    explicacion:
      'Por la ecuación de Euler γ = (A − δ − ρ)/θ = (0.09 − ρ)/2. Para γ = 0.04 hace falta ρ = 0.01: hogares más pacientes ahorran más y, con tecnología AK, crecen más para siempre.',
    pista: 'Baja ρ: cada punto de paciencia suma 1/θ puntos de crecimiento.',
  },
  {
    id: 'm3-akt-2',
    materia: 'macro3',
    sim: 'ak-tecnologia',
    dificultad: 'Intermedio',
    titulo: 'El costo de gravar el capital',
    enunciado: 'Elige el impuesto a la renta del capital τ que deja el crecimiento en 1.2 %.',
    inicial: {},
    controles: ['tau'],
    objetivos: [
      {
        etiqueta: 'Crecimiento γ',
        meta: 0.012,
        decimales: 4,
        medir: (p) => akt(p).gamma,
        zona: { eje: 'x', panel: '2' },
      },
    ],
    solucion: { tau: 0.4 },
    explicacion:
      'El impuesto reduce el rendimiento privado a (1 − τ)(A − δ). Con γ = ((1 − τ)·0.09 − 0.03)/2 = 0.012 se necesita (1 − τ)·0.09 = 0.054, es decir, τ = 0.4.',
    pista: 'Sube τ hasta que la recta verde del panel B corte a la de Euler en γ = 1.2 %.',
  },
  {
    id: 'm3-akt-3',
    materia: 'macro3',
    sim: 'ak-tecnologia',
    dificultad: 'Avanzado',
    titulo: 'Ahorrar la mitad',
    enunciado:
      'Hoy los hogares ahorran el 58 % del producto. Cambia solo θ para que la tasa de ahorro sea exactamente 50 %.',
    inicial: {},
    controles: ['theta'],
    objetivos: [{ etiqueta: 'Tasa de ahorro s', meta: 0.5, decimales: 3, medir: (p) => akt(p).s }],
    solucion: { theta: 3 },
    explicacion:
      'La tasa de ahorro es s = (γ + δ + n)/A. Con s = 0.5 hace falta γ = 0.06 − 0.04 = 0.02, y como γ = 0.06/θ, θ = 3: hogares con más deseo de suavizar el consumo ahorran menos.',
    pista: 'Primero calcula qué γ da s = 0.5; luego usa γ = (r − ρ)/θ.',
  },
  // Romer 86 (A·L^{1−α} = 0.15, α = 0.4, δ = ρ = 0.02, θ = 2 ⇒ γ = 1 % y γ* = 5.5 %)
  {
    id: 'm3-r86-1',
    materia: 'macro3',
    sim: 'romer86',
    dificultad: 'Básico',
    titulo: 'Subsidio óptimo',
    enunciado:
      'El mercado crece a 1 % y el planificador a 5.5 %. Usa el subsidio a la renta del capital σ para que el mercado crezca como el planificador.',
    inicial: {},
    controles: ['sigma'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de mercado γ',
        meta: 0.055,
        decimales: 4,
        medir: (p) => resolverRomer(romer(p as any)).gMercado,
        zona: { eje: 'x' },
      },
    ],
    solucion: { sigma: 1.5 },
    explicacion:
      'La empresa solo cobra α del producto marginal social. Con σ = (1 − α)/α = 1.5 el rendimiento privado (1 + σ)·α·A·L^(1−α) − δ iguala al social y el mercado replica al planificador.',
    pista: 'El subsidio óptimo es (1 − α)/α.',
  },
  {
    id: 'm3-r86-2',
    materia: 'macro3',
    sim: 'romer86',
    dificultad: 'Intermedio',
    titulo: 'Efecto escala',
    enunciado:
      'Sin subsidio el mercado crece a 1 %. Cambia solo la población L para que crezca a 2.55 %.',
    inicial: {},
    controles: ['L'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de mercado γ',
        meta: (0.4 * 0.15 * Math.pow(2, 0.6) - 0.04) / 2,
        decimales: 4,
        medir: (p) => resolverRomer(romer(p as any)).gMercado,
        zona: { eje: 'y', panel: '2' },
      },
    ],
    solucion: { L: 2 },
    explicacion:
      'Como el conocimiento es proporcional al capital agregado, γ = (α·A·L^(1−α) − δ − ρ)/θ crece con L. Duplicar la población (L = 2) multiplica α·A·L^(1−α) por 2^0.6 ≈ 1.52 y el crecimiento sube a 2.55 %.',
    pista: 'Sube L: en este modelo los países grandes crecen más (efecto escala).',
  },
  {
    id: 'm3-r86-3',
    materia: 'macro3',
    sim: 'romer86',
    dificultad: 'Avanzado',
    titulo: 'Del estancamiento al crecimiento sostenido',
    enunciado:
      'Con α + η = 0.8 la economía converge a K* y deja de crecer. Con η y s, logra que crezca para siempre al 3 %.',
    inicial: { enfoque: 'frankel', eta: 0.4 },
    controles: ['eta', 's'],
    objetivos: [
      { etiqueta: 'Crecimiento de largo plazo', meta: 0.03, decimales: 4, medir: largoFrankel },
    ],
    solucion: { eta: 0.6, s: 0.16 },
    explicacion:
      'El crecimiento de largo plazo solo es positivo y finito si α + η = 1 (η = 0.6): entonces Y = A·K y g = s·A − δ. Para g = 0.03 con A = 0.5 y δ = 0.05 hace falta s = 0.16.',
    pista: 'Primero busca el caso de rendimientos sociales constantes (α + η = 1); luego ajusta s.',
  },
  // ---------------------------------------------------------------- Ramsey
  {
    id: 'm3-ram-1',
    materia: 'macro3',
    sim: 'ramsey',
    dificultad: 'Básico',
    titulo: 'La regla de oro modificada',
    enunciado:
      'Hoy k* = 25. Cambia la tasa de descuento ρ para que el capital de estado estacionario sea k* = 44.44.',
    inicial: {},
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'Capital de estado estacionario k*',
        meta: 400 / 9,
        decimales: 2,
        medir: (p) => ramsey(p).k,
        zona: { eje: 'x', panel: '' },
      },
    ],
    solucion: { rho: 0.025 },
    explicacion:
      'En el estado estacionario f′(k*) = δ + ρ, es decir 0.5·k*^(−0.5) = 0.05 + ρ. Para k* = 400/9 hace falta f′ = 0.075, así que ρ = 0.025: hogares más pacientes acumulan más capital.',
    pista: 'Baja ρ: la recta vertical ċ = 0 se mueve a la derecha.',
  },
  {
    id: 'm3-ram-2',
    materia: 'macro3',
    sim: 'ramsey',
    dificultad: 'Intermedio',
    titulo: 'Más población, mismo capital',
    enunciado:
      'Desde el estado estacionario, aplica un cambio en el crecimiento de la población Δn que lleve el consumo de largo plazo a c* = 3 sin mover k* = 25.',
    inicial: { escenario: 'choque', choque: 'manual' },
    controles: ['dn'],
    objetivos: [
      {
        etiqueta: 'Consumo de estado estacionario c*',
        meta: 3,
        decimales: 3,
        medir: (p) => ramsey(p).c,
        zona: { eje: 'y', panel: '' },
      },
      {
        etiqueta: 'Capital de estado estacionario k*',
        meta: 25,
        decimales: 2,
        medir: (p) => ramsey(p).k,
        zona: { eje: 'x', panel: '' },
      },
    ],
    solucion: { dn: 0.02 },
    explicacion:
      'k* solo depende de δ + ρ (f′(k*) = δ + ρ), así que n no lo mueve. Pero c* = f(k*) − (n + δ)·k* = 5 − (n + δ)·25: para c* = 3 hace falta n + δ = 0.08, es decir Δn = +0.02, y la joroba k̇ = 0 baja con la silla.',
    pista: 'Mira el panel A: la recta ċ = 0 no se mueve; la joroba sí.',
  },
  {
    id: 'm3-ram-3',
    materia: 'macro3',
    sim: 'ramsey',
    dificultad: 'Avanzado',
    titulo: 'Ahorro constante: Ramsey se vuelve Solow',
    enunciado:
      'Con θ = 2.5, ajusta ρ y δ para que k* siga en 25 y la tasa de ahorro sea la misma en toda la transición (s* = 1/θ = 0.4).',
    inicial: { theta: 2.5 },
    controles: ['rho', 'delta'],
    objetivos: [
      {
        etiqueta: 'Tasa de ahorro s*',
        meta: 0.4,
        decimales: 3,
        medir: (p) => ramsey(p).s,
        zona: { eje: 'y', panel: '3' },
      },
      {
        etiqueta: 'Capital de estado estacionario k*',
        meta: 25,
        decimales: 2,
        medir: (p) => ramsey(p).k,
        zona: { eje: 'x', panel: '' },
      },
    ],
    solucion: { rho: 0.03, delta: 0.07 },
    explicacion:
      'Con Cobb-Douglas la tasa de ahorro es constante en la transición cuando s* = 1/θ. k* = 25 exige δ + ρ = 0.1, y s* = α(n + δ)/(δ + ρ) = 0.5·(0.01 + δ)/0.1 = 0.4 exige δ = 0.07; por tanto ρ = 0.03. Mira el panel C: s(t) queda plana.',
    pista:
      'Primero fija δ + ρ = 0.1 para conservar k*; luego reparte entre δ y ρ hasta que s* = 0.4.',
  },
  // ---------------------------------------------------------------- Ramsey con progreso técnico
  {
    id: 'm3-ramt-1',
    materia: 'macro3',
    sim: 'ramsey-tecnologia',
    dificultad: 'Básico',
    titulo: 'El interés de largo plazo',
    enunciado:
      'Hoy r* = 0.05. Elige la tasa de progreso técnico x que lleva el interés de largo plazo a r* = 0.07.',
    inicial: {},
    controles: ['x'],
    objetivos: [
      {
        etiqueta: 'Tipo de interés r*',
        meta: 0.07,
        decimales: 4,
        medir: (p) => ramsey(p).r,
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { x: 0.02 },
    explicacion:
      'En la senda de crecimiento equilibrado el consumo por persona crece a x, y la ecuación de Euler da r* = ρ + θx = 0.03 + 2x. Para r* = 0.07 hace falta x = 0.02.',
    pista: 'Cada punto de x suma θ = 2 puntos al interés.',
  },
  {
    id: 'm3-ramt-2',
    materia: 'macro3',
    sim: 'ramsey-tecnologia',
    dificultad: 'Intermedio',
    titulo: 'Suavizar el consumo cuesta capital',
    enunciado:
      'Cambia θ para que el capital por trabajador eficiente de estado estacionario sea k̂* = 16.',
    inicial: {},
    controles: ['theta'],
    objetivos: [
      {
        etiqueta: 'Capital por trabajador eficiente k̂*',
        meta: 16,
        decimales: 2,
        medir: (p) => ramsey(p).k,
        zona: { eje: 'x', panel: '' },
      },
    ],
    solucion: { theta: 4.5 },
    explicacion:
      'f′(k̂*) = δ + ρ + θx, es decir 0.5·k̂*^(−0.5) = 0.08 + 0.01·θ. Para k̂* = 16 hace falta f′ = 0.125, así que θ = 4.5: con más deseo de suavizar, los hogares que esperan ser más ricos (x > 0) adelantan consumo y acumulan menos.',
    pista: 'Sube θ: la recta ĉ̇ = 0 se mueve a la izquierda.',
  },
  {
    id: 'm3-ramt-3',
    materia: 'macro3',
    sim: 'ramsey-tecnologia',
    dificultad: 'Avanzado',
    titulo: 'Nueva senda de crecimiento equilibrado',
    enunciado:
      'Desde el estado estacionario, combina un choque de progreso técnico Δx y de paciencia Δρ para que las variables por persona crezcan al 3 % y el interés de largo plazo sea r* = 0.08.',
    inicial: { escenario: 'choque', choque: 'manual' },
    controles: ['dx', 'drho'],
    objetivos: [
      {
        etiqueta: 'Crecimiento por persona x',
        meta: 0.03,
        decimales: 4,
        medir: (p) => escenariosRamsey(p)[1].x,
        zona: { eje: 'y', panel: '4' },
      },
      {
        etiqueta: 'Tipo de interés r*',
        meta: 0.08,
        decimales: 4,
        medir: (p) => ramsey(p).r,
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { dx: 0.02, drho: -0.01 },
    explicacion:
      'El crecimiento por persona en la SCE es x, así que Δx = +0.02. Luego r* = ρ + θx = ρ + 0.06 = 0.08 exige ρ = 0.02, es decir Δρ = −0.01.',
    pista: 'Primero lleva x a 0.03; después ajusta ρ con r* = ρ + θx.',
  },
  // Romer (1990) con trabajo: g = (αλL − ρ)/(θ + α) = 2 % y g* = (λL − ρ)/θ = 8 %
  {
    id: 'm3-r90-1',
    materia: 'macro3',
    sim: 'romer90',
    dificultad: 'Básico',
    titulo: 'El subsidio que iguala al planificador',
    enunciado:
      'El mercado crece al 2 % y el planificador al 8 %. Elige el subsidio a la I+D s_I que hace crecer al mercado como el planificador.',
    inicial: { politica: 'id', sI: 0 },
    controles: ['sI'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de mercado g',
        meta: 0.08,
        decimales: 4,
        medir: (p) => r90(p).g,
        zona: { eje: 'x', panel: '' },
      },
    ],
    solucion: { sI: 0.9 },
    explicacion:
      'Con subsidio, el arbitraje es r = αλL₁/(1 − s_I) y la fórmula del óptimo da s_I* = 1 − α[(θ − 1)λL + ρ]/(θλL) = 1 − 0.5·0.02/0.1 = 0.9. El subsidio es enorme porque corrige a la vez el monopolio y el conocimiento que el inventor regala a los demás.',
    pista: 'Sube s_I hasta que el diamante dorado alcance la estrella naranja.',
  },
  {
    id: 'm3-r90-2',
    materia: 'macro3',
    sim: 'romer90',
    dificultad: 'Intermedio',
    titulo: 'Un laboratorio más productivo',
    enunciado:
      'En el modelo de laboratorio la economía crece al 2 %. Ajusta la productividad de la I+D λ para que el mercado crezca al 4 %.',
    inicial: { modelo: 'equipo', lambda: 0.064 },
    controles: ['lambda'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de mercado g',
        meta: 0.04,
        decimales: 4,
        medir: (p) => r90(p).g,
        zona: { eje: 'x', panel: '' },
      },
    ],
    solucion: { lambda: 0.096 },
    explicacion:
      'En el laboratorio g = (λπ − ρ)/θ con π = (1 − α)α^((1+α)/(1−α))L = 0.625. Para g = 0.04 hace falta λπ = 0.06, es decir λ = 0.096.',
    pista: 'La recta verde del panel A es λπ: súbela hasta que Euler la corte en g = 0.04.',
  },
  {
    id: 'm3-r90-3',
    materia: 'macro3',
    sim: 'romer90',
    dificultad: 'Avanzado',
    titulo: 'Crecer por escala',
    enunciado:
      'Sin política, ¿qué población L necesitaría el mercado para crecer al 8 %, lo mismo que hoy crece el planificador con L = 10?',
    inicial: {},
    controles: ['L'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de mercado g',
        meta: 0.08,
        decimales: 4,
        medir: (p) => r90(p).g,
        zona: { eje: 'y', panel: '2' },
      },
    ],
    solucion: { L: 28 },
    explicacion:
      'De g = (αλL − ρ)/(θ + α) = 0.08 sale 0.005·L − 0.02 = 0.12, así que L = 28. Es el efecto escala: casi triplicar la población compensa las distorsiones, una predicción que los datos no respaldan.',
    pista: 'Mueve L y sigue la curva dorada del panel B.',
  },
  // Schumpeter: π = 0.0625, μ = 0.078 y g = μ(γ − 1) = 1.95 %
  {
    id: 'm3-sch-1',
    materia: 'macro3',
    sim: 'schumpeter',
    dificultad: 'Básico',
    titulo: 'Innovaciones más grandes',
    enunciado:
      'Hoy la productividad crece en promedio 1.95 % por período. Ajusta el tamaño de las innovaciones γ para que el crecimiento esperado sea 3.91 %.',
    inicial: {},
    controles: ['gamma'],
    objetivos: [
      {
        etiqueta: 'Crecimiento esperado g',
        meta: 0.0390625,
        decimales: 4,
        medir: (p) => sch(p).g,
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { gamma: 1.5 },
    explicacion:
      'La frecuencia μ = 0.078125 no depende de γ, así que g = μ(γ − 1) = 0.0390625 exige γ − 1 = 0.5. Duplicar el salto de cada innovación duplica el crecimiento.',
    pista: 'Mueve γ y mira la línea naranja del panel B.',
  },
  {
    id: 'm3-sch-2',
    materia: 'macro3',
    sim: 'schumpeter',
    dificultad: 'Intermedio',
    titulo: 'Más competencia, menos innovación',
    enunciado:
      'Una franja competitiva más eficiente reduce su costo χ. ¿Con qué χ cae el crecimiento esperado a 1.74 %?',
    inicial: {},
    controles: ['chi'],
    objetivos: [
      {
        etiqueta: 'Crecimiento esperado g',
        meta: 0.15625 / 9,
        decimales: 5,
        medir: (p) => sch(p).g,
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { chi: 1.5 },
    explicacion:
      'Por debajo de χ = 1/α = 2 el monopolista cobra χ y gana π = (χ − 1)(α/χ)² = 0.0556 con χ = 1.5. Entonces μ = σλ²πL = 0.0694 y g = μ·0.25 = 1.74 %.',
    pista: 'Baja χ por debajo del umbral 1/α y mira el panel C.',
  },
  {
    id: 'm3-sch-3',
    materia: 'macro3',
    sim: 'schumpeter',
    dificultad: 'Avanzado',
    titulo: 'Patentes y tamaño de mercado',
    enunciado:
      'La competencia dejó χ = 1.5. Combina la protección de la propiedad χ y el tamaño del mercado L para que el crecimiento esperado vuelva a 3.91 %.',
    inicial: { chi: 1.5 },
    controles: ['chi', 'L'],
    objetivos: [
      {
        etiqueta: 'Crecimiento esperado g',
        meta: 0.0390625,
        decimales: 4,
        medir: (p) => sch(p).g,
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { chi: 2, L: 20 },
    explicacion:
      'Con χ ≥ 1/α = 2 la innovación vuelve a ser drástica y π = 0.0625; como μ = σλ²πL es proporcional a L, hace falta L = 20 para duplicar μ. Así g = 0.15625·0.25 = 3.91 %, y χ por encima de 2 ya no añade nada.',
    pista: 'Primero devuelve χ al umbral 1/α; luego usa el efecto escala.',
  },
  // Aghion-Howitt 5.4: κ* = 7.77 y g* = 2.18 %
  {
    id: 'm3-ah-1',
    materia: 'macro3',
    sim: 'aghion-howitt',
    dificultad: 'Básico',
    titulo: 'Ahorrar para crecer',
    enunciado:
      'En Solow el ahorro no cambia el crecimiento de largo plazo. Aquí sí: ajusta s para que g* = 2.95 %.',
    inicial: {},
    controles: ['s'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de largo plazo g*',
        meta: 0.029486236794258415,
        decimales: 4,
        medir: (p) => ah(p).g,
        zona: { eje: 'y', panel: '' },
      },
    ],
    solucion: { s: 0.3 },
    explicacion:
      'Más ahorro desplaza la curva KK a la derecha y el corte con RR se da con κ* = 14.24. Con más capital por trabajador efectivo el beneficio del innovador α(1 − α)κ^α es mayor, se investiga más y g* sube a 2.95 %.',
    pista: 'Sube s y sigue la estrella sobre la curva verde RR.',
  },
  {
    id: 'm3-ah-2',
    materia: 'macro3',
    sim: 'aghion-howitt',
    dificultad: 'Intermedio',
    titulo: 'Una mejor I+D',
    enunciado:
      'Desde el estado estacionario, aplica un cambio permanente en la productividad de la investigación Δλ que lleve el crecimiento de largo plazo a g* = 3.57 %.',
    inicial: { escenario: 'choque', choque: 'manual' },
    controles: ['dlambda'],
    objetivos: [
      {
        etiqueta: 'Crecimiento de largo plazo g*',
        meta: 0.0357247890074556,
        decimales: 4,
        medir: (p) => ah(p).g,
        zona: { eje: 'y', panel: '' },
      },
    ],
    solucion: { dlambda: 0.2 },
    explicacion:
      'Con λ = 0.7 la curva RR sube y corta a KK en g* = 3.57 %. El capital por trabajador efectivo cae de 7.77 a 5.44 porque la productividad A ahora crece más rápido que el capital.',
    pista: 'Δλ mueve RR hacia arriba; mira el nuevo corte E₁.',
  },
  {
    id: 'm3-ah-3',
    materia: 'macro3',
    sim: 'aghion-howitt',
    dificultad: 'Avanzado',
    titulo: 'Ahorro e I+D a la vez',
    enunciado:
      'Combina la tasa de ahorro s y la productividad de la investigación λ para lograr a largo plazo κ* = 11.56 y g* = 3.82 %.',
    inicial: {},
    controles: ['s', 'lambda'],
    objetivos: [
      {
        etiqueta: 'Capital por trabajador efectivo κ*',
        meta: 11.557312314718978,
        decimales: 2,
        medir: (p) => ah(p).kappa,
        zona: { eje: 'x', panel: '' },
      },
      {
        etiqueta: 'Crecimiento de largo plazo g*',
        meta: 0.03824555320336758,
        decimales: 4,
        medir: (p) => ah(p).g,
        zona: { eje: 'y', panel: '' },
      },
    ],
    solucion: { s: 0.3, lambda: 0.6 },
    explicacion:
      'El ahorro mueve KK a la derecha (más κ y más g) y la mejor I+D sube RR (más g y menos κ). Con s = 0.3 y λ = 0.6 el corte queda en κ* = 11.56 y g* = 3.82 %.',
    pista: 'Primero usa s para subir κ*; luego λ para afinar g*.',
  },
  // Acemoglu-Ventura: B = 0.25, k_R* = 2.25 y g* = 2.12 %
  {
    id: 'm3-ven-1',
    materia: 'macro3',
    sim: 'ventura',
    dificultad: 'Básico',
    titulo: 'Dos países iguales',
    enunciado:
      'Hoy el país doméstico termina con 2.25 veces el capital del extranjero. Ajusta el ahorro extranjero s_f para que a largo plazo tengan el mismo capital (k_R* = 1).',
    inicial: {},
    controles: ['sf'],
    objetivos: [
      {
        etiqueta: 'Capital relativo de largo plazo k_R*',
        meta: 1,
        decimales: 3,
        medir: (p) => ven(p).kR,
      },
    ],
    solucion: { sf: 0.3 },
    explicacion:
      'k_R* = (s/s_f)^(1/(1−α)) vale 1 solo si s_f = s = 0.3. Las diferencias de capital de largo plazo vienen solo de las diferencias de ahorro.',
    pista: 'Iguala los ahorros de los dos países.',
  },
  {
    id: 'm3-ven-2',
    materia: 'macro3',
    sim: 'ventura',
    dificultad: 'Intermedio',
    titulo: 'El ahorro de uno, el crecimiento de todos',
    enunciado:
      'Ajusta el ahorro doméstico s para que el mundo entero crezca a largo plazo al 3.5 %.',
    inicial: {},
    controles: ['s'],
    objetivos: [
      {
        etiqueta: 'Crecimiento mundial g*',
        meta: 0.035,
        decimales: 4,
        medir: (p) => ven(p).gMundial,
        zona: { eje: 'y', panel: '2' },
      },
    ],
    solucion: { s: 0.45 },
    explicacion:
      'g* = B·√(s·s_f) − δ = 0.25·√(0.2·s) − 0.04 = 0.035 exige √(0.2·s) = 0.3, es decir s = 0.45. Por el comercio, el ahorro doméstico también acelera al extranjero: los dos crecen al 3.5 %.',
    pista: 'Sube s y mira la línea dorada del panel B.',
  },
  {
    id: 'm3-ven-3',
    materia: 'macro3',
    sim: 'ventura',
    dificultad: 'Avanzado',
    titulo: 'La brecha que se cierra',
    enunciado:
      'Elige el capital relativo inicial k_R(0) para que tras 40 períodos el capital relativo sea k_R(40) = 2.664, por encima de su nivel de largo plazo 2.25.',
    inicial: {},
    controles: ['kR0'],
    objetivos: [
      {
        etiqueta: 'Capital relativo k_R(40)',
        meta: 2.66372400140363,
        decimales: 3,
        medir: (p) => capitalRelativo(paramsV(p as any), (p as any).kR0, 40),
      },
    ],
    solucion: { kR0: 4 },
    explicacion:
      'k_R converge a 2.25 con la solución exacta v(t) = (v₀ + tanh ωt)/(1 + v₀·tanh ωt), con v = (k_R/k_R*)^((1−α)/2) y ω = 0.0153. Partiendo de k_R(0) = 4 la brecha se cierra en parte y en t = 40 queda k_R = 2.664.',
    pista:
      'Como k_R(40) está por encima de 2.25, el país debe partir con mucho más capital que el extranjero.',
  },
];
