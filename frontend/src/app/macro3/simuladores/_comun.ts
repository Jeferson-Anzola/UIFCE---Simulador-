/**
 * Macro 3 · Referencias y utilidades comunes de los simuladores de crecimiento.
 * Textos guía: Sala-i-Martin, *Apuntes de crecimiento económico* (2.ª ed., 2000) y
 * Aghion y Howitt, *The Economics of Growth* (2009).
 */
import { Bloque } from '../../core/tipos';
import { referencia } from '../../core/tema';

export const AUTOR_SALA = 'Sala-i-Martin (2000)';
export const AUTOR_AH = 'Aghion y Howitt (2009)';

export const refSala = (t: string): Bloque => referencia(t, AUTOR_SALA);
export const refAH = (t: string): Bloque => referencia(t, AUTOR_AH);

/** Mezcla de nombres de variable con texto: «(γ = 2.00 %)». */
export const pct = (v: number, dec = 2): string => `${(v * 100).toFixed(dec)} %`;

/** Integra una EDO escalar o vectorial con Runge-Kutta 4 de paso fijo. */
export function rk4(
  f: (t: number, y: number[]) => number[],
  y0: number[],
  t0: number,
  t1: number,
  pasos: number,
  alto?: (y: number[]) => boolean,
): { t: number[]; y: number[][] } {
  const h = (t1 - t0) / pasos;
  const ts = [t0];
  const ys = [y0.slice()];
  let y = y0.slice();
  let t = t0;
  for (let i = 0; i < pasos; i++) {
    const k1 = f(t, y);
    const k2 = f(
      t + h / 2,
      y.map((v, j) => v + (h / 2) * k1[j]),
    );
    const k3 = f(
      t + h / 2,
      y.map((v, j) => v + (h / 2) * k2[j]),
    );
    const k4 = f(
      t + h,
      y.map((v, j) => v + h * k3[j]),
    );
    y = y.map((v, j) => v + (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]));
    t += h;
    if (!y.every(Number.isFinite) || (alto && alto(y))) break;
    ts.push(t);
    ys.push(y.slice());
  }
  return { t: ts, y: ys };
}

/** Generador pseudoaleatorio reproducible (mulberry32) para las simulaciones con innovaciones al azar. */
export function aleatorio(semilla: number): () => number {
  let a = (Math.floor(semilla) >>> 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
