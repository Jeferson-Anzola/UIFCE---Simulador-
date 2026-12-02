/**
 * Macro 3 · Externalidades del capital: Frankel (1962) y Romer (1986).
 * (Sala-i-Martin, cap. 2.2 y cap. 7; Aghion y Howitt, 2009, secciones 2.2–2.3.)
 *
 * Frankel (ahorro constante): cada empresa produce y_j = A·k_j^α con A = A₀·K^η; en agregado
 *   Y = A·K^{α+η},  K̇ = s·Y − δ·K  ⇒  g_K = s·A·K^{α+η−1} − δ.
 *   α + η < 1: estado estacionario estable K* = (s·A/δ)^{1/(1−α−η)} (como Solow sin progreso técnico).
 *   α + η = 1: AK, g = s·A − δ para siempre.
 *   α + η > 1: K* existe pero es inestable (crecimiento explosivo o colapso).
 *   Transición exacta con z = K^{1−α−η}: ż = (1−α−η)·(s·A − δ·z).
 *
 * Romer (hogares que optimizan, α + η = 1, aprendizaje por la práctica): y = A·L^{1−α}·k.
 *   Mercado:        r = α·A·L^{1−α} − δ          ⇒ γ = (r − ρ)/θ   (la empresa no ve la externalidad)
 *   Planificador:   r* = A·L^{1−α} − δ           ⇒ γ* = (r* − ρ)/θ > γ
 *   Subsidio σ a la renta del capital: r = (1 + σ)·α·A·L^{1−α} − δ; σ* = (1 − α)/α replica al planificador.
 *   Efecto escala: γ crece con L.
 */
import { ErrorParametro, enIntervalo, noNegativo, positivo } from '../../core/errores';

export interface ParamsFrankel {
  A: number;
  alpha: number;
  eta: number;
  s: number;
  delta: number;
}

export function validarFrankel(p: ParamsFrankel): void {
  positivo('A', p.A);
  enIntervalo('α', p.alpha, 0, 1);
  noNegativo('η', p.eta);
  enIntervalo('s', p.s, 0, 1, false);
  noNegativo('δ', p.delta);
}

export const retornosSociales = (p: ParamsFrankel): number => p.alpha + p.eta;

export type Caso = 'decrecientes' | 'constantes' | 'crecientes';
export const caso = (p: ParamsFrankel): Caso => {
  const e = retornosSociales(p);
  return Math.abs(e - 1) < 1e-9 ? 'constantes' : e < 1 ? 'decrecientes' : 'crecientes';
};

export const tasaCapitalF = (p: ParamsFrankel, K: number): number =>
  p.s * p.A * Math.pow(K, p.alpha + p.eta - 1) - p.delta;

/** K* (estable si α + η < 1, inestable si > 1); null en el caso AK o sin depreciación. */
export function capitalEstacionario(p: ParamsFrankel): number | null {
  validarFrankel(p);
  if (caso(p) === 'constantes' || p.delta === 0) return null;
  return Math.pow((p.s * p.A) / p.delta, 1 / (1 - p.alpha - p.eta));
}

/** K(t) desde K₀; devuelve Infinity tras una explosión y 0 tras un colapso. */
export function capitalEnF(p: ParamsFrankel, K0: number, t: number): number {
  validarFrankel(p);
  positivo('K₀', K0);
  if (caso(p) === 'constantes') return K0 * Math.exp((p.s * p.A - p.delta) * t);
  const b = 1 - p.alpha - p.eta;
  const z0 = Math.pow(K0, b);
  const z =
    p.delta === 0
      ? z0 + b * p.s * p.A * t
      : (p.s * p.A) / p.delta + (z0 - (p.s * p.A) / p.delta) * Math.exp(-b * p.delta * t);
  if (b > 0) return Math.pow(Math.max(z, 0), 1 / b);
  // b < 0: K = z^{1/b}; z → 0⁺ es explosión (K → ∞) y z → ∞ es colapso (K → 0).
  if (z <= 0) return Infinity;
  return Math.pow(z, 1 / b);
}

export interface ParamsRomer {
  A: number;
  alpha: number;
  L: number;
  delta: number;
  rho: number;
  theta: number;
  /** Subsidio a la renta del capital financiado con impuestos de suma fija. */
  sigma: number;
}

export interface ResRomer {
  /** Producto marginal social del capital: A·L^{1−α}. */
  Asoc: number;
  rMercado: number;
  rPlan: number;
  gMercado: number;
  gPlan: number;
  /** Subsidio óptimo (1 − α)/α. */
  sigmaOpt: number;
  /** Consumo por unidad de capital en el mercado y con el planificador. */
  cKMercado: number;
  cKPlan: number;
  /** Ahorro bruto (γ + δ)/A·L^{1−α}. */
  sMercado: number;
  sPlan: number;
}

export function resolverRomer(p: ParamsRomer): ResRomer {
  positivo('A', p.A);
  enIntervalo('α', p.alpha, 0, 1);
  positivo('L', p.L);
  noNegativo('δ', p.delta);
  positivo('ρ', p.rho);
  positivo('θ', p.theta);
  noNegativo('σ', p.sigma);
  const Asoc = p.A * Math.pow(p.L, 1 - p.alpha);
  const rMercado = (1 + p.sigma) * p.alpha * Asoc - p.delta;
  const rPlan = Asoc - p.delta;
  const gMercado = (rMercado - p.rho) / p.theta;
  const gPlan = (rPlan - p.rho) / p.theta;
  const cKMercado = Asoc - p.delta - gMercado;
  const cKPlan = Asoc - p.delta - gPlan;
  // Transversalidad del planificador (la más exigente sin subsidio): Asoc − δ > γ*, es decir, c/k > 0.
  if (!(cKPlan > 0))
    throw new ErrorParametro(
      `El planificador no tiene solución acotada (c/k = ${cKPlan.toFixed(4)} ≤ 0): la utilidad sería infinita. Sube ρ o θ, o baja A o L.`,
    );
  if (!(cKMercado > 0))
    throw new ErrorParametro(
      'Con ese subsidio el consumo por unidad de capital del mercado sería negativo: baja σ.',
    );
  return {
    Asoc,
    rMercado,
    rPlan,
    gMercado,
    gPlan,
    sigmaOpt: (1 - p.alpha) / p.alpha,
    cKMercado,
    cKPlan,
    sMercado: (gMercado + p.delta) / Asoc,
    sPlan: (gPlan + p.delta) / Asoc,
  };
}
