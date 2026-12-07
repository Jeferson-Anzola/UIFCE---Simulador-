/**
 * Econometría 1 · Distribuciones de muestreo: normal, t de Student, F de Fisher y χ², con densidad,
 * función de distribución (CDF) e inversa. Además, la t no central para la potencia de una prueba.
 *
 * Se construyen sobre la función gamma (Lanczos) y las funciones beta y gamma incompletas
 * regularizadas (fracciones continuas de Lentz, como en Numerical Recipes). Las pruebas las comparan
 * con scipy.stats (tools/fixtures_econometria1.py).
 */

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
  -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
  1.5056327351493116e-7,
];

/** ln Γ(x) para x > 0. */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  const z = x - 1;
  let a = LANCZOS[0];
  const t = z + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

const EPS = 1e-15;
const MINIMO = 1e-300;

/** Fracción continua de la beta incompleta (Lentz modificado). */
function betaFraccion(a: number, b: number, x: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < MINIMO) d = MINIMO;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 500; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < MINIMO) d = MINIMO;
    c = 1 + aa / c;
    if (Math.abs(c) < MINIMO) c = MINIMO;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < MINIMO) d = MINIMO;
    c = 1 + aa / c;
    if (Math.abs(c) < MINIMO) c = MINIMO;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** Beta incompleta regularizada I_x(a, b). */
export function betaIncompleta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const ln = lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log1p(-x);
  const bt = Math.exp(ln);
  if (x < (a + 1) / (a + b + 2)) return (bt * betaFraccion(a, b, x)) / a;
  return 1 - (bt * betaFraccion(b, a, 1 - x)) / b;
}

/** Gamma incompleta regularizada inferior P(a, x). */
export function gammaIncompleta(a: number, x: number): number {
  if (x <= 0) return 0;
  const lnPre = -x + a * Math.log(x) - lnGamma(a);
  if (x < a + 1) {
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 0; n < 1000; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    return sum * Math.exp(lnPre);
  }
  return 1 - gammaIncompletaSup(a, x);
}

/** Gamma incompleta regularizada superior Q(a, x) = 1 − P(a, x) (sin cancelación en la cola). */
export function gammaIncompletaSup(a: number, x: number): number {
  if (x <= 0) return 1;
  if (x < a + 1) return 1 - gammaIncompleta(a, x);
  const lnPre = -x + a * Math.log(x) - lnGamma(a);
  let b = x + 1 - a;
  let c = 1 / MINIMO;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < MINIMO) d = MINIMO;
    c = b + an / c;
    if (Math.abs(c) < MINIMO) c = MINIMO;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return Math.exp(lnPre) * h;
}

/* ------------------------------------------------------------------ normal */

export const normalPdf = (z: number): number => Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI);

/**
 * Φ(z) con precisión doble y error relativo pequeño en ambas colas: algoritmo 5666 de Hart (1968),
 * en la forma de West (2005), y fracción continua de 20 términos para |z| ≥ 7.07. Es la más llamada
 * (probit, potencia), así que evita la gamma incompleta; las pruebas la comparan con ½·Q(½, z²/2).
 */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) return NaN;
  const x = Math.abs(z);
  let cola: number;
  if (x > 37) cola = 0;
  else {
    const e = Math.exp(-0.5 * x * x);
    if (x < 7.07106781186547) {
      let num = 3.52624965998911e-2 * x + 0.700383064443688;
      num = num * x + 6.37396220353165;
      num = num * x + 33.912866078383;
      num = num * x + 112.079291497871;
      num = num * x + 221.213596169931;
      num = num * x + 220.206867912376;
      let den = 8.83883476483184e-2 * x + 1.75566716318264;
      den = den * x + 16.064177579207;
      den = den * x + 86.7807322029461;
      den = den * x + 296.564248779674;
      den = den * x + 637.333633378831;
      den = den * x + 793.826512519948;
      den = den * x + 440.413735824752;
      cola = (e * num) / den;
    } else {
      // Fracción continua de Laplace para el cociente de Mills: x + 1/(x + 2/(x + 3/(x + …))).
      let f = x;
      for (let k = 20; k >= 1; k--) f = x + k / f;
      cola = e / f / Math.sqrt(2 * Math.PI);
    }
  }
  return z < 0 ? cola : 1 - cola;
}

/** Inversa de Φ: aproximación de Acklam refinada con dos pasos de Newton. */
export function normalInv(p: number): number {
  if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
  const a = [
    -39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716,
    2.506628277459239,
  ];
  const b = [
    -54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972,
    -13.28068155288572,
  ];
  const c = [
    -0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734,
    4.374664141464968, 2.938163982698783,
  ];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let x: number;
  if (p < pl) {
    const q = Math.sqrt(-2 * Math.log(p));
    x =
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  } else if (p <= 1 - pl) {
    const q = p - 0.5;
    const r = q * q;
    x =
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  } else {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    x =
      -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  for (let i = 0; i < 2; i++) x -= (normalCdf(x) - p) / normalPdf(x);
  return x;
}

/* ------------------------------------------------------------------ t de Student */

export function tPdf(t: number, gl: number): number {
  const ln =
    lnGamma((gl + 1) / 2) -
    lnGamma(gl / 2) -
    0.5 * Math.log(gl * Math.PI) -
    ((gl + 1) / 2) * Math.log1p((t * t) / gl);
  return Math.exp(ln);
}

export function tCdf(t: number, gl: number): number {
  if (!Number.isFinite(t)) return t > 0 ? 1 : 0;
  const cola = 0.5 * betaIncompleta(gl / (gl + t * t), gl / 2, 0.5);
  return t < 0 ? cola : 1 - cola;
}

/** Probabilidad de la cola derecha P(T > t) sin cancelación. */
export function tCola(t: number, gl: number): number {
  return t >= 0 ? 0.5 * betaIncompleta(gl / (gl + t * t), gl / 2, 0.5) : 1 - tCola(-t, gl);
}

/** Inversa genérica de una CDF continua y creciente por bisección sobre un intervalo que se amplía. */
function invertir(cdf: (x: number) => number, p: number, lo: number, hi: number): number {
  while (cdf(lo) > p) lo = lo < 0 ? lo * 2 : lo / 2 - 1;
  while (cdf(hi) < p) hi = hi > 0 ? hi * 2 : hi / 2 + 1;
  for (let i = 0; i < 200 && hi - lo > 1e-13 * Math.max(1, Math.abs(lo)); i++) {
    const m = 0.5 * (lo + hi);
    if (cdf(m) < p) lo = m;
    else hi = m;
  }
  return 0.5 * (lo + hi);
}

export function tInv(p: number, gl: number): number {
  if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
  if (p === 0.5) return 0;
  return invertir((x) => tCdf(x, gl), p, -10, 10);
}

/* ------------------------------------------------------------------ F y χ² */

export function fPdf(x: number, d1: number, d2: number): number {
  if (x <= 0) return d1 === 2 && x === 0 ? 1 : 0;
  const ln =
    0.5 * (d1 * Math.log(d1 * x) + d2 * Math.log(d2) - (d1 + d2) * Math.log(d1 * x + d2)) -
    Math.log(x) -
    (lnGamma(d1 / 2) + lnGamma(d2 / 2) - lnGamma((d1 + d2) / 2));
  return Math.exp(ln);
}

export const fCdf = (x: number, d1: number, d2: number): number =>
  x <= 0 ? 0 : betaIncompleta((d1 * x) / (d1 * x + d2), d1 / 2, d2 / 2);

/** P(F > x) sin cancelación. */
export const fCola = (x: number, d1: number, d2: number): number =>
  x <= 0 ? 1 : betaIncompleta(d2 / (d2 + d1 * x), d2 / 2, d1 / 2);

export const fInv = (p: number, d1: number, d2: number): number =>
  p <= 0 ? 0 : invertir((x) => fCdf(x, d1, d2), p, 0, 10);

export function chi2Pdf(x: number, k: number): number {
  if (x <= 0) return k === 2 && x === 0 ? 0.5 : 0;
  return Math.exp((k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.LN2 - lnGamma(k / 2));
}

export const chi2Cdf = (x: number, k: number): number => gammaIncompleta(k / 2, x / 2);
export const chi2Cola = (x: number, k: number): number => gammaIncompletaSup(k / 2, x / 2);
export const chi2Inv = (p: number, k: number): number =>
  p <= 0 ? 0 : invertir((x) => chi2Cdf(x, k), p, 0, Math.max(10, 2 * k));

/* ------------------------------------------------------------------ t no central (potencia) */

/** Nodos de Simpson en w = √V y sus pesos (densidad × coeficiente × h/3): solo dependen de gl. */
const NODOS_TNC = new Map<number, { w: number[]; peso: number[] }>();
function nodosTNC(gl: number): { w: number[]; peso: number[] } {
  let r = NODOS_TNC.get(gl);
  if (r) return r;
  const lnK = (1 - gl / 2) * Math.LN2 - lnGamma(gl / 2);
  const dens = (w: number) =>
    w <= 0 ? (gl === 1 ? Math.exp(lnK) : 0) : Math.exp(lnK + (gl - 1) * Math.log(w) - (w * w) / 2);
  const wMax = Math.sqrt(gl) + 12;
  const N = 400;
  const h = wMax / N;
  r = { w: [], peso: [] };
  for (let i = 0; i <= N; i++) {
    r.w.push(i * h);
    r.peso.push(((i === 0 || i === N ? 1 : i % 2 ? 4 : 2) * dens(i * h) * h) / 3);
  }
  if (NODOS_TNC.size > 64) NODOS_TNC.clear();
  NODOS_TNC.set(gl, r);
  return r;
}

/**
 * CDF de la t no central con parámetro λ: P(T ≤ c) = E[Φ(c·√(V/gl) − λ)], V ~ χ²(gl).
 * Se integra en w = √V (densidad suave también con gl = 1) con Simpson compuesto.
 */
export function tNoCentralCdf(c: number, gl: number, lambda: number): number {
  const { w, peso } = nodosTNC(gl);
  const k = c / Math.sqrt(gl);
  let s = 0;
  for (let i = 0; i < w.length; i++) if (peso[i] > 0) s += peso[i] * normalCdf(k * w[i] - lambda);
  return Math.min(1, Math.max(0, s));
}
