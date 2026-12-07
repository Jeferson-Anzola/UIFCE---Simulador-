/**
 * Econometría 1 · Regresión múltiple con dos regresores Y = β₀ + β₁X₁ + β₂X₂ + u (Maddala, 1992,
 * cap. 4 y 7): variable omitida e irrelevante, multicolinealidad, regresión ridge y prueba F.
 *
 * PGD: X₁ = μ₁ + s₁z₁ y X₂ = μ₂ + s₂(ρz₁ + √(1 − ρ²)z₂), así que corr(X₁, X₂) = ρ en la población.
 * Las X son fijas en las réplicas de Monte Carlo; solo cambian los errores.
 */
import { ErrorParametro } from '../../core/errores';
import { Matriz, inversa, media } from './algebra';
import { generador, normal, perturbaciones, semillaReplica } from './azar';
import { fInv } from './distribuciones';
import { ResultadoMCO, mco, pruebaF } from './mco';

export interface PGDMultiple {
  b0: number;
  b1: number;
  b2: number;
  rho: number;
  sigma: number;
  n: number;
  s1: number;
  s2: number;
  semilla: number;
}

export const MU1 = 10;
export const MU2 = 10;

export function validar(p: PGDMultiple): void {
  if (![p.b0, p.b1, p.b2, p.rho, p.sigma, p.n, p.s1, p.s2, p.semilla].every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 5 && p.n <= 2000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El tamaño de muestra n debe ser un entero entre 5 y 2000.');
  if (!(Math.abs(p.rho) < 1))
    throw new ErrorParametro(
      'La correlación ρ debe estar estrictamente entre −1 y 1 (con |ρ| = 1 hay multicolinealidad perfecta).',
    );
  if (!(p.sigma > 0 && p.sigma <= 1e4))
    throw new ErrorParametro('La desviación del error σ debe ser positiva.');
  if (!(p.s1 > 0 && p.s2 > 0 && p.s1 <= 1e4 && p.s2 <= 1e4))
    throw new ErrorParametro('Las dispersiones de X₁ y X₂ deben ser positivas.');
  if (Math.max(Math.abs(p.b0), Math.abs(p.b1), Math.abs(p.b2)) > 1e6)
    throw new ErrorParametro('Los coeficientes son demasiado grandes.');
}

export function regresores(p: PGDMultiple): { x1: number[]; x2: number[] } {
  const u = generador(p.semilla);
  const x1: number[] = [];
  const x2: number[] = [];
  const c = Math.sqrt(1 - p.rho * p.rho);
  for (let i = 0; i < p.n; i++) {
    const z1 = normal(u);
    const z2 = normal(u);
    x1.push(MU1 + p.s1 * z1);
    x2.push(MU2 + p.s2 * (p.rho * z1 + c * z2));
  }
  return { x1, x2 };
}

export function erroresM(p: PGDMultiple, r = -1): number[] {
  const u = generador(semillaReplica(p.semilla + 5000, r < 0 ? 999_983 : r));
  return perturbaciones(u, 'normal', p.n).map((e) => p.sigma * e);
}

export interface MuestraM {
  x1: number[];
  x2: number[];
  y: number[];
}

export function muestraM(p: PGDMultiple, r = -1): MuestraM {
  validar(p);
  const { x1, x2 } = regresores(p);
  const u = erroresM(p, r);
  return { x1, x2, y: x1.map((v, i) => p.b0 + p.b1 * v + p.b2 * x2[i] + u[i]) };
}

export const disenoLargo = (m: { x1: number[]; x2: number[] }): Matriz =>
  m.x1.map((v, i) => [1, v, m.x2[i]]);
export const disenoCorto = (m: { x1: number[] }): Matriz => m.x1.map((v) => [1, v]);

export const larga = (m: MuestraM): ResultadoMCO => mco(disenoLargo(m), m.y);
export const corta = (m: MuestraM): ResultadoMCO => mco(disenoCorto(m), m.y);

/** Momentos centrados de los regresores: S₁₁, S₂₂, S₁₂ y r₁₂. */
export function momentosX(
  x1: number[],
  x2: number[],
): { s11: number; s22: number; s12: number; r12: number } {
  const m1 = media(x1);
  const m2 = media(x2);
  let s11 = 0;
  let s22 = 0;
  let s12 = 0;
  for (let i = 0; i < x1.length; i++) {
    const a = x1[i] - m1;
    const b = x2[i] - m2;
    s11 += a * a;
    s22 += b * b;
    s12 += a * b;
  }
  return { s11, s22, s12, r12: s12 / Math.sqrt(s11 * s22) };
}

/**
 * Sesgo por variable omitida (condicional en X): E[β̃₁] = β₁ + β₂·δ̂, con δ̂ = S₁₂/S₁₁ la pendiente de
 * la regresión auxiliar de X₂ sobre X₁ (Maddala, 4.9). En la población δ = ρ·s₂/s₁.
 */
export function sesgoOmitida(p: PGDMultiple): {
  delta: number;
  sesgo: number;
  deltaPob: number;
  sesgoPob: number;
} {
  const { x1, x2 } = regresores(p);
  const k = momentosX(x1, x2);
  const delta = k.s12 / k.s11;
  return {
    delta,
    sesgo: p.b2 * delta,
    deltaPob: (p.rho * p.s2) / p.s1,
    sesgoPob: (p.b2 * p.rho * p.s2) / p.s1,
  };
}

/** Varianzas verdaderas (σ conocida, X fija) de β̂₁ en la regresión larga y de β̃₁ en la corta. */
export function varianzas(p: PGDMultiple): {
  larga: number;
  corta: number;
  fiv: number;
  r12: number;
} {
  const { x1, x2 } = regresores(p);
  const k = momentosX(x1, x2);
  const s2 = p.sigma * p.sigma;
  return {
    larga: s2 / (k.s11 * (1 - k.r12 * k.r12)),
    corta: s2 / k.s11,
    fiv: 1 / (1 - k.r12 * k.r12),
    r12: k.r12,
  };
}

export interface ReplicaM {
  b1L: number;
  b2L: number;
  b1C: number;
}

/** Monte Carlo con X fija: β̂₁ y β̂₂ de la regresión larga y β̃₁ de la corta en cada réplica. */
export function montecarloM(p: PGDMultiple, R: number): ReplicaM[] {
  validar(p);
  if (!(R >= 1 && R <= 20000 && Number.isInteger(R)))
    throw new ErrorParametro('El número de réplicas debe ser un entero entre 1 y 20 000.');
  const { x1, x2 } = regresores(p);
  const m1 = media(x1);
  const m2 = media(x2);
  const d1 = x1.map((v) => v - m1);
  const d2 = x2.map((v) => v - m2);
  const k = momentosX(x1, x2);
  const det = k.s11 * k.s22 - k.s12 * k.s12;
  const out: ReplicaM[] = [];
  for (let r = 0; r < R; r++) {
    const u = erroresM(p, r);
    // Con regresores centrados, el intercepto y la media de Y no afectan a las pendientes.
    let s1y = 0;
    let s2y = 0;
    for (let i = 0; i < p.n; i++) {
      const yc = p.b1 * d1[i] + p.b2 * d2[i] + u[i];
      s1y += d1[i] * yc;
      s2y += d2[i] * yc;
    }
    out.push({
      b1L: (k.s22 * s1y - k.s12 * s2y) / det,
      b2L: (k.s11 * s2y - k.s12 * s1y) / det,
      b1C: s1y / k.s11,
    });
  }
  return out;
}

/** Media y desviación estándar muestral. */
export function resumen(v: number[]): { media: number; de: number } {
  const m = media(v);
  return {
    media: m,
    de: Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, v.length - 1)),
  };
}

/**
 * Elipse de confianza conjunta de (β₁, β₂) al nivel 1 − α: (b − β̂)′V⁻¹(b − β̂) ≤ 2·F(1 − α; 2, n − k)
 * (Maddala, 4.8). Devuelve los puntos del contorno.
 */
export function elipse(
  r: ResultadoMCO,
  alfa: number,
  puntos = 120,
): { x: number[]; y: number[]; c: number } {
  const V = [
    [r.varcov[1][1], r.varcov[1][2]],
    [r.varcov[2][1], r.varcov[2][2]],
  ];
  const c = 2 * fInv(1 - alfa, 2, r.gl);
  const l11 = Math.sqrt(V[0][0]);
  const l21 = V[1][0] / l11;
  const l22 = Math.sqrt(Math.max(V[1][1] - l21 * l21, 0));
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i <= puntos; i++) {
    const t = (2 * Math.PI * i) / puntos;
    const a = Math.sqrt(c) * Math.cos(t);
    const b = Math.sqrt(c) * Math.sin(t);
    x.push(r.b[1] + l11 * a);
    y.push(r.b[2] + l21 * a + l22 * b);
  }
  return { x, y, c };
}

/** ¿El punto (b₁, b₂) está dentro de la elipse de confianza? */
export function dentroElipse(r: ResultadoMCO, alfa: number, b1: number, b2: number): boolean {
  const V = inversa([
    [r.varcov[1][1], r.varcov[1][2]],
    [r.varcov[2][1], r.varcov[2][2]],
  ]);
  const d = [b1 - r.b[1], b2 - r.b[2]];
  const q = d[0] * (V[0][0] * d[0] + V[0][1] * d[1]) + d[1] * (V[1][0] * d[0] + V[1][1] * d[1]);
  return q <= 2 * fInv(1 - alfa, 2, r.gl);
}

/* ------------------------------------------------------------------ ridge */

/**
 * Regresión ridge en la forma estandarizada de Maddala (7.5): b* = (R + kI)⁻¹r_xy con R la matriz de
 * correlaciones de los regresores; se devuelve en las unidades originales. k = 0 es MCO.
 */
export function ridge(
  m: { x1: number[]; x2: number[]; y: number[] },
  k: number,
): { b1: number; b2: number } {
  const q = momentosX(m.x1, m.x2);
  const my = media(m.y);
  const m1 = media(m.x1);
  const m2 = media(m.x2);
  let s1y = 0;
  let s2y = 0;
  m.y.forEach((v, i) => {
    s1y += (m.x1[i] - m1) * (v - my);
    s2y += (m.x2[i] - m2) * (v - my);
  });
  return ridgeMomentos(q, s1y, s2y, k);
}

/** Ridge a partir de los momentos centrados S₁₁, S₂₂, r₁₂, S₁y y S₂y. */
export function ridgeMomentos(
  q: { s11: number; s22: number; r12: number },
  s1y: number,
  s2y: number,
  k: number,
): { b1: number; b2: number } {
  if (!(k >= 0 && Number.isFinite(k)))
    throw new ErrorParametro('La constante ridge k debe ser no negativa.');
  // En unidades estandarizadas (dividiendo por √Sⱼⱼ): R = [[1, r], [r, 1]], c = (S₁y/√S₁₁, S₂y/√S₂₂).
  const c1 = s1y / Math.sqrt(q.s11);
  const c2 = s2y / Math.sqrt(q.s22);
  const a = 1 + k;
  const det = a * a - q.r12 * q.r12;
  const g1 = (a * c1 - q.r12 * c2) / det;
  const g2 = (a * c2 - q.r12 * c1) / det;
  return { b1: g1 / Math.sqrt(q.s11), b2: g2 / Math.sqrt(q.s22) };
}

/** ECM de β̂₁ ridge por Monte Carlo (X fija): sesgo², varianza y ECM para cada k. */
export function ecmRidge(
  p: PGDMultiple,
  ks: number[],
  R: number,
): { k: number; sesgo2: number; varianza: number; ecm: number }[] {
  validar(p);
  const { x1, x2 } = regresores(p);
  const q = momentosX(x1, x2);
  const m1 = media(x1);
  const m2 = media(x2);
  const d1 = x1.map((v) => v - m1);
  const d2 = x2.map((v) => v - m2);
  const acum = ks.map(() => [] as number[]);
  for (let r = 0; r < R; r++) {
    const u = erroresM(p, r);
    let s1y = 0;
    let s2y = 0;
    for (let i = 0; i < p.n; i++) {
      const yc = p.b1 * d1[i] + p.b2 * d2[i] + u[i];
      s1y += d1[i] * yc;
      s2y += d2[i] * yc;
    }
    ks.forEach((k, j) => acum[j].push(ridgeMomentos(q, s1y, s2y, k).b1));
  }
  return ks.map((k, j) => {
    const s = resumen(acum[j]);
    const sesgo2 = (s.media - p.b1) ** 2;
    const varianza = s.de * s.de;
    return { k, sesgo2, varianza, ecm: sesgo2 + varianza };
  });
}

/* ------------------------------------------------------------------ prueba F */

export type Restriccion = 'significancia' | 'suma';

/**
 * Prueba F de H₀ contra el modelo no restringido (Maddala, 4.8):
 *  - significancia: β₁ = β₂ = 0 (el modelo restringido solo tiene constante);
 *  - suma: β₁ + β₂ = 1 (rendimientos constantes en Cobb-Douglas): Y − X₂ = β₀ + β₁(X₁ − X₂).
 */
export function pruebaRestriccion(
  m: MuestraM,
  tipo: Restriccion,
): { nr: ResultadoMCO; scrR: number; q: number; F: number; p: number; bR: number[] } {
  const nr = larga(m);
  if (tipo === 'significancia') {
    const my = media(m.y);
    const scrR = m.y.reduce((s, v) => s + (v - my) ** 2, 0);
    const f = pruebaF(scrR, nr.scr, 2, nr.gl);
    return { nr, scrR, q: 2, ...f, bR: [my, 0, 0] };
  }
  const yR = m.y.map((v, i) => v - m.x2[i]);
  const r = mco(
    m.x1.map((v, i) => [1, v - m.x2[i]]),
    yR,
  );
  const f = pruebaF(r.scr, nr.scr, 1, nr.gl);
  return { nr, scrR: r.scr, q: 1, ...f, bR: [r.b[0], r.b[1], 1 - r.b[1]] };
}
