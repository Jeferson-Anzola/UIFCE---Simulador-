/**
 * Macro 3 · Modelo de crecimiento de Solow-Swan con progreso técnico (Sala-i-Martin, cap. 1;
 * Aghion y Howitt, 2009, sección 1.2).
 *   k y y por trabajador efectivo; y = A·k^α,   k̇ = s·y − (n + g + δ)·k
 *   Estado estacionario: k* = (s·A/(n + g + δ))^{1/(1−α)}
 *   Regla de oro: f'(k) = n + g + δ ⇒ k_oro = (α·A/(n + g + δ))^{1/(1−α)}, s_oro = α.
 *   Tasa de crecimiento del capital (diagrama de Sala-i-Martin): γ_k = s·A·k^{α−1} − (n + g + δ).
 *   Transición exacta (Cobb-Douglas): k(t)^{1−α} = k*^{1−α} + (k₀^{1−α} − k*^{1−α})·e^{−(1−α)(n+g+δ)t}.
 *   Con g = 0 se recupera el modelo sin progreso técnico.
 */
import { ErrorParametro, enIntervalo, noNegativo, positivo } from '../../core/errores';

export interface ParamsSolow {
  A: number;
  alpha: number;
  s: number;
  delta: number;
  n: number;
  /** Crecimiento del progreso técnico que aumenta el trabajo (opcional; 0 si falta). */
  g?: number;
}

/** Tasa de reposición n + g + δ. */
export const reposicion = (p: ParamsSolow): number => p.delta + p.n + (p.g ?? 0);

export interface ResSolow {
  k: number;
  y: number;
  c: number;
  i: number;
  kOro: number;
  yOro: number;
  cOro: number;
  sOro: number;
  /** Velocidad de convergencia β = (1 − α)(n + g + δ) (exacta en la variable k^{1−α}). */
  lambda: number;
  /** Tiempo para cerrar la mitad de la distancia a k*: ln 2 / λ. */
  vidaMedia: number;
}

export function validarSolow(p: ParamsSolow): void {
  positivo('A', p.A);
  enIntervalo('α', p.alpha, 0, 1);
  enIntervalo('s', p.s, 0, 1, false);
  noNegativo('δ', p.delta);
  if (p.n === null || p.n === undefined || !Number.isFinite(p.n))
    throw new ErrorParametro('n debe ser un número finito.');
  if (p.g !== undefined && (p.g === null || !Number.isFinite(p.g)))
    throw new ErrorParametro('g debe ser un número finito.');
  if (!(reposicion(p) > 0))
    throw new ErrorParametro(
      `n + g + δ debe ser positivo (es ${reposicion(p)}): sin reposición el capital por trabajador crece sin límite.`,
    );
}

export const produccion = (p: ParamsSolow, k: number): number => p.A * Math.pow(k, p.alpha);

/** Tasa de crecimiento del capital por trabajador efectivo: s·A·k^{α−1} − (n + g + δ). */
export const tasaCapital = (p: ParamsSolow, k: number): number =>
  p.s * p.A * Math.pow(k, p.alpha - 1) - reposicion(p);

export function estadoEstacionario(p: ParamsSolow): ResSolow {
  validarSolow(p);
  const dn = reposicion(p);
  const e = 1 / (1 - p.alpha);
  const k = Math.pow((p.s * p.A) / dn, e);
  const y = produccion(p, k);
  const kOro = Math.pow((p.alpha * p.A) / dn, e);
  const yOro = produccion(p, kOro);
  const lambda = (1 - p.alpha) * dn;
  return {
    k,
    y,
    c: (1 - p.s) * y,
    i: p.s * y,
    kOro,
    yOro,
    cOro: yOro - dn * kOro,
    sOro: p.alpha,
    lambda,
    vidaMedia: Math.log(2) / lambda,
  };
}

/** Capital por trabajador efectivo en t partiendo de k₀ (solución exacta de la ecuación de Bernoulli). */
export function capitalEn(p: ParamsSolow, k0: number, t: number): number {
  validarSolow(p);
  positivo('k₀', k0);
  const b = 1 - p.alpha;
  const kss = estadoEstacionario(p).k;
  const z =
    Math.pow(kss, b) + (Math.pow(k0, b) - Math.pow(kss, b)) * Math.exp(-b * reposicion(p) * t);
  return Math.pow(z, 1 / b);
}

export interface PuntoTrayectoria {
  t: number;
  k: number;
  /** Producto por trabajador efectivo. */
  y: number;
  /** ln del producto por trabajador (incluye el progreso técnico: ln y + g·t). */
  lnY: number;
  /** Tasa de crecimiento del producto por trabajador: g + α·γ_k. */
  gy: number;
}

/** Trayectoria de la economía desde k₀ en una malla de tiempo [0, T]. */
export function trayectoria(
  p: ParamsSolow,
  k0: number,
  T: number,
  puntos = 121,
): PuntoTrayectoria[] {
  const out: PuntoTrayectoria[] = [];
  for (let i = 0; i < puntos; i++) {
    const t = (T * i) / (puntos - 1);
    const k = capitalEn(p, k0, t);
    const y = produccion(p, k);
    out.push({
      t,
      k,
      y,
      lnY: Math.log(y) + (p.g ?? 0) * t,
      gy: (p.g ?? 0) + p.alpha * tasaCapital(p, k),
    });
  }
  return out;
}
