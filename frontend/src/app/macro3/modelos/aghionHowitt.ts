/**
 * Macro 3 · Acumulación de capital e innovación (Aghion y Howitt, 2009, sección 5.4).
 *
 * Con L = 1 y κ = K/A el capital por trabajador efectivo:
 *   beneficio ajustado π̃(κ) = α(1 − α)·κ^α  (más capital abarata el insumo del monopolista)
 *   curva RR (investigación):  n(κ) = (σλπ̃(κ))^(1/(1−σ)),  μ(κ) = λ·n^σ,  g(κ) = μ(κ)·(γ − 1)
 *   curva KK (capital):        s·κ^(α−1) = g + δ
 * Transición en tiempo discreto: K_{t+1} = (1 − δ)K_t + s·Y_t y A_{t+1} = (1 + g_t)·A_t (promedio de
 * muchos sectores), de modo que κ_{t+1} = ((1 − δ)κ_t + s·κ_t^α)/(1 + g(κ_t)).
 */
import { ErrorParametro, noNegativo, positivo } from '../../core/errores';

export interface ParamsAH {
  alpha: number;
  sigma: number;
  lambda: number;
  gamma: number;
  s: number;
  delta: number;
}

export interface ResAH {
  kappa: number;
  g: number;
  mu: number;
  n: number;
  /** Producto por trabajador efectivo y = κ^α. */
  y: number;
}

export function validar(p: ParamsAH): void {
  if (!(p.alpha > 0 && p.alpha < 1)) throw new ErrorParametro('α debe estar entre 0 y 1.');
  if (!(p.sigma > 0 && p.sigma < 1)) throw new ErrorParametro('σ debe estar entre 0 y 1.');
  positivo('λ', p.lambda);
  if (!(p.gamma > 1) || !Number.isFinite(p.gamma))
    throw new ErrorParametro('γ debe ser mayor que 1.');
  if (!(p.s > 0 && p.s < 1)) throw new ErrorParametro('s debe estar entre 0 y 1.');
  noNegativo('δ', p.delta);
  if (p.delta > 1) throw new ErrorParametro('δ no puede superar 1 por período.');
}

export const beneficioAjustado = (p: ParamsAH, k: number): number =>
  p.alpha * (1 - p.alpha) * Math.pow(k, p.alpha);
export const investigacion = (p: ParamsAH, k: number): number =>
  Math.pow(p.sigma * p.lambda * beneficioAjustado(p, k), 1 / (1 - p.sigma));
export const frecuencia = (p: ParamsAH, k: number): number =>
  p.lambda * Math.pow(investigacion(p, k), p.sigma);
/** Curva RR: crecimiento de la productividad según κ (μ acotada en 1). */
export const curvaRR = (p: ParamsAH, k: number): number =>
  Math.min(frecuencia(p, k), 1) * (p.gamma - 1);
/** Curva KK: crecimiento que mantiene κ constante, g = s·κ^(α−1) − δ. */
export const curvaKK = (p: ParamsAH, k: number): number => p.s * Math.pow(k, p.alpha - 1) - p.delta;

export function estadoEstacionario(p: ParamsAH): ResAH {
  validar(p);
  // KK − RR es estrictamente decreciente en κ: bisección en escala logarítmica.
  const h = (k: number) => curvaKK(p, k) - curvaRR(p, k);
  let lo = 1e-12;
  let hi = 1;
  while (h(hi) > 0 && hi < 1e12) hi *= 4;
  if (h(hi) > 0) throw new ErrorParametro('No hay estado estacionario con estos parámetros.');
  for (let i = 0; i < 200; i++) {
    const m = Math.sqrt(lo * hi);
    if (h(m) > 0) lo = m;
    else hi = m;
  }
  const kappa = Math.sqrt(lo * hi);
  const mu = frecuencia(p, kappa);
  if (!(mu < 1))
    throw new ErrorParametro(
      `La probabilidad de innovar sería μ = ${mu.toFixed(3)} ≥ 1 en el estado estacionario: baja λ o γ.`,
    );
  return {
    kappa,
    g: mu * (p.gamma - 1),
    mu,
    n: investigacion(p, kappa),
    y: Math.pow(kappa, p.alpha),
  };
}

export interface PuntoAH {
  t: number;
  kappa: number;
  /** Crecimiento de la productividad en el período. */
  g: number;
  /** Crecimiento del producto por trabajador Y/L = A·κ^α. */
  gY: number;
  lnY: number;
}

/** Transición desde κ₀ (con A₀ = 1). */
export function transicion(p: ParamsAH, k0: number, T: number): PuntoAH[] {
  validar(p);
  const out: PuntoAH[] = [];
  let k = k0;
  let lnA = 0;
  for (let t = 0; t <= T; t++) {
    const g = curvaRR(p, k);
    const kn = ((1 - p.delta) * k + p.s * Math.pow(k, p.alpha)) / (1 + g);
    const gY = (1 + g) * Math.pow(kn / k, p.alpha) - 1;
    out.push({ t, kappa: k, g, gY, lnY: lnA + p.alpha * Math.log(k) });
    lnA += Math.log(1 + g);
    k = kn;
  }
  return out;
}
