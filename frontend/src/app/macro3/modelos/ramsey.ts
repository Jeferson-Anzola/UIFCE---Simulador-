/**
 * Macro 3 · Modelo de Ramsey-Cass-Koopmans, con y sin progreso técnico exógeno (Sala-i-Martin, cap. 3;
 * Aghion y Howitt, 2009, sección 1.3).
 *
 * En unidades de trabajo eficiente (k̂ = K/(A·L), ĉ = C/(A·L), A crece a x):
 *   ŷ = A·k̂^α
 *   k̂̇ = A·k̂^α − ĉ − (x + n + δ)·k̂                          (restricción de recursos)
 *   ĉ̇/ĉ = (α·A·k̂^(α−1) − δ − ρ − θ·x)/θ                       (Euler)
 * con U = ∫ e^{−(ρ−n)t} (c^{1−θ} − 1)/(1 − θ) dt. Con x = 0 es el Ramsey básico.
 *
 * Estado estacionario:  α·A·k̂*^(α−1) = δ + ρ + θx   (regla de oro modificada)
 *                        ĉ* = A·k̂*^α − (x + n + δ)·k̂*,   s* = α·(x + n + δ)/(δ + ρ + θx).
 * Transversalidad: ρ − n > (1 − θ)·x  ⇔  r* > x + n  ⇔  k̂* < k̂ de la regla de oro.
 * La senda de silla se obtiene integrando hacia atrás desde el estado estacionario sobre el vector
 * propio estable del sistema linealizado.
 */
import { ErrorParametro, noNegativo, positivo } from '../../core/errores';

export interface ParamsRamsey {
  A: number;
  alpha: number;
  delta: number;
  n: number;
  rho: number;
  theta: number;
  /** Tasa de progreso técnico exógeno (0 = Ramsey básico). */
  x: number;
}

export interface ResRamsey {
  k: number;
  c: number;
  y: number;
  /** Tipo de interés real r* = α·A·k*^(α−1) − δ = ρ + θx. */
  r: number;
  /** Tasa de ahorro bruta s* = 1 − c* / y*. */
  s: number;
  kOro: number;
  cOro: number;
  /** ρ − n − (1 − θ)·x: margen de la condición de transversalidad (> 0). */
  margen: number;
  /** Raíz estable del sistema linealizado (< 0): velocidad de convergencia. */
  lambda: number;
  /** Pendiente de la senda de silla en el estado estacionario, dĉ/dk̂. */
  pendiente: number;
  vidaMedia: number;
}

export function validar(p: ParamsRamsey): void {
  positivo('A', p.A);
  if (!(p.alpha > 0 && p.alpha < 1)) throw new ErrorParametro('α debe estar entre 0 y 1.');
  noNegativo('δ', p.delta);
  if (!Number.isFinite(p.n)) throw new ErrorParametro('n debe ser un número finito.');
  positivo('ρ', p.rho);
  positivo('θ', p.theta);
  noNegativo('x', p.x);
  if (p.x + p.n + p.delta <= 0)
    throw new ErrorParametro('x + n + δ debe ser positivo para que exista estado estacionario.');
  const margen = p.rho - p.n - (1 - p.theta) * p.x;
  if (margen <= 0)
    throw new ErrorParametro(
      `No se cumple la condición de transversalidad: ρ − n − (1 − θ)·x = ${margen.toFixed(4)} ≤ 0 (la utilidad sería infinita). Sube ρ o θ.`,
    );
}

export const produccion = (p: ParamsRamsey, k: number): number => p.A * Math.pow(k, p.alpha);
export const pmk = (p: ParamsRamsey, k: number): number => p.alpha * p.A * Math.pow(k, p.alpha - 1);
const rep = (p: ParamsRamsey): number => p.x + p.n + p.delta;
/** Locus k̂̇ = 0: ĉ = A·k̂^α − (x + n + δ)·k̂. */
export const locusK = (p: ParamsRamsey, k: number): number => produccion(p, k) - rep(p) * k;
export const kPunto = (p: ParamsRamsey, k: number, c: number): number => locusK(p, k) - c;
export const cPunto = (p: ParamsRamsey, k: number, c: number): number =>
  (c * (pmk(p, k) - p.delta - p.rho - p.theta * p.x)) / p.theta;

export function estadoEstacionario(p: ParamsRamsey): ResRamsey {
  validar(p);
  const a = p.alpha;
  const k = Math.pow((a * p.A) / (p.delta + p.rho + p.theta * p.x), 1 / (1 - a));
  const y = produccion(p, k);
  const c = y - rep(p) * k;
  const kOro = Math.pow((a * p.A) / rep(p), 1 / (1 - a));
  const margen = p.rho - p.n - (1 - p.theta) * p.x;
  // Jacobiano en (k*, c*): [[margen, −1], [c*·f''(k*)/θ, 0]].
  const f2 = a * (a - 1) * p.A * Math.pow(k, a - 2);
  const det = (c * f2) / p.theta; // < 0
  const lambda = (margen - Math.sqrt(margen * margen - 4 * det)) / 2;
  return {
    k,
    c,
    y,
    r: pmk(p, k) - p.delta,
    s: 1 - c / y,
    kOro,
    cOro: locusK(p, kOro),
    margen,
    lambda,
    pendiente: margen - lambda,
    vidaMedia: Math.log(2) / -lambda,
  };
}

export interface Senda {
  k: number[];
  c: number[];
}

/**
 * Senda de silla en [kmin, kmax], ordenada por k̂. Se integra el sistema hacia atrás en el tiempo
 * (RK4) desde (k*, c*) ± ε·v, con v el vector propio estable; las ramas se alejan del estado
 * estacionario y recorren la variedad estable.
 */
export function sendaSilla(p: ParamsRamsey, kmin: number, kmax: number): Senda {
  const e = estadoEstacionario(p);
  const f = (k: number, c: number): [number, number] => [-kPunto(p, k, c), -cPunto(p, k, c)];
  const norma = Math.hypot(1, e.pendiente);
  const rama = (signo: number): [number, number][] => {
    const eps = 1e-6 * e.k * signo;
    let k = e.k + eps / norma;
    let c = e.c + (eps * e.pendiente) / norma;
    const pts: [number, number][] = [];
    const techo = 50 * (produccion(p, kmax) + 1);
    for (let i = 0; i < 20000; i++) {
      pts.push([k, c]);
      if (k <= kmin || k >= kmax || c <= 0 || c > techo) break;
      const k1 = f(k, c);
      // Paso adaptativo: cada paso mueve k y c como mucho ~1 % (o 1 % de la escala 1/|λ| cerca de E*).
      const h = 0.01 / Math.max(-e.lambda, Math.abs(k1[0] / k) + Math.abs(k1[1] / c));
      const k2 = f(k + (h / 2) * k1[0], c + (h / 2) * k1[1]);
      const k3 = f(k + (h / 2) * k2[0], c + (h / 2) * k2[1]);
      const k4 = f(k + h * k3[0], c + h * k3[1]);
      const kn = k + (h / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
      const cn = c + (h / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
      if (!Number.isFinite(kn) || !Number.isFinite(cn) || kn <= 0) break;
      k = kn;
      c = cn;
    }
    return pts;
  };
  const bajo = rama(-1).reverse();
  const alto = rama(1);
  const pts = [...bajo, [e.k, e.c] as [number, number], ...alto];
  return { k: pts.map((q) => q[0]), c: pts.map((q) => q[1]) };
}

/** Consumo sobre la senda de silla en k̂ (interpolación lineal; null fuera del tramo calculado). */
export function consumoSilla(s: Senda, k: number): number | null {
  const ks = s.k;
  if (!(k >= ks[0] && k <= ks[ks.length - 1])) return null;
  let lo = 0;
  let hi = ks.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (ks[m] <= k) lo = m;
    else hi = m;
  }
  const w = ks[hi] === ks[lo] ? 0 : (k - ks[lo]) / (ks[hi] - ks[lo]);
  return s.c[lo] + w * (s.c[hi] - s.c[lo]);
}

export interface PuntoRamsey {
  t: number;
  k: number;
  c: number;
  y: number;
  /** Tasa de ahorro bruta 1 − ĉ/ŷ. */
  s: number;
  r: number;
  /** ln del producto por persona: ln ŷ + x·t (con A(0) = 1). */
  lnY: number;
}

/**
 * Transición desde k̂₀: el consumo salta a la senda de silla y k̂ sigue k̂̇ = f(k̂) − ĉ(k̂) − (x + n + δ)k̂
 * (ecuación escalar estable, RK4).
 */
export function transicion(
  p: ParamsRamsey,
  k0: number,
  T: number,
  puntos = 201,
  silla?: Senda,
): PuntoRamsey[] {
  const e = estadoEstacionario(p);
  const senda = silla ?? sendaSilla(p, Math.min(k0, e.k) * 0.5, Math.max(k0, e.k) * 1.5);
  const cS = (k: number) => consumoSilla(senda, k) ?? e.c;
  const g = (k: number) => kPunto(p, k, cS(k));
  const sub = 8;
  const h = T / ((puntos - 1) * sub);
  let k = k0;
  const out: PuntoRamsey[] = [];
  for (let i = 0; i < puntos; i++) {
    const t = (i * T) / (puntos - 1);
    const c = cS(k);
    const y = produccion(p, k);
    out.push({ t, k, c, y, s: 1 - c / y, r: pmk(p, k) - p.delta, lnY: Math.log(y) + p.x * t });
    for (let j = 0; j < sub && i < puntos - 1; j++) {
      const a1 = g(k);
      const a2 = g(k + (h / 2) * a1);
      const a3 = g(k + (h / 2) * a2);
      const a4 = g(k + h * a3);
      k += (h / 6) * (a1 + 2 * a2 + 2 * a3 + a4);
    }
  }
  return out;
}
