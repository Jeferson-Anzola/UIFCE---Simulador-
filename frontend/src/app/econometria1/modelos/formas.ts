/**
 * Econometría 1 · Formas funcionales que son lineales en los parámetros (Maddala, 1992, 3.9):
 * log-log (elasticidad constante), log-lin (tasa de crecimiento), lin-log (curva de Engel) y
 * recíproca (curva de Phillips). Se estiman por MCO sobre las variables transformadas.
 */
import { ErrorParametro } from '../../core/errores';
import { generador, normal, semillaReplica } from './azar';
import { ResultadoMCO, disenoSimple, mco } from './mco';

export type Forma = 'loglog' | 'loglin' | 'linlog' | 'reciproca';
export const FORMAS: Forma[] = ['loglog', 'loglin', 'linlog', 'reciproca'];

export interface PGDForma {
  forma: Forma;
  a: number;
  b: number;
  sigma: number;
  n: number;
  semilla: number;
}

/** Transformación del regresor y de la variable dependiente de cada forma. */
export const transX = (f: Forma, x: number): number =>
  f === 'loglog' || f === 'linlog' ? Math.log(x) : f === 'reciproca' ? 1 / x : x;
export const logDependiente = (f: Forma): boolean => f === 'loglog' || f === 'loglin';

/** E[g(Y)|X] = a + b·h(X) en la escala transformada. */
export const indice = (f: Forma, a: number, b: number, x: number): number => a + b * transX(f, x);

/** Y en niveles a partir del índice (mediana condicional en las formas con log Y). */
export const nivel = (f: Forma, a: number, b: number, x: number): number => {
  const v = indice(f, a, b, x);
  return logDependiente(f) ? Math.exp(v) : v;
};

/** Elasticidad (dY/dX)·(X/Y) evaluada sobre la curva en x. */
export function elasticidad(f: Forma, a: number, b: number, x: number): number {
  if (f === 'loglog') return b;
  if (f === 'loglin') return b * x;
  const y = nivel(f, a, b, x);
  return f === 'linlog' ? b / y : -b / x / y;
}

/** Efecto marginal dY/dX sobre la curva en x. */
export function marginal(f: Forma, a: number, b: number, x: number): number {
  const y = nivel(f, a, b, x);
  if (f === 'loglog') return (b * y) / x;
  if (f === 'loglin') return b * y;
  if (f === 'linlog') return b / x;
  return -b / (x * x);
}

export const X_MIN = 1;
export const X_MAX = 20;

export function muestraForma(p: PGDForma): { x: number[]; y: number[] } {
  if (![p.a, p.b, p.sigma, p.n, p.semilla].every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 5 && p.n <= 2000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El tamaño de muestra n debe ser un entero entre 5 y 2000.');
  if (!(p.sigma > 0 && p.sigma <= 100))
    throw new ErrorParametro('La desviación del error σ debe ser positiva.');
  if (Math.max(Math.abs(p.a), Math.abs(p.b)) > 1e4)
    throw new ErrorParametro('Los coeficientes son demasiado grandes.');
  if (
    logDependiente(p.forma) &&
    Math.max(
      Math.abs(indice(p.forma, p.a, p.b, X_MIN)),
      Math.abs(indice(p.forma, p.a, p.b, X_MAX)),
    ) > 40
  )
    throw new ErrorParametro('Con estos coeficientes ln Y supera 40 y Y se desborda: baja a o b.');
  const ux = generador(p.semilla);
  const x = Array.from({ length: p.n }, () => X_MIN + (X_MAX - X_MIN) * ux());
  const ue = generador(semillaReplica(p.semilla, 31337));
  const y = x.map((v) => {
    const g = indice(p.forma, p.a, p.b, v) + p.sigma * normal(ue);
    return logDependiente(p.forma) ? Math.exp(g) : g;
  });
  return { x, y };
}

export interface AjusteForma {
  /** MCO en la escala transformada (estima a y b). */
  r: ResultadoMCO;
  /** MCO lineal ingenuo de Y sobre X, para comparar. */
  lineal: ResultadoMCO;
  /** R² del modelo en la escala de Y en niveles: 1 − Σ(Y − Ŷ)²/Σ(Y − Ȳ)², comparable con el lineal. */
  r2Niveles: number;
}

export function ajustar(f: Forma, m: { x: number[]; y: number[] }): AjusteForma {
  if (logDependiente(f) && m.y.some((v) => !(v > 0)))
    throw new ErrorParametro('ln Y requiere Y > 0.');
  const gy = m.y.map((v) => (logDependiente(f) ? Math.log(v) : v));
  const r = mco(disenoSimple(m.x.map((v) => transX(f, v))), gy);
  const lineal = mco(disenoSimple(m.x), m.y);
  const my = m.y.reduce((s, v) => s + v, 0) / m.y.length;
  let scr = 0;
  let sct = 0;
  m.x.forEach((v, i) => {
    scr += (m.y[i] - nivel(f, r.b[0], r.b[1], v)) ** 2;
    sct += (m.y[i] - my) ** 2;
  });
  return { r, lineal, r2Niveles: 1 - scr / sct };
}
