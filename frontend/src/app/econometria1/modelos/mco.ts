/**
 * Econometría 1 · Mínimos cuadrados ordinarios (MCO) con su inferencia clásica.
 *
 * β̂ = (X′X)⁻¹X′y, σ̂² = SCR/(n − k), Var(β̂) = σ̂²(X′X)⁻¹, pruebas t y F, R² y R² ajustado
 * (Maddala, 1992, cap. 3 y 4). Opcionalmente, la matriz de varianzas robusta de White (HC0) y MCO
 * ponderados (MCP), que se usan en heterocedasticidad.
 */
import { ErrorParametro } from '../../core/errores';
import { Matriz, inversa, media, porVector, xtv, xtx } from './algebra';
import { fCola, tCola } from './distribuciones';

export interface ResultadoMCO {
  n: number;
  k: number;
  gl: number;
  b: number[];
  ee: number[];
  t: number[];
  /** Valor p bilateral de H₀: βⱼ = 0. */
  p: number[];
  ajustados: number[];
  residuos: number[];
  scr: number;
  sce: number;
  sct: number;
  r2: number;
  r2aj: number;
  s2: number;
  /** σ̂²(X′X)⁻¹. */
  varcov: Matriz;
  /** (X′X)⁻¹. */
  xtxInv: Matriz;
  /** F de significancia conjunta de las pendientes (si hay constante y k > 1). */
  F: number;
  pF: number;
}

/**
 * MCO de y sobre X (la primera columna de X debe ser la constante si se quiere R² centrado).
 * `pesos` opcionales: MCP, que minimiza Σ wᵢ·eᵢ² (wᵢ = 1/σᵢ²). Con `pruebas = false` no calcula
 * los valores p de t y F (caros: función beta incompleta); lo usan las réplicas de Monte Carlo.
 */
export function mco(X: Matriz, y: number[], pesos?: number[], pruebas = true): ResultadoMCO {
  const n = y.length;
  const k = X[0]?.length ?? 0;
  if (n !== X.length)
    throw new ErrorParametro('X e y deben tener el mismo número de observaciones.');
  if (!(n > k))
    throw new ErrorParametro(
      `Se necesitan más observaciones (n = ${n}) que coeficientes (k = ${k}).`,
    );
  const raiz = pesos?.map((w) => Math.sqrt(w));
  const Xw = raiz ? X.map((f, i) => f.map((v) => v * raiz[i])) : X;
  const yw = raiz ? y.map((v, i) => v * raiz[i]) : y;
  const xtxInv = inversa(xtx(Xw));
  const b = porVector(xtxInv, xtv(Xw, yw));
  const ajustados = X.map((f) => f.reduce((s, v, j) => s + v * b[j], 0));
  const residuos = y.map((v, i) => v - ajustados[i]);
  // Sumas en la métrica de la estimación (ponderada en MCP).
  const ajW = Xw.map((f) => f.reduce((s, v, j) => s + v * b[j], 0));
  const resW = yw.map((v, i) => v - ajW[i]);
  const scr = resW.reduce((s, e) => s + e * e, 0);
  const conConstante = X.every((f) => f[0] === 1);
  const my = conConstante && !pesos ? media(yw) : 0;
  const sct = yw.reduce((s, v) => s + (v - my) ** 2, 0);
  const sce = sct - scr;
  const gl = n - k;
  const s2 = scr / gl;
  const varcov = xtxInv.map((f) => f.map((v) => v * s2));
  const ee = varcov.map((f, j) => Math.sqrt(Math.max(f[j], 0)));
  const t = b.map((v, j) => v / ee[j]);
  const p = t.map((v) => (!pruebas ? NaN : Number.isFinite(v) ? 2 * tCola(Math.abs(v), gl) : 0));
  const r2 = sct > 0 ? 1 - scr / sct : 0;
  const r2aj = 1 - ((1 - r2) * (n - 1)) / gl;
  const q = k - 1;
  const F = q > 0 && scr > 0 ? sce / q / s2 : NaN;
  const pF = pruebas && Number.isFinite(F) ? fCola(F, q, gl) : NaN;
  return {
    n,
    k,
    gl,
    b,
    ee,
    t,
    p,
    ajustados,
    residuos,
    scr,
    sce,
    sct,
    r2,
    r2aj,
    s2,
    varcov,
    xtxInv,
    F,
    pF,
  };
}

/** Matriz de diseño [1, x] de la regresión simple. */
export const disenoSimple = (x: number[]): Matriz => x.map((v) => [1, v]);

/** Varianzas robustas de White (HC0): (X′X)⁻¹ X′ diag(e²) X (X′X)⁻¹. */
export function varcovWhite(X: Matriz, r: ResultadoMCO): Matriz {
  const k = r.k;
  const meat: Matriz = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  X.forEach((f, i) => {
    const e2 = r.residuos[i] ** 2;
    for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) meat[a][c] += e2 * f[a] * f[c];
  });
  const A = r.xtxInv;
  const AM = A.map((fila) =>
    meat[0].map((_, c) => fila.reduce((s, v, l) => s + v * meat[l][c], 0)),
  );
  return AM.map((fila) => A[0].map((_, c) => fila.reduce((s, v, l) => s + v * A[l][c], 0)));
}

/**
 * Prueba F de restricciones lineales comparando la suma de residuos restringida y no restringida
 * (Maddala, 4.8): F = [(SCRᵣ − SCR)/q] / [SCR/(n − k)].
 */
export function pruebaF(
  scrR: number,
  scrNR: number,
  q: number,
  gl: number,
): { F: number; p: number } {
  const F = (scrR - scrNR) / q / (scrNR / gl);
  return { F, p: fCola(Math.max(F, 0), q, gl) };
}

/**
 * Regresión simple (opcionalmente ponderada) en forma cerrada, sin matrices ni valores p: la usan
 * las réplicas de Monte Carlo. Da lo mismo que `mco(disenoSimple(x), y, pesos)`:
 * β̂₁ = Σw(x − x̄w)(y − ȳw)/Σw(x − x̄w)², σ̂² = Σw·e²/(n − 2), Var(β̂₁) = σ̂²/Σw(x − x̄w)².
 */
export function simpleRapida(
  x: number[],
  y: number[],
  pesos?: number[],
): { b0: number; b1: number; ee1: number; residuos: number[]; sxx: number; mx: number } {
  const n = x.length;
  let sw = 0;
  let swx = 0;
  let swy = 0;
  for (let i = 0; i < n; i++) {
    const w = pesos ? pesos[i] : 1;
    sw += w;
    swx += w * x[i];
    swy += w * y[i];
  }
  const mx = swx / sw;
  const my = swy / sw;
  let sxx = 0;
  let sxy = 0;
  for (let i = 0; i < n; i++) {
    const w = pesos ? pesos[i] : 1;
    const dx = x[i] - mx;
    sxx += w * dx * dx;
    sxy += w * dx * (y[i] - my);
  }
  if (!(sxx > 0)) throw new ErrorParametro('Multicolinealidad perfecta: X no varía en la muestra.');
  const b1 = sxy / sxx;
  const b0 = my - b1 * mx;
  const residuos = new Array<number>(n);
  let scr = 0;
  for (let i = 0; i < n; i++) {
    residuos[i] = y[i] - b0 - b1 * x[i];
    scr += (pesos ? pesos[i] : 1) * residuos[i] * residuos[i];
  }
  return { b0, b1, ee1: Math.sqrt(scr / (n - 2) / sxx), residuos, sxx, mx };
}

/** Error estándar de White (HC0) de la pendiente en la regresión simple: √[Σ(x − x̄)²e²]/Sxx. */
export function eeWhiteSimple(x: number[], residuos: number[], mx: number, sxx: number): number {
  let s = 0;
  for (let i = 0; i < x.length; i++) s += (x[i] - mx) ** 2 * residuos[i] ** 2;
  return Math.sqrt(s) / sxx;
}
