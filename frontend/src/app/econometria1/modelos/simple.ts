/**
 * Econometría 1 · Regresión lineal simple Y = β₀ + β₁X + u (Maddala, 1992, cap. 3).
 *
 * Proceso generador de datos: X ~ N(μₓ, σₓ²) (fija en las réplicas: regresores no estocásticos) y
 * u = σ·ε, con ε normal, uniforme o asimétrica de media 0 y varianza 1.
 */
import { ErrorParametro } from '../../core/errores';
import { media, sumaCuadrados } from './algebra';
import { Perturbacion, generador, normal, perturbaciones, semillaReplica } from './azar';
import { normalCdf, tCola, tInv, tNoCentralCdf } from './distribuciones';
import { ResultadoMCO, disenoSimple, mco } from './mco';

export interface PGDSimple {
  b0: number;
  b1: number;
  sigma: number;
  n: number;
  mx: number;
  sx: number;
  semilla: number;
  errores?: Perturbacion;
}

export interface Muestra {
  x: number[];
  y: number[];
}

/** Valida los parámetros del PGD (n entero entre 3 y 2000, σ y σₓ positivos y acotados). */
export function validar(p: PGDSimple): void {
  const finitos = [p.b0, p.b1, p.sigma, p.n, p.mx, p.sx, p.semilla];
  if (!finitos.every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 3 && p.n <= 2000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El tamaño de muestra n debe ser un entero entre 3 y 2000.');
  if (!(p.sigma > 0 && p.sigma <= 1e4))
    throw new ErrorParametro('La desviación del error σ debe ser positiva.');
  if (!(p.sx > 0 && p.sx <= 1e4)) throw new ErrorParametro('La dispersión de X debe ser positiva.');
  if (Math.max(Math.abs(p.b0), Math.abs(p.b1), Math.abs(p.mx)) > 1e6)
    throw new ErrorParametro('Los coeficientes son demasiado grandes para dibujarse.');
}

/** Valores de X de la muestra (los mismos en todas las réplicas con la misma semilla). */
export function regresor(p: PGDSimple): number[] {
  const u = generador(p.semilla);
  return Array.from({ length: p.n }, () => p.mx + p.sx * normal(u));
}

/** Errores de una réplica: r = −1 es la muestra principal; r ≥ 0, las réplicas de Monte Carlo. */
export function errores(p: PGDSimple, r = -1): number[] {
  const u = generador(r < 0 ? semillaReplica(p.semilla, 999_983) : semillaReplica(p.semilla, r));
  return perturbaciones(u, p.errores ?? 'normal', p.n).map((e) => p.sigma * e);
}

export function muestra(p: PGDSimple, r = -1): Muestra {
  validar(p);
  const x = regresor(p);
  const u = errores(p, r);
  return { x, y: x.map((v, i) => p.b0 + p.b1 * v + u[i]) };
}

export const estimar = (m: Muestra): ResultadoMCO => mco(disenoSimple(m.x), m.y);

/** Fórmulas de la regresión simple en desviaciones: β̂₁ = Sxy/Sxx, β̂₀ = ȳ − β̂₁x̄. */
export function momentos(m: Muestra): {
  mx: number;
  my: number;
  sxx: number;
  sxy: number;
  syy: number;
} {
  const mx = media(m.x);
  const my = media(m.y);
  let sxy = 0;
  m.x.forEach((v, i) => (sxy += (v - mx) * (m.y[i] - my)));
  return { mx, my, sxx: sumaCuadrados(m.x), sxy, syy: sumaCuadrados(m.y) };
}

/**
 * SCR de una recta que pasa por (x̄, ȳ) con pendiente b: SCR(b) = Syy − 2b·Sxy + b²·Sxx.
 * Es una parábola cuyo mínimo está en b = Sxy/Sxx = β̂₁.
 */
export function scrPendiente(m: Muestra, b: number): number {
  const q = momentos(m);
  return q.syy - 2 * b * q.sxy + b * b * q.sxx;
}

/** Intervalos al nivel 1 − α en x₀: de la media E[Y|x₀] (confianza) y de una nueva Y₀ (predicción). */
export function prediccion(
  m: Muestra,
  r: ResultadoMCO,
  x0: number,
  nivel: number,
): {
  y0: number;
  eeMedia: number;
  eePred: number;
  tc: number;
  media: [number, number];
  pred: [number, number];
} {
  const q = momentos(m);
  const y0 = r.b[0] + r.b[1] * x0;
  const h = 1 / r.n + (x0 - q.mx) ** 2 / q.sxx;
  const s = Math.sqrt(r.s2);
  const eeMedia = s * Math.sqrt(h);
  const eePred = s * Math.sqrt(1 + h);
  const tc = tInv(1 - (1 - nivel) / 2, r.gl);
  return {
    y0,
    eeMedia,
    eePred,
    tc,
    media: [y0 - tc * eeMedia, y0 + tc * eeMedia],
    pred: [y0 - tc * eePred, y0 + tc * eePred],
  };
}

/** Desviación estándar verdadera de β̂₁ con X fija: σ/√Sxx. */
export const eeVerdadero = (p: PGDSimple): number =>
  p.sigma / Math.sqrt(sumaCuadrados(regresor(p)));

export interface Replica {
  b1: number;
  ee: number;
  /** Intervalo de confianza de β₁ al nivel pedido. */
  li: number;
  ls: number;
  cubre: boolean;
}

/** Monte Carlo: R muestras con la misma X y errores nuevos; β̂₁, su ee y el intervalo de cada una. */
export function montecarlo(p: PGDSimple, R: number, nivel: number): Replica[] {
  validar(p);
  if (!(R >= 1 && R <= 20000 && Number.isInteger(R)))
    throw new ErrorParametro('El número de réplicas debe ser un entero entre 1 y 20 000.');
  const x = regresor(p);
  const mx = media(x);
  const dx = x.map((v) => v - mx);
  const sxx = dx.reduce((s, v) => s + v * v, 0);
  const tc = tInv(1 - (1 - nivel) / 2, p.n - 2);
  const out: Replica[] = [];
  for (let r = 0; r < R; r++) {
    const u = errores(p, r);
    const y = x.map((v, i) => p.b0 + p.b1 * v + u[i]);
    const my = media(y);
    let sxy = 0;
    for (let i = 0; i < p.n; i++) sxy += dx[i] * (y[i] - my);
    const b1 = sxy / sxx;
    const b0 = my - b1 * mx;
    let scr = 0;
    for (let i = 0; i < p.n; i++) scr += (y[i] - b0 - b1 * x[i]) ** 2;
    const ee = Math.sqrt(scr / (p.n - 2) / sxx);
    const li = b1 - tc * ee;
    const ls = b1 + tc * ee;
    out.push({ b1, ee, li, ls, cubre: li <= p.b1 && p.b1 <= ls });
  }
  return out;
}

export type Cola = 'dos' | 'derecha' | 'izquierda';

/** Prueba t de H₀: β₁ = b₁⁰ con la cola alternativa pedida (Maddala, 2.9 y 3.5). */
export function pruebaT(
  r: ResultadoMCO,
  b10: number,
  alfa: number,
  cola: Cola,
): { t: number; p: number; criticos: number[]; rechaza: boolean } {
  const t = (r.b[1] - b10) / r.ee[1];
  const gl = r.gl;
  let p: number;
  let criticos: number[];
  if (cola === 'dos') {
    p = 2 * tCola(Math.abs(t), gl);
    const c = tInv(1 - alfa / 2, gl);
    criticos = [-c, c];
  } else if (cola === 'derecha') {
    p = tCola(t, gl);
    criticos = [tInv(1 - alfa, gl)];
  } else {
    p = 1 - tCola(t, gl);
    criticos = [tInv(alfa, gl)];
  }
  return { t, p, criticos, rechaza: p < alfa };
}

/** Valor crítico t (con memoria: la curva de potencia lo pide para cada β₁ con el mismo gl y α). */
const CRITICOS = new Map<string, number>();
function critico(q: number, gl: number): number {
  const clave = `${q}|${gl}`;
  let c = CRITICOS.get(clave);
  if (c === undefined) {
    c = tInv(q, gl);
    if (CRITICOS.size > 256) CRITICOS.clear();
    CRITICOS.set(clave, c);
  }
  return c;
}

/**
 * Potencia exacta de la prueba t cuando el verdadero β₁ vale `b1`: con X fija,
 * t = (β̂₁ − b₁⁰)/ee sigue una t no central con λ = (b₁ − b₁⁰)·√Sxx/σ y n − 2 grados de libertad.
 */
export function potencia(p: PGDSimple, b1: number, b10: number, alfa: number, cola: Cola): number {
  const gl = p.n - 2;
  const lambda = (b1 - b10) / eeVerdadero(p);
  if (cola === 'dos') {
    const c = critico(1 - alfa / 2, gl);
    return 1 - tNoCentralCdf(c, gl, lambda) + tNoCentralCdf(-c, gl, lambda);
  }
  if (cola === 'derecha') return 1 - tNoCentralCdf(critico(1 - alfa, gl), gl, lambda);
  return tNoCentralCdf(critico(alfa, gl), gl, lambda);
}

/** Densidad normal de β̂₁ (con σ conocida) para superponerla al histograma. */
export const densidadNormal = (v: number, m: number, s: number): number =>
  Math.exp(-0.5 * ((v - m) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));

/** Probabilidad de que una normal caiga en [a, b]. */
export const probNormal = (a: number, b: number, m: number, s: number): number =>
  normalCdf((b - m) / s) - normalCdf((a - m) / s);

/** Histograma con `nb` barras iguales entre lo y hi: centros, frecuencias y densidad. */
export function histograma(
  v: number[],
  lo: number,
  hi: number,
  nb: number,
): { centros: number[]; densidad: number[]; ancho: number } {
  const ancho = (hi - lo) / nb;
  const cuenta = new Array<number>(nb).fill(0);
  for (const x of v) {
    const i = Math.floor((x - lo) / ancho);
    if (i >= 0 && i < nb) cuenta[i]++;
    else if (x === hi) cuenta[nb - 1]++;
  }
  return {
    centros: cuenta.map((_, i) => lo + (i + 0.5) * ancho),
    densidad: cuenta.map((c) => c / (v.length * ancho)),
    ancho,
  };
}
