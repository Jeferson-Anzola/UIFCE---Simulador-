/**
 * Econometría 1 · Álgebra matricial mínima para MCO (matrices pequeñas: k ≤ 6 columnas).
 */
import { ErrorParametro } from '../../core/errores';

export type Matriz = number[][];

export const traspuesta = (A: Matriz): Matriz => A[0].map((_, j) => A.map((fila) => fila[j]));

export function producto(A: Matriz, B: Matriz): Matriz {
  const n = A.length;
  const m = B[0].length;
  const k = B.length;
  const C: Matriz = Array.from({ length: n }, () => new Array<number>(m).fill(0));
  for (let i = 0; i < n; i++)
    for (let l = 0; l < k; l++) {
      const a = A[i][l];
      if (a === 0) continue;
      for (let j = 0; j < m; j++) C[i][j] += a * B[l][j];
    }
  return C;
}

export const porVector = (A: Matriz, v: number[]): number[] =>
  A.map((fila) => fila.reduce((s, a, j) => s + a * v[j], 0));

/** X′X sin formar la traspuesta. */
export function xtx(X: Matriz): Matriz {
  const k = X[0].length;
  const M: Matriz = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  for (const fila of X)
    for (let i = 0; i < k; i++) for (let j = i; j < k; j++) M[i][j] += fila[i] * fila[j];
  for (let i = 0; i < k; i++) for (let j = 0; j < i; j++) M[i][j] = M[j][i];
  return M;
}

/** X′v. */
export function xtv(X: Matriz, v: number[]): number[] {
  const k = X[0].length;
  const r = new Array<number>(k).fill(0);
  X.forEach((fila, i) => {
    for (let j = 0; j < k; j++) r[j] += fila[j] * v[i];
  });
  return r;
}

/**
 * Inversa por Gauss-Jordan con pivoteo parcial. Una matriz singular (o casi, en escala relativa) es
 * multicolinealidad perfecta: se avisa en vez de devolver números sin sentido.
 */
export function inversa(A: Matriz): Matriz {
  const n = A.length;
  const M = A.map((fila, i) => [
    ...fila,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);
  const escala = Math.max(...A.map((f, i) => Math.abs(f[i])), 1e-300);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (!(Math.abs(M[piv][c]) > 1e-12 * escala))
      throw new ErrorParametro(
        'Multicolinealidad perfecta: X′X no es invertible (una variable es combinación lineal exacta de las otras).',
      );
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c];
    for (let j = 0; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c];
      if (f === 0) continue;
      for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j];
    }
  }
  return M.map((fila) => fila.slice(n));
}

export const media = (v: number[]): number => v.reduce((s, x) => s + x, 0) / v.length;

/** Suma de cuadrados centrada Σ(v − v̄)². */
export function sumaCuadrados(v: number[]): number {
  const m = media(v);
  return v.reduce((s, x) => s + (x - m) * (x - m), 0);
}

/** Correlación muestral. */
export function correlacion(a: number[], b: number[]): number {
  const ma = media(a);
  const mb = media(b);
  let sab = 0;
  let saa = 0;
  let sbb = 0;
  for (let i = 0; i < a.length; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}
