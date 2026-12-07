/**
 * Econometría 1 · Números pseudoaleatorios reproducibles.
 *
 * Los simuladores generan muestras de un proceso generador de datos (PGD) conocido, así que el
 * estudiante compara siempre lo estimado con lo verdadero. La semilla hace que la misma posición de
 * los deslizadores dé siempre la misma muestra (y que las pruebas y los retos sean deterministas).
 *
 * Generador mulberry32 y normales por Box-Muller (una normal por cada par de uniformes). El script
 * tools/fixtures_econometria1.py replica exactamente estas dos funciones.
 */

/** Uniformes en [0, 1) con semilla (mulberry32). */
export function generador(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normal estándar por Box-Muller a partir de un generador de uniformes. */
export function normal(u: () => number): number {
  const u1 = 1 - u(); // en (0, 1]: evita ln 0
  const u2 = u();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Fuente de normales que aprovecha los dos valores de cada par de Box-Muller (r·cos θ y r·sin θ):
 * la mitad de logaritmos y raíces que `normal`. La usan los errores de las réplicas de Monte Carlo.
 */
export function fuenteNormal(u: () => number): () => number {
  let guardada: number | null = null;
  return () => {
    if (guardada !== null) {
      const z = guardada;
      guardada = null;
      return z;
    }
    const r = Math.sqrt(-2 * Math.log(1 - u()));
    const th = 2 * Math.PI * u();
    guardada = r * Math.sin(th);
    return r * Math.cos(th);
  };
}

/** Vector de n normales estándar. */
export function normales(u: () => number, n: number): number[] {
  return Array.from({ length: n }, () => normal(u));
}

/** Tipo de distribución de las perturbaciones (todas con media 0 y varianza 1). */
export type Perturbacion = 'normal' | 'uniforme' | 'asimetrica';

/**
 * Perturbación estandarizada: normal, uniforme en [−√3, √3] o asimétrica (χ²₁ centrada y escalada:
 * (z² − 1)/√2). Sirve para ver que MCO sigue siendo insesgado sin normalidad y que el TLC actúa.
 */
export function perturbacion(u: () => number, tipo: Perturbacion): number {
  return perturbaciones(u, tipo, 1)[0];
}

/** n perturbaciones estandarizadas (las normales salen por pares de Box-Muller). */
export function perturbaciones(u: () => number, tipo: Perturbacion, n: number): number[] {
  if (tipo === 'uniforme') return Array.from({ length: n }, () => Math.sqrt(3) * (2 * u() - 1));
  const z = fuenteNormal(u);
  if (tipo === 'asimetrica')
    return Array.from({ length: n }, () => {
      const v = z();
      return (v * v - 1) / Math.SQRT2;
    });
  return Array.from({ length: n }, z);
}

/** Semilla derivada (para las réplicas de Monte Carlo): distinta para cada réplica y reproducible. */
export const semillaReplica = (semilla: number, r: number): number =>
  (semilla * 7919 + 104729 * (r + 1)) >>> 0;
