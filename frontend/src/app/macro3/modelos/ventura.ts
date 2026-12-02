/**
 * Macro 3 · Modelo AK abierto de Acemoglu y Ventura (2002), versión simplificada de Aghion y Howitt
 * (2009), sección 2.5, con tasas de ahorro constantes.
 *
 * Cada país produce un intermedio distinto con una unidad de su bien final y usa los dos:
 * con términos de intercambio dados (pf = precio del intermedio extranjero),
 *   Y = K^α·(X^½·X_f^½)^(1−α)  ⇒  A(pf) = b^((1−α)/α)·pf^(−(1−α)/(2α)),  b = (1 − α)/2.
 * Dos países (el extranjero igual pero con ahorro s_f); el comercio equilibrado da pf = k_R^α, con
 * k_R = K/K_f, y
 *   g = s·B·k_R^(−a) − δ,   g_f = s_f·B·k_R^(a) − δ,   B = b^((1−α)/α),  a = (1 − α)/2,
 *   k̇_R/k_R = B·(s·k_R^(−a) − s_f·k_R^(a))  ⇒  k_R* = (s/s_f)^(1/(1−α)),  g* = B·√(s·s_f) − δ.
 * Con u = k_R^a: u̇ = aB(s − s_f·u²), ecuación de Riccati con solución cerrada (tanh).
 */
import { ErrorParametro, noNegativo, positivo } from '../../core/errores';

export interface ParamsVentura {
  alpha: number;
  s: number;
  sf: number;
  delta: number;
}

export function validar(p: ParamsVentura): void {
  if (!(p.alpha > 0 && p.alpha < 1)) throw new ErrorParametro('α debe estar entre 0 y 1.');
  positivo('s', p.s);
  positivo('s_f', p.sf);
  if (p.s >= 1 || p.sf >= 1)
    throw new ErrorParametro('Las tasas de ahorro deben ser menores que 1.');
  noNegativo('δ', p.delta);
}

export const constanteB = (alpha: number): number => Math.pow((1 - alpha) / 2, (1 - alpha) / alpha);
/** Productividad del capital con términos de intercambio dados, A(pf). */
export const productividadAbierta = (alpha: number, pf: number): number =>
  constanteB(alpha) * Math.pow(pf, -(1 - alpha) / (2 * alpha));

/** Términos de intercambio que equilibran el comercio: pf = k_R^α. */
export const preciosRelativos = (alpha: number, kR: number): number => Math.pow(kR, alpha);

export interface ResVentura {
  kR: number;
  pf: number;
  g: number;
  gf: number;
  A: number;
  Af: number;
}

export function enEstado(p: ParamsVentura, kR: number): ResVentura {
  const a = (1 - p.alpha) / 2;
  const B = constanteB(p.alpha);
  return {
    kR,
    pf: preciosRelativos(p.alpha, kR),
    A: B * Math.pow(kR, -a),
    Af: B * Math.pow(kR, a),
    g: p.s * B * Math.pow(kR, -a) - p.delta,
    gf: p.sf * B * Math.pow(kR, a) - p.delta,
  };
}

export function estadoEstacionario(
  p: ParamsVentura,
): ResVentura & { gMundial: number; vidaMedia: number } {
  validar(p);
  const kR = Math.pow(p.s / p.sf, 1 / (1 - p.alpha));
  const e = enEstado(p, kR);
  const a = (1 - p.alpha) / 2;
  const omega = a * constanteB(p.alpha) * Math.sqrt(p.s * p.sf);
  // Linealizando u̇ = ω·u*(1 − v²) cerca de v = 1: la brecha cae a la tasa 2ω.
  return {
    ...e,
    gMundial: constanteB(p.alpha) * Math.sqrt(p.s * p.sf) - p.delta,
    vidaMedia: Math.log(2) / (2 * omega),
  };
}

/** k_R(t) exacto desde k_R(0): v = u/u*, v(t) = (v₀ + tanh ωt)/(1 + v₀·tanh ωt). */
export function capitalRelativo(p: ParamsVentura, kR0: number, t: number): number {
  validar(p);
  if (!(kR0 > 0)) throw new ErrorParametro('El capital relativo inicial debe ser positivo.');
  const a = (1 - p.alpha) / 2;
  const B = constanteB(p.alpha);
  const uStar = Math.sqrt(p.s / p.sf);
  const v0 = Math.pow(kR0, a) / uStar;
  const th = Math.tanh(a * B * Math.sqrt(p.s * p.sf) * t);
  const v = (v0 + th) / (1 + v0 * th);
  return Math.pow(v * uStar, 1 / a);
}

export interface PuntoVentura extends ResVentura {
  t: number;
  /** ln K y ln K_f con K(0) = k_R(0) y K_f(0) = 1. */
  lnK: number;
  lnKf: number;
}

/**
 * Trayectoria de dos países: k_R exacto y ln K_f integrado (regla del trapecio fina sobre g_f, que es
 * suave); ln K = ln k_R + ln K_f.
 */
export function trayectoria(
  p: ParamsVentura,
  kR0: number,
  T: number,
  puntos = 201,
): PuntoVentura[] {
  const out: PuntoVentura[] = [];
  const sub = 20;
  let lnKf = 0;
  let tPrev = 0;
  for (let i = 0; i < puntos; i++) {
    const t = (i * T) / (puntos - 1);
    if (i > 0) {
      const h = (t - tPrev) / sub;
      for (let j = 0; j < sub; j++) {
        const t1 = tPrev + j * h;
        lnKf +=
          (h / 2) *
          (enEstado(p, capitalRelativo(p, kR0, t1)).gf +
            enEstado(p, capitalRelativo(p, kR0, t1 + h)).gf);
      }
    }
    const kR = capitalRelativo(p, kR0, t);
    out.push({ ...enEstado(p, kR), t, lnK: Math.log(kR) + lnKf, lnKf });
    tPrev = t;
  }
  return out;
}
