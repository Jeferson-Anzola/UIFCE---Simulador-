/**
 * Macro 3 · Modelo AK con tasa de ahorro constante (Sala-i-Martin, cap. 2.1 y 2.4; Aghion y Howitt,
 * 2009, secciones 2.1–2.2) y su extensión «Sobelow» (Jones y Manuelli, 1990).
 *
 *   AK puro:  y = A·k            ⇒ γ_k = γ_y = s·A − (δ + n), sin transición.
 *   Sobelow:  y = A·k + B·k^α    ⇒ γ_k = s·(A + B·k^{α−1}) − (δ + n) → s·A − (δ + n) cuando k → ∞.
 *     Si s·A > δ + n el crecimiento es perpetuo (endógeno) aunque haya transición; si s·A < δ + n hay
 *     estado estacionario k* = (s·B/(δ + n − s·A))^{1/(1−α)}.
 *   Transición exacta (z = k^{1−α}):  ż = (1−α)·[(s·A − δ − n)·z + s·B].
 */
import { ErrorParametro, enIntervalo, noNegativo, positivo } from '../../core/errores';

export interface ParamsAK {
  A: number;
  s: number;
  delta: number;
  n: number;
  /** Peso de la parte neoclásica (0 = AK puro). */
  B: number;
  alpha: number;
}

const finito = (nombre: string, v: number) => {
  if (v === null || v === undefined || !Number.isFinite(v))
    throw new ErrorParametro(`${nombre} debe ser un número finito.`);
};

export function validarAK(p: ParamsAK): void {
  positivo('A', p.A);
  enIntervalo('s', p.s, 0, 1, false);
  noNegativo('δ', p.delta);
  finito('n', p.n);
  noNegativo('B', p.B);
  enIntervalo('α', p.alpha, 0, 1);
  if (!(p.delta + p.n >= 0)) throw new ErrorParametro('δ + n no puede ser negativo.');
}

/** Tasa de crecimiento de largo plazo s·A − (δ + n) (la del AK puro). */
export const gammaAK = (p: ParamsAK): number => p.s * p.A - p.delta - p.n;

export const produccion = (p: ParamsAK, k: number): number => p.A * k + p.B * Math.pow(k, p.alpha);

/** Producto medio del capital f(k)/k: la «curva de ahorro» del diagrama es s·f(k)/k. */
export const productoMedio = (p: ParamsAK, k: number): number =>
  p.A + p.B * Math.pow(k, p.alpha - 1);

/** γ_k = s·f(k)/k − (δ + n). */
export const tasaCapital = (p: ParamsAK, k: number): number =>
  p.s * productoMedio(p, k) - p.delta - p.n;

/** γ_y = γ_k · (A·k + α·B·k^α)/(A·k + B·k^α). */
export const tasaProducto = (p: ParamsAK, k: number): number =>
  (tasaCapital(p, k) * (p.A * k + p.alpha * p.B * Math.pow(k, p.alpha))) / produccion(p, k);

/** Estado estacionario de la versión Sobelow (null si el crecimiento es perpetuo o el modelo es AK puro). */
export function estadoEstacionario(p: ParamsAK): number | null {
  validarAK(p);
  if (p.B === 0 || gammaAK(p) >= 0) return null;
  return Math.pow((p.s * p.B) / (p.delta + p.n - p.s * p.A), 1 / (1 - p.alpha));
}

/** Capital por trabajador en t partiendo de k₀ (solución cerrada). */
export function capitalEn(p: ParamsAK, k0: number, t: number): number {
  validarAK(p);
  positivo('k₀', k0);
  const b = 1 - p.alpha;
  const a = b * gammaAK(p);
  const c = b * p.s * p.B;
  const z0 = Math.pow(k0, b);
  const z = Math.abs(a) < 1e-12 ? z0 + c * t : (z0 + c / a) * Math.exp(a * t) - c / a;
  return Math.pow(Math.max(z, 0), 1 / b);
}

export interface PuntoAK {
  t: number;
  k: number;
  lnY: number;
  gy: number;
}

export function trayectoria(p: ParamsAK, k0: number, T: number, puntos = 121): PuntoAK[] {
  const out: PuntoAK[] = [];
  for (let i = 0; i < puntos; i++) {
    const t = (T * i) / (puntos - 1);
    const k = capitalEn(p, k0, t);
    out.push({ t, k, lnY: Math.log(produccion(p, k)), gy: tasaProducto(p, k) });
  }
  return out;
}
