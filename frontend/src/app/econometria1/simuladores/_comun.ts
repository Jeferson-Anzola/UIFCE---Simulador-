/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Econometría 1 · Utilidades comunes: referencia al texto guía (Maddala, *Introduction to
 * Econometrics*, 2.ª ed., 1992), nube de puntos, barras con eje numérico y validación de controles.
 */
import { Bloque, Figura } from '../../core/tipos';
import { referencia } from '../../core/tema';
import { fmt } from '../../core/formato';
import { Panel, ejeX, ejeY } from '../../macro2/simuladores/_paneles';

export const AUTOR_MADDALA = 'Maddala (1992)';
export const refMaddala = (t: string): Bloque => referencia(t, AUTOR_MADDALA);

/** Número con signo y decimales fijos para tablas («0.812»). */
export const num = (v: number, dec = 3): string => fmt(v, dec);

/** Valor p legible: «< 0.0001» cuando es muy pequeño. */
export const valorP = (p: number): string => (p < 1e-4 ? '< 0.0001' : fmt(p, 4));

/** Estrellas de significancia convencionales. */
export const estrellas = (p: number): string =>
  p < 0.01 ? '***' : p < 0.05 ? '**' : p < 0.1 ? '*' : '';

/** Nube de puntos en un panel. */
export function nube(
  fig: Figura,
  p: Panel,
  x: number[],
  y: number[],
  nombre: string,
  color: string,
  extra: any = {},
): void {
  fig.data.push({
    type: 'scatter',
    x,
    y,
    xaxis: ejeX(p),
    yaxis: ejeY(p),
    mode: 'markers',
    name: nombre,
    marker: { size: 7, color, opacity: 0.75, line: { width: 0 } },
    hovertemplate: `${nombre}<br>(%{x:.2f}, %{y:.2f})<extra></extra>`,
    ...extra,
  });
}

/** Segmentos verticales (residuos) entre (x, y₁) y (x, y₂), en una sola traza con cortes null. */
export function segmentos(
  fig: Figura,
  p: Panel,
  x: number[],
  y1: number[],
  y2: number[],
  nombre: string,
  color: string,
  ancho = 1,
): void {
  const xs: (number | null)[] = [];
  const ys: (number | null)[] = [];
  x.forEach((v, i) => {
    xs.push(v, v, null);
    ys.push(y1[i], y2[i], null);
  });
  fig.data.push({
    type: 'scatter',
    x: xs,
    y: ys,
    xaxis: ejeX(p),
    yaxis: ejeY(p),
    mode: 'lines',
    name: nombre,
    line: { color, width: ancho },
    opacity: 0.6,
    hoverinfo: 'skip',
  });
}

/** Barras con eje x numérico (posiciones 1, 2, 3…) y rótulos de texto en el eje. */
export function barras(
  fig: Figura,
  p: Panel,
  rotulos: string[],
  valores: number[],
  colores: string[],
  nombre: string,
): void {
  const xs = rotulos.map((_, i) => i + 1);
  fig.data.push({
    type: 'bar',
    x: xs,
    y: valores,
    xaxis: ejeX(p),
    yaxis: ejeY(p),
    name: nombre,
    marker: { color: colores },
    text: valores.map((v) => fmt(v, 1)),
    textposition: 'outside',
    hovertemplate: '%{y:.2f}<extra></extra>',
  });
  const ax = fig.layout[`xaxis${p.id}`];
  ax.tickmode = 'array';
  ax.tickvals = xs;
  ax.ticktext = rotulos;
}

/** Histograma ya calculado (centros y densidades) como barras pegadas. */
export function histogramaP(
  fig: Figura,
  p: Panel,
  centros: number[],
  densidad: number[],
  ancho: number,
  nombre: string,
  color: string,
): void {
  fig.data.push({
    type: 'bar',
    x: centros,
    y: densidad,
    width: centros.map(() => ancho),
    xaxis: ejeX(p),
    yaxis: ejeY(p),
    name: nombre,
    marker: { color, opacity: 0.55, line: { width: 0 } },
    hovertemplate: `${nombre}<br>%{x:.3f}: %{y:.3f}<extra></extra>`,
  });
}

/** Rango [min, max] con margen relativo; nunca degenerado. */
export function rango(vals: number[], margen = 0.08): [number, number] {
  const f = vals.filter(Number.isFinite);
  let lo = Math.min(...f);
  let hi = Math.max(...f);
  if (!f.length) return [0, 1];
  if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) {
    lo -= 1;
    hi += 1;
  }
  const d = (hi - lo) * margen;
  return [lo - d, hi + d];
}

/** Dibuja una curva (con curvaP u otra función) y la deja en línea discontinua, más delgada. */
export function discontinua(fig: Figura, dibujar: () => void, dash = 'dashdot'): void {
  const n = fig.data.length;
  dibujar();
  for (const t of fig.data.slice(n)) if (t.mode === 'lines') t.line = { ...t.line, width: 2, dash };
}

/** Entero acotado (los deslizadores de n, R y semilla). */
export const entero = (v: number): number => Math.round(v);
