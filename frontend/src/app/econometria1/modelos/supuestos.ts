/**
 * Econometría 1 · Violación de supuestos (Maddala, 1992, cap. 5 y 6):
 *  - heterocedasticidad Var(uᵢ) = σ²·xᵢʰ: pruebas de Goldfeld-Quandt y White, errores robustos de
 *    White y mínimos cuadrados ponderados factibles;
 *  - autocorrelación AR(1) uₜ = ρuₜ₋₁ + εₜ: Durbin-Watson (con su distribución exacta para la X de
 *    la muestra por simulación), prueba LM de Breusch-Godfrey y Cochrane-Orcutt iterativo.
 */
import { ErrorParametro } from '../../core/errores';
import { media } from './algebra';
import { generador, normal, perturbaciones, semillaReplica } from './azar';
import { chi2Cola, fCola } from './distribuciones';
import { ResultadoMCO, disenoSimple, eeWhiteSimple, mco, simpleRapida } from './mco';

/* ================================================================== heterocedasticidad */

export interface PGDHetero {
  b0: number;
  b1: number;
  sigma: number;
  h: number;
  n: number;
  semilla: number;
}

export const XH_MIN = 1;
export const XH_MAX = 20;

export function validarH(p: PGDHetero): void {
  if (![p.b0, p.b1, p.sigma, p.h, p.n, p.semilla].every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 12 && p.n <= 2000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El tamaño de muestra n debe ser un entero entre 12 y 2000.');
  if (!(p.sigma > 0 && p.sigma <= 1e3)) throw new ErrorParametro('σ debe ser positiva.');
  if (!(p.h >= 0 && p.h <= 4)) throw new ErrorParametro('El exponente h debe estar entre 0 y 4.');
  if (Math.max(Math.abs(p.b0), Math.abs(p.b1)) > 1e6)
    throw new ErrorParametro('Los coeficientes son demasiado grandes.');
}

/** X uniforme en [1, 20], ordenada (así Goldfeld-Quandt corta la muestra por X). */
export function regresorH(p: PGDHetero): number[] {
  const u = generador(p.semilla);
  return Array.from({ length: p.n }, () => XH_MIN + (XH_MAX - XH_MIN) * u()).sort((a, b) => a - b);
}

/** Desviación del error de cada observación: σ·xᵢ^(h/2). */
export const desvH = (p: PGDHetero, x: number): number => p.sigma * Math.pow(x, p.h / 2);

/** `x` y `sd` opcionales: el Monte Carlo los calcula una vez (X fija) en vez de en cada réplica. */
export function muestraH(
  p: PGDHetero,
  r = -1,
  xFija?: number[],
  sdFija?: number[],
): { x: number[]; y: number[] } {
  validarH(p);
  const x = xFija ?? regresorH(p);
  const sd = sdFija ?? x.map((v) => desvH(p, v));
  const e = perturbaciones(
    generador(semillaReplica(p.semilla + 7000, r < 0 ? 999_983 : r)),
    'normal',
    p.n,
  );
  return { x, y: x.map((v, i) => p.b0 + p.b1 * v + sd[i] * e[i]) };
}

/**
 * Goldfeld-Quandt (Maddala, 5.2): con X ordenada se omiten las c observaciones centrales (un quinto),
 * se estima cada extremo y F = (SCR₂/gl₂)/(SCR₁/gl₁) se compara con F(gl₂, gl₁) a la derecha.
 */
export function goldfeldQuandt(m: { x: number[]; y: number[] }): {
  F: number;
  p: number;
  gl1: number;
  gl2: number;
  c: number;
} {
  const n = m.x.length;
  const c = Math.round(n / 5);
  const k = Math.floor((n - c) / 2);
  const parte = (a: number, b: number) => mco(disenoSimple(m.x.slice(a, b)), m.y.slice(a, b));
  const r1 = parte(0, k);
  const r2 = parte(n - k, n);
  const F = r2.scr / r2.gl / (r1.scr / r1.gl);
  return { F, p: fCola(F, r2.gl, r1.gl), gl1: r1.gl, gl2: r2.gl, c: n - 2 * k };
}

/**
 * Prueba de White (Maddala, 5.2): regresión auxiliar de e² sobre 1, X y X²; nR² ~ χ²(2) bajo
 * homocedasticidad.
 */
export function white(
  m: { x: number[] },
  r: ResultadoMCO,
): { LM: number; p: number; aux: ResultadoMCO } {
  const e2 = r.residuos.map((e) => e * e);
  const aux = mco(
    m.x.map((v) => [1, v, v * v]),
    e2,
  );
  const LM = m.x.length * aux.r2;
  return { LM, p: chi2Cola(LM, 2), aux };
}

/**
 * MCP factible: estima h por la regresión de ln e² sobre ln X (prueba de Park/Harvey) y pondera con
 * wᵢ = xᵢ^(−ĥ). Devuelve la estimación ponderada y ĥ.
 */
/** ĥ: pendiente de ln e² sobre ln X, acotada a [−4, 6]. */
function hEstimado(lx: number[], residuos: number[]): number {
  const aux = simpleRapida(
    lx,
    residuos.map((e) => Math.log(Math.max(e * e, 1e-300))),
  );
  return Math.min(Math.max(aux.b1, -4), 6);
}

export function mcpFactible(
  m: { x: number[]; y: number[] },
  r: ResultadoMCO,
  pruebas = true,
): { r: ResultadoMCO; h: number } {
  const h = hEstimado(m.x.map(Math.log), r.residuos);
  const w = m.x.map((v) => Math.pow(v, -h));
  return { r: mco(disenoSimple(m.x), m.y, w, pruebas), h };
}

export interface ReplicaH {
  bMCO: number;
  eeClasico: number;
  eeWhite: number;
  bMCP: number;
  eeMCP: number;
}

/** Monte Carlo con X fija: β̂₁ de MCO con sus dos errores estándar, y β̂₁ de MCP factible. */
export function montecarloH(p: PGDHetero, R: number): ReplicaH[] {
  validarH(p);
  if (!(R >= 1 && R <= 20000 && Number.isInteger(R)))
    throw new ErrorParametro('El número de réplicas debe ser un entero entre 1 y 20 000.');
  const out: ReplicaH[] = [];
  const x = regresorH(p);
  const sd = x.map((v) => desvH(p, v));
  const lx = x.map(Math.log);
  for (let r = 0; r < R; r++) {
    const m = muestraH(p, r, x, sd);
    const o = simpleRapida(m.x, m.y);
    const eeW = eeWhiteSimple(m.x, o.residuos, o.mx, o.sxx);
    const h = hEstimado(lx, o.residuos);
    const g = simpleRapida(
      m.x,
      m.y,
      m.x.map((v) => Math.pow(v, -h)),
    );
    out.push({ bMCO: o.b1, eeClasico: o.ee1, eeWhite: eeW, bMCP: g.b1, eeMCP: g.ee1 });
  }
  return out;
}

/* ================================================================== autocorrelación */

export interface PGDAR {
  b0: number;
  b1: number;
  sigma: number;
  rho: number;
  n: number;
  semilla: number;
}

export function validarAR(p: PGDAR): void {
  if (![p.b0, p.b1, p.sigma, p.rho, p.n, p.semilla].every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 10 && p.n <= 2000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El número de períodos T debe ser un entero entre 10 y 2000.');
  if (!(p.sigma > 0 && p.sigma <= 1e3)) throw new ErrorParametro('σ debe ser positiva.');
  if (!(Math.abs(p.rho) < 1))
    throw new ErrorParametro('Con |ρ| ≥ 1 el error no es estacionario: usa ρ entre −1 y 1.');
  if (Math.max(Math.abs(p.b0), Math.abs(p.b1)) > 1e6)
    throw new ErrorParametro('Los coeficientes son demasiado grandes.');
}

/** Regresor con tendencia y ruido: xₜ = 5 + 0.2·t + 2·zₜ (fijo en las réplicas). */
export function regresorAR(p: PGDAR): number[] {
  const u = generador(p.semilla);
  return Array.from({ length: p.n }, (_, t) => 5 + 0.2 * (t + 1) + 2 * normal(u));
}

/** Errores AR(1) estacionarios: u₁ = ε₁/√(1 − ρ²), uₜ = ρuₜ₋₁ + εₜ con εₜ ~ N(0, σ²). */
export function erroresAR(p: PGDAR, r = -1): number[] {
  const e = perturbaciones(
    generador(semillaReplica(p.semilla + 9000, r < 0 ? 999_983 : r)),
    'normal',
    p.n,
  );
  const u: number[] = [];
  for (let t = 0; t < p.n; t++)
    u.push(
      t === 0 ? (p.sigma * e[0]) / Math.sqrt(1 - p.rho * p.rho) : p.rho * u[t - 1] + p.sigma * e[t],
    );
  return u;
}

export function muestraAR(
  p: PGDAR,
  r = -1,
  xFija?: number[],
): { x: number[]; y: number[]; u: number[] } {
  validarAR(p);
  const x = xFija ?? regresorAR(p);
  const u = erroresAR(p, r);
  return { x, y: x.map((v, i) => p.b0 + p.b1 * v + u[i]), u };
}

/** Durbin-Watson: Σ(eₜ − eₜ₋₁)²/Σeₜ² ≈ 2(1 − ρ̂). */
export function durbinWatson(e: number[]): number {
  let num = 0;
  let den = e[0] * e[0];
  for (let t = 1; t < e.length; t++) {
    num += (e[t] - e[t - 1]) ** 2;
    den += e[t] * e[t];
  }
  return num / den;
}

/** ρ̂ = Σeₜeₜ₋₁/Σeₜ₋₁² (regresión de eₜ sobre eₜ₋₁ sin constante). */
export function rhoResiduos(e: number[]): number {
  let a = 0;
  let b = 0;
  for (let t = 1; t < e.length; t++) {
    a += e[t] * e[t - 1];
    b += e[t - 1] * e[t - 1];
  }
  return a / b;
}

/**
 * Distribución exacta del DW bajo H₀ (ρ = 0) para la X de la muestra, por simulación: el DW solo
 * depende de X y de los errores normales, así que se obtiene sin las tablas dL–dU.
 */
export function dwNula(x: number[], semilla: number, R = 500): number[] {
  const mx = media(x);
  const dx = x.map((v) => v - mx);
  const sxx = dx.reduce((s, v) => s + v * v, 0);
  const out: number[] = [];
  for (let r = 0; r < R; r++) {
    const e = perturbaciones(generador(semillaReplica(semilla + 11000, r)), 'normal', x.length);
    const me = media(e);
    const b = dx.reduce((s, v, i) => s + v * (e[i] - me), 0) / sxx;
    out.push(durbinWatson(e.map((v, i) => v - me - b * dx[i])));
  }
  return out.sort((a, b) => a - b);
}

/** Cuantil de un vector ordenado (interpolación lineal). */
export function cuantil(ordenado: number[], q: number): number {
  const i = q * (ordenado.length - 1);
  const a = Math.floor(i);
  const b = Math.min(a + 1, ordenado.length - 1);
  return ordenado[a] + (i - a) * (ordenado[b] - ordenado[a]);
}

/**
 * Breusch-Godfrey de orden 1 (Maddala, 6.8): regresión de eₜ sobre 1, xₜ y eₜ₋₁ (con e₀ = 0);
 * LM = n·R² ~ χ²(1). Vale aunque haya variable dependiente rezagada, a diferencia del DW.
 */
export function breuschGodfrey(x: number[], e: number[]): { LM: number; p: number } {
  const aux = mco(
    x.map((v, t) => [1, v, t === 0 ? 0 : e[t - 1]]),
    e,
  );
  const LM = x.length * aux.r2;
  return { LM, p: chi2Cola(LM, 1) };
}

/**
 * Cochrane-Orcutt iterativo (Maddala, 6.4): estima ρ con los residuos, transforma
 * yₜ − ρyₜ₋₁ = β₀(1 − ρ) + β₁(xₜ − ρxₜ₋₁) + εₜ (se pierde la primera observación) y repite hasta
 * que ρ no cambie.
 */
export function cochraneOrcutt(
  x: number[],
  y: number[],
  maxIter = 50,
  pruebas = true,
): { b: number[]; ee: number[]; rho: number; iter: number; r?: ResultadoMCO } {
  const c = coRapido(x, y, maxIter, pruebas ? 1e-10 : 1e-7);
  if (!pruebas) return { b: [c.b0, c.b1], ee: [NaN, c.ee1], rho: c.rho, iter: c.iter };
  const u = c.usado;
  // yₜ* = β₀(1 − ρ) + β₁xₜ* + εₜ: la constante de la regresión transformada es (1 − ρ).
  const r = mco(
    x.slice(1).map((v, t) => [1 - u, v - u * x[t]]),
    y.slice(1).map((v, t) => v - u * y[t]),
  );
  return { b: r.b, ee: r.ee, rho: c.rho, iter: c.iter, r };
}

/** Iteraciones de Cochrane-Orcutt en forma cerrada y sin copiar arreglos (el Monte Carlo las repite miles de veces). */
function coRapido(
  x: number[],
  y: number[],
  maxIter: number,
  tol: number,
): { b0: number; b1: number; ee1: number; rho: number; usado: number; iter: number } {
  const n = x.length;
  const acotar = (v: number) => Math.max(-0.999, Math.min(0.999, v));
  const rhoDe = (b0: number, b1: number) => {
    let num = 0;
    let den = 0;
    let ant = y[0] - b0 - b1 * x[0];
    for (let t = 1; t < n; t++) {
      const e = y[t] - b0 - b1 * x[t];
      num += e * ant;
      den += ant * ant;
      ant = e;
    }
    return acotar(num / den);
  };
  const ajuste = (rh: number) => {
    let sx = 0;
    let sy = 0;
    for (let t = 1; t < n; t++) {
      sx += x[t] - rh * x[t - 1];
      sy += y[t] - rh * y[t - 1];
    }
    const m = n - 1;
    const mx = sx / m;
    const my = sy / m;
    let sxx = 0;
    let sxy = 0;
    for (let t = 1; t < n; t++) {
      const dx = x[t] - rh * x[t - 1] - mx;
      sxx += dx * dx;
      sxy += dx * (y[t] - rh * y[t - 1] - my);
    }
    const b1 = sxy / sxx;
    return { a: my - b1 * mx, b1, sxx };
  };
  const ols = simpleRapida(x, y);
  let rho = rhoDe(ols.b0, ols.b1);
  let usado = rho;
  let est = { a: 0, b1: 0, sxx: 1 };
  let iter = 0;
  while (iter < maxIter) {
    iter++;
    usado = rho;
    est = ajuste(usado);
    const nuevo = rhoDe(est.a / (1 - usado), est.b1);
    const fin = Math.abs(nuevo - rho) < tol;
    rho = nuevo;
    if (fin) break;
  }
  let scr = 0;
  for (let t = 1; t < n; t++) {
    const e = y[t] - usado * y[t - 1] - est.a - est.b1 * (x[t] - usado * x[t - 1]);
    scr += e * e;
  }
  return {
    b0: est.a / (1 - usado),
    b1: est.b1,
    ee1: Math.sqrt(scr / (n - 3) / est.sxx),
    rho,
    usado,
    iter,
  };
}

export interface ReplicaAR {
  bMCO: number;
  eeMCO: number;
  bCO: number;
  eeCO: number;
}

export function montecarloAR(p: PGDAR, R: number): ReplicaAR[] {
  validarAR(p);
  if (!(R >= 1 && R <= 20000 && Number.isInteger(R)))
    throw new ErrorParametro('El número de réplicas debe ser un entero entre 1 y 20 000.');
  const out: ReplicaAR[] = [];
  const x = regresorAR(p);
  for (let r = 0; r < R; r++) {
    const m = muestraAR(p, r, x);
    const o = simpleRapida(m.x, m.y);
    const c = cochraneOrcutt(m.x, m.y, 20, false);
    out.push({ bMCO: o.b1, eeMCO: o.ee1, bCO: c.b[1], eeCO: c.ee[1] });
  }
  return out;
}
