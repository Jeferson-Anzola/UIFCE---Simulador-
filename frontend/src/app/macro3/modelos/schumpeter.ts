/**
 * Macro 3 · Modelo schumpeteriano de escaleras de calidad (Aghion y Howitt, 2009, cap. 4).
 *
 * Producción Y = (A·L)^(1−α)·x^α; el intermedio lo vende un monopolista que usa una unidad de bien final
 * por unidad. Beneficio π·A·L con
 *   drástica (χ ≥ 1/α):     π = (1 − α)·α^((1+α)/(1−α))
 *   no drástica (χ < 1/α):  π = (χ − 1)·(α/χ)^(1/(1−α))   (precio límite χ de la franja competitiva)
 * Innovación con probabilidad μ = λ·n^σ, n = R/A* (investigación ajustada por productividad).
 * Arbitraje de la investigación: σλn^(σ−1)·π·L = 1  ⇒  n = (σλπL)^(1/(1−σ)),  μ = λ·n^σ.
 * Crecimiento medio: g = μ·(γ − 1) (frecuencia × tamaño de las innovaciones).
 * Multisectorial (4.3): cada sector innova con la misma μ; el promedio A_t crece en promedio a g.
 */
import { ErrorParametro, positivo } from '../../core/errores';

export interface ParamsSchumpeter {
  alpha: number;
  sigma: number;
  lambda: number;
  L: number;
  /** Tamaño de las innovaciones (A sube a γ·A). */
  gamma: number;
  /** Costo de la franja competitiva por unidad (protección de la propiedad / competencia). */
  chi: number;
}

export interface ResSchumpeter {
  drastica: boolean;
  pi: number;
  n: number;
  mu: number;
  g: number;
  /** Precio del monopolista: 1/α (drástica) o χ (precio límite). */
  precio: number;
}

export function validar(p: ParamsSchumpeter): void {
  if (!(p.alpha > 0 && p.alpha < 1)) throw new ErrorParametro('α debe estar entre 0 y 1.');
  if (!(p.sigma > 0 && p.sigma < 1)) throw new ErrorParametro('σ debe estar entre 0 y 1.');
  positivo('λ', p.lambda);
  positivo('L', p.L);
  if (!(p.gamma > 1) || !Number.isFinite(p.gamma))
    throw new ErrorParametro('γ debe ser mayor que 1.');
  if (!(p.chi > 1) || !Number.isFinite(p.chi)) throw new ErrorParametro('χ debe ser mayor que 1.');
}

/** Beneficio por unidad de trabajo efectivo A·L. */
export function beneficio(p: { alpha: number; chi: number }): number {
  const a = p.alpha;
  if (p.chi >= 1 / a) return (1 - a) * Math.pow(a, (1 + a) / (1 - a));
  return (p.chi - 1) * Math.pow(a / p.chi, 1 / (1 - a));
}

export function resolver(p: ParamsSchumpeter): ResSchumpeter {
  validar(p);
  const drastica = p.chi >= 1 / p.alpha;
  const pi = beneficio(p);
  const n = Math.pow(p.sigma * p.lambda * pi * p.L, 1 / (1 - p.sigma));
  const mu = p.lambda * Math.pow(n, p.sigma);
  if (!(mu < 1))
    throw new ErrorParametro(
      `La probabilidad de innovar sería μ = ${mu.toFixed(3)} ≥ 1: baja λ, L o el beneficio (el modelo supone μ < 1).`,
    );
  return { drastica, pi, n, mu, g: mu * (p.gamma - 1), precio: drastica ? 1 / p.alpha : p.chi };
}

/** Beneficio marginal de la investigación, σλn^(σ−1)·π·L (curva del panel de arbitraje). */
export const beneficioMarginal = (p: ParamsSchumpeter, n: number): number =>
  p.sigma * p.lambda * Math.pow(n, p.sigma - 1) * beneficio(p) * p.L;

/** Generador reproducible (mulberry32). */
function azar(semilla: number): () => number {
  let a = (Math.floor(semilla) >>> 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sendas simuladas de ln A_t (t = 0…T) con A₀ = 1: un sector, o el promedio de `sectores` sectores
 * (ln de la media de A_it) junto con algunos sectores individuales.
 */
export function simular(
  p: ParamsSchumpeter,
  T: number,
  semilla: number,
  sectores = 1,
  muestra = 3,
): { lnA: number[]; individuales: number[][]; innovaciones: number } {
  const { mu } = resolver(p);
  const u = azar(semilla);
  const A = new Array(sectores).fill(1);
  const lnA = [0];
  const individuales: number[][] = Array.from({ length: Math.min(muestra, sectores) }, () => [0]);
  let innovaciones = 0;
  for (let t = 1; t <= T; t++) {
    let suma = 0;
    for (let i = 0; i < sectores; i++) {
      if (u() < mu) {
        A[i] *= p.gamma;
        innovaciones++;
      }
      suma += A[i];
    }
    lnA.push(Math.log(suma / sectores));
    individuales.forEach((s, i) => s.push(Math.log(A[i])));
  }
  return { lnA, individuales, innovaciones };
}
