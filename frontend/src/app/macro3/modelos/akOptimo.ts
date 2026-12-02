/**
 * Macro 3 · Tecnología AK con hogares que optimizan (Sala-i-Martin, cap. 5; Aghion y Howitt, 2009,
 * sección 2.3 con η = 1 − α).
 *
 *   y = Ã·k,  k̇ = (Ã − δ − n)·k − c,   U = ∫ e^{−(ρ−n)t} (c^{1−θ} − 1)/(1 − θ) dt
 *   Euler:  γ = ċ/c = (r − ρ)/θ, con r = (1 − τ)(Ã − δ) el rendimiento privado neto (τ: impuesto a la
 *           renta del capital devuelto como transferencia de suma fija).
 *   Sin transición: c, k e y crecen siempre a γ; c/k = Ã − δ − n − γ es constante y la tasa de ahorro
 *   bruta s = (γ + δ + n)/Ã también.
 *   Transversalidad: r − n > γ  ⇔  ρ − n > (1 − θ)·γ (con τ = 0).
 *   Variante con capital humano (cap. 5.7): Y = A·K^α·H^{1−α}; con H/K = (1 − α)/α óptimo,
 *   Y = Ã·(K + H) con Ã = A·α^α(1 − α)^{1−α}.
 */
import { ErrorParametro, enIntervalo, noNegativo, positivo } from '../../core/errores';

export interface ParamsAKOptimo {
  A: number;
  delta: number;
  n: number;
  rho: number;
  theta: number;
  /** Impuesto a la renta del capital (0 = economía de mercado sin distorsiones = planificador). */
  tau: number;
  /** 'ak' = una sola clase de capital; 'humano' = capital físico y humano. */
  modelo: string;
  /** Participación del capital físico (solo en la variante con capital humano). */
  alpha: number;
}

export interface ResAKOptimo {
  /** Productividad efectiva Ã del capital total. */
  At: number;
  /** Rendimiento privado neto r. */
  r: number;
  gamma: number;
  /** Crecimiento del planificador (sin impuesto). */
  gammaPlan: number;
  /** Consumo por unidad de capital (la pendiente de la senda óptima en el plano k–c). */
  cK: number;
  /** Tasa de ahorro bruta (inversión / producto). */
  s: number;
  /** Relación H/K óptima (solo capital humano). */
  hK: number | null;
}

export const productividad = (p: ParamsAKOptimo): number =>
  p.modelo === 'humano'
    ? p.A * Math.pow(p.alpha, p.alpha) * Math.pow(1 - p.alpha, 1 - p.alpha)
    : p.A;

export function resolver(p: ParamsAKOptimo): ResAKOptimo {
  positivo('A', p.A);
  noNegativo('δ', p.delta);
  if (!Number.isFinite(p.n)) throw new ErrorParametro('n debe ser un número finito.');
  positivo('ρ', p.rho);
  positivo('θ', p.theta);
  noNegativo('τ', p.tau);
  if (p.tau >= 1) throw new ErrorParametro('τ debe ser menor que 1.');
  if (p.modelo === 'humano') enIntervalo('α', p.alpha, 0, 1);
  const At = productividad(p);
  const r = (1 - p.tau) * (At - p.delta);
  const gamma = (r - p.rho) / p.theta;
  const gammaPlan = (At - p.delta - p.rho) / p.theta;
  if (!(r - p.n > gamma))
    throw new ErrorParametro(
      `No se cumple la condición de transversalidad (r − n = ${(r - p.n).toFixed(4)} ≤ γ = ${gamma.toFixed(4)}): la utilidad sería infinita. Sube ρ o θ.`,
    );
  const cK = At - p.delta - p.n - gamma;
  if (!(cK > 0))
    throw new ErrorParametro('El consumo por unidad de capital sería negativo: sube ρ o baja A.');
  return {
    At,
    r,
    gamma,
    gammaPlan,
    cK,
    s: (gamma + p.delta + p.n) / At,
    hK: p.modelo === 'humano' ? (1 - p.alpha) / p.alpha : null,
  };
}
