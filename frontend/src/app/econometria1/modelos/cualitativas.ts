/**
 * Econometría 1 · Variables cualitativas (Maddala, 1992, cap. 8):
 *  - variables dicótomas en los regresores: cambio de intercepto (δ₀) y de pendiente (δ₁) entre dos
 *    grupos, y la prueba de estabilidad de Chow (cap. 4.11 y 8.5);
 *  - variable dependiente binaria: modelo lineal de probabilidad (MPL) frente a logit y probit
 *    estimados por máxima verosimilitud (cap. 8.7–8.9).
 */
import { ErrorParametro } from '../../core/errores';
import { inversa, media } from './algebra';
import { generador, perturbaciones, semillaReplica } from './azar';
import { chi2Cola, fCola, normalCdf, normalPdf } from './distribuciones';
import { ResultadoMCO, disenoSimple, mco } from './mco';

/* ================================================================== variables dicótomas */

/** Y = β₀ + δ₀D + β₁X + δ₁D·X + u, con D = 1 en el grupo B (las primeras round(prop·n) observaciones). */
export interface PGDDummy {
  b0: number;
  d0: number;
  b1: number;
  d1: number;
  sigma: number;
  n: number;
  prop: number;
  semilla: number;
}

export const XD_MIN = 0;
export const XD_MAX = 20;

export function validarD(p: PGDDummy): void {
  if (![p.b0, p.d0, p.b1, p.d1, p.sigma, p.n, p.prop, p.semilla].every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 12 && p.n <= 2000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El tamaño de muestra n debe ser un entero entre 12 y 2000.');
  if (!(p.sigma > 0 && p.sigma <= 1e3)) throw new ErrorParametro('σ debe ser positiva.');
  if (!(p.prop >= 0.1 && p.prop <= 0.9))
    throw new ErrorParametro('La proporción del grupo B debe estar entre 0.1 y 0.9.');
  if (Math.max(Math.abs(p.b0), Math.abs(p.d0), Math.abs(p.b1), Math.abs(p.d1)) > 1e6)
    throw new ErrorParametro('Los coeficientes son demasiado grandes.');
}

/** Tamaño del grupo B (D = 1); cada grupo conserva al menos 3 observaciones para la prueba de Chow. */
export const tamanoB = (p: PGDDummy): number =>
  Math.min(p.n - 3, Math.max(3, Math.round(p.prop * p.n)));

export interface MuestraD {
  x: number[];
  d: number[];
  y: number[];
}

/** X uniforme en [0, 20] (fija en las réplicas); errores normales N(0, σ²). */
export function muestraD(p: PGDDummy, r = -1): MuestraD {
  validarD(p);
  const ux = generador(p.semilla + 13000);
  const nb = tamanoB(p);
  const x = Array.from({ length: p.n }, () => XD_MIN + (XD_MAX - XD_MIN) * ux());
  const d = x.map((_, i) => (i < nb ? 1 : 0));
  const e = perturbaciones(
    generador(semillaReplica(p.semilla + 15000, r < 0 ? 999_983 : r)),
    'normal',
    p.n,
  );
  const y = x.map((v, i) => p.b0 + p.d0 * d[i] + (p.b1 + p.d1 * d[i]) * v + p.sigma * e[i]);
  return { x, d, y };
}

/** Los tres modelos anidados: agrupado (sin D), solo intercepto (con D) y completo (con D y D·X). */
export function ajustesD(m: MuestraD): {
  agrupado: ResultadoMCO;
  intercepto: ResultadoMCO;
  completo: ResultadoMCO;
} {
  return {
    agrupado: mco(disenoSimple(m.x), m.y),
    intercepto: mco(
      m.x.map((v, i) => [1, m.d[i], v]),
      m.y,
    ),
    completo: mco(
      m.x.map((v, i) => [1, m.d[i], v, m.d[i] * v]),
      m.y,
    ),
  };
}

/**
 * Prueba de Chow (Maddala, 4.11): F = [(SCR_agrupada − SCR₁ − SCR₂)/k] / [(SCR₁ + SCR₂)/(n − 2k)] con
 * k = 2. Coincide con la F de H₀: δ₀ = δ₁ = 0 en el modelo con dicótomas (Maddala, 8.5).
 */
export function chow(m: MuestraD): {
  F: number;
  p: number;
  gl1: number;
  gl2: number;
  scrP: number;
  scrA: number;
  scrB: number;
} {
  const sub = (g: number) => {
    const idx = m.d.map((v, i) => (v === g ? i : -1)).filter((i) => i >= 0);
    return mco(
      idx.map((i) => [1, m.x[i]]),
      idx.map((i) => m.y[i]),
    );
  };
  const scrP = mco(disenoSimple(m.x), m.y).scr;
  const scrA = sub(0).scr;
  const scrB = sub(1).scr;
  const gl2 = m.x.length - 4;
  const F = (scrP - scrA - scrB) / 2 / ((scrA + scrB) / gl2);
  return { F, p: fCola(F, 2, gl2), gl1: 2, gl2, scrP, scrA, scrB };
}

/* ================================================================== variable dependiente binaria */

export type Enlace = 'logit' | 'probit';

/** F(z): logística o normal estándar, y su densidad f(z). */
export const cdfEnlace = (e: Enlace, z: number): number =>
  e === 'logit' ? 1 / (1 + Math.exp(-z)) : normalCdf(z);
export const pdfEnlace = (e: Enlace, z: number): number => {
  if (e === 'probit') return normalPdf(z);
  const F = 1 / (1 + Math.exp(-z));
  return F * (1 - F);
};

/** Proceso: P(Y = 1 | X) = F(β₀ + β₁X), con F logística o normal según el enlace verdadero. */
export interface PGDBinaria {
  b0: number;
  b1: number;
  n: number;
  semilla: number;
  enlace: Enlace;
}

export const XB_MIN = 0;
export const XB_MAX = 10;

export function validarB(p: PGDBinaria): void {
  if (![p.b0, p.b1, p.n, p.semilla].every(Number.isFinite))
    throw new ErrorParametro('Todos los parámetros deben ser números finitos.');
  if (!(p.n >= 20 && p.n <= 5000 && Number.isInteger(p.n)))
    throw new ErrorParametro('El tamaño de muestra n debe ser un entero entre 20 y 5000.');
  if (Math.max(Math.abs(p.b0), Math.abs(p.b1)) > 100)
    throw new ErrorParametro('Los coeficientes son demasiado grandes.');
}

export interface MuestraB {
  x: number[];
  y: number[];
}

/** X uniforme en [0, 10] (fija en las réplicas); Y = 1 si U < F(β₀ + β₁X), con U uniforme. */
export function muestraB(p: PGDBinaria, r = -1): MuestraB {
  validarB(p);
  const ux = generador(p.semilla + 17000);
  const x = Array.from({ length: p.n }, () => XB_MIN + (XB_MAX - XB_MIN) * ux());
  const uy = generador(semillaReplica(p.semilla + 19000, r < 0 ? 999_983 : r));
  const y = x.map((v) => (uy() < cdfEnlace(p.enlace, p.b0 + p.b1 * v) ? 1 : 0));
  return { x, y };
}

/** Log-verosimilitud Σ[y ln F + (1 − y) ln(1 − F)], con F acotada para no tomar ln 0. */
export function logVerosimilitud(e: Enlace, m: MuestraB, b: number[]): number {
  let l = 0;
  for (let i = 0; i < m.x.length; i++) {
    const F = Math.min(1 - 1e-15, Math.max(1e-15, cdfEnlace(e, b[0] + b[1] * m.x[i])));
    l += m.y[i] ? Math.log(F) : Math.log(1 - F);
  }
  return l;
}

/**
 * Comprueba que exista el estimador de MV: hace falta que haya unos y ceros y que no haya
 * separación perfecta (un umbral de X que clasifique sin error; entonces |β̂₁| → ∞).
 */
export function revisarSeparacion(m: MuestraB): void {
  const unos = m.x.filter((_, i) => m.y[i] === 1);
  const ceros = m.x.filter((_, i) => m.y[i] === 0);
  if (!unos.length || !ceros.length)
    throw new ErrorParametro(
      `Todas las observaciones tienen Y = ${unos.length ? 1 : 0}: no hay variación que explicar. Cambia β₀, β₁ o la semilla.`,
    );
  if (Math.max(...ceros) < Math.min(...unos) || Math.max(...unos) < Math.min(...ceros))
    throw new ErrorParametro(
      'Separación perfecta: un umbral de X clasifica sin error a todos, y la máxima verosimilitud no existe (β̂₁ → ∞). Baja |β₁| o sube n.',
    );
}

export interface ResultadoMV {
  b: number[];
  ee: number[];
  z: number[];
  p: number[];
  logL: number;
  logL0: number;
  /** Pseudo R² de McFadden: 1 − ln L / ln L₀. */
  r2McFadden: number;
  /** Razón de verosimilitudes LR = 2(ln L − ln L₀) ~ χ²(1) bajo H₀: β₁ = 0. */
  LR: number;
  pLR: number;
  iter: number;
}

/**
 * Máxima verosimilitud por scoring de Fisher (Newton-Raphson con la información esperada, que en
 * el logit coincide con la observada), con recorte del paso si la verosimilitud no mejora.
 * La varianza asintótica es la inversa de la información: Σ f²/[F(1 − F)]·xx′.
 */
export function maximaVerosimilitud(e: Enlace, m: MuestraB): ResultadoMV {
  revisarSeparacion(m);
  const n = m.x.length;
  const ybar = media(m.y);
  // Arranque: el intercepto que reproduce la proporción muestral, pendiente 0.
  let b = [e === 'logit' ? Math.log(ybar / (1 - ybar)) : invNormalAprox(ybar), 0];
  let l = logVerosimilitud(e, m, b);
  const logL0 = l;
  let info: number[][] = [];
  let iter = 0;
  for (; iter < 100; iter++) {
    const g = [0, 0];
    info = [
      [0, 0],
      [0, 0],
    ];
    for (let i = 0; i < n; i++) {
      const z = b[0] + b[1] * m.x[i];
      const F = Math.min(1 - 1e-12, Math.max(1e-12, cdfEnlace(e, z)));
      const f = pdfEnlace(e, z);
      const w = (f * f) / (F * (1 - F));
      const s = ((m.y[i] - F) * f) / (F * (1 - F));
      const xi = [1, m.x[i]];
      for (let a = 0; a < 2; a++) {
        g[a] += s * xi[a];
        for (let c = 0; c < 2; c++) info[a][c] += w * xi[a] * xi[c];
      }
    }
    const inv = inversa(info);
    const paso = [inv[0][0] * g[0] + inv[0][1] * g[1], inv[1][0] * g[0] + inv[1][1] * g[1]];
    let t = 1;
    let nuevo = [b[0] + paso[0], b[1] + paso[1]];
    let ln = logVerosimilitud(e, m, nuevo);
    while (ln < l - 1e-12 && t > 1e-6) {
      t /= 2;
      nuevo = [b[0] + t * paso[0], b[1] + t * paso[1]];
      ln = logVerosimilitud(e, m, nuevo);
    }
    const cambio = Math.abs(nuevo[0] - b[0]) + Math.abs(nuevo[1] - b[1]);
    b = nuevo;
    l = ln;
    if (Math.max(Math.abs(b[0]), Math.abs(b[1])) > 1e3)
      throw new ErrorParametro(
        'La máxima verosimilitud no converge (casi separación perfecta). Baja |β₁| o sube n.',
      );
    if (cambio < 1e-10) break;
  }
  // Información en el óptimo para los errores estándar.
  const I = [
    [0, 0],
    [0, 0],
  ];
  for (let i = 0; i < n; i++) {
    const z = b[0] + b[1] * m.x[i];
    const F = Math.min(1 - 1e-12, Math.max(1e-12, cdfEnlace(e, z)));
    const f = pdfEnlace(e, z);
    const w = (f * f) / (F * (1 - F));
    const xi = [1, m.x[i]];
    for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) I[a][c] += w * xi[a] * xi[c];
  }
  const V = inversa(I);
  const ee = [Math.sqrt(V[0][0]), Math.sqrt(V[1][1])];
  const z = b.map((v, j) => v / ee[j]);
  const LR = Math.max(0, 2 * (l - logL0));
  return {
    b,
    ee,
    z,
    p: z.map((v) => 2 * (1 - normalCdf(Math.abs(v)))),
    logL: l,
    logL0,
    r2McFadden: 1 - l / logL0,
    LR,
    pLR: chi2Cola(LR, 1),
    iter: iter + 1,
  };
}

/** Inversa aproximada de Φ para el arranque (no necesita precisión). */
function invNormalAprox(p: number): number {
  let lo = -10;
  let hi = 10;
  for (let i = 0; i < 80; i++) {
    const mm = 0.5 * (lo + hi);
    if (normalCdf(mm) < p) lo = mm;
    else hi = mm;
  }
  return 0.5 * (lo + hi);
}

/** Modelo lineal de probabilidad: MCO de Y sobre X; cuenta las probabilidades predichas fuera de [0, 1]. */
export function mpl(m: MuestraB): { r: ResultadoMCO; fuera: number } {
  const r = mco(disenoSimple(m.x), m.y);
  return { r, fuera: r.ajustados.filter((v) => v < 0 || v > 1).length };
}

/** Efecto marginal ∂P/∂X = f(β₀ + β₁x)·β₁ en un punto, y su promedio en la muestra. */
export const efectoMarginal = (e: Enlace, b: number[], x: number): number =>
  pdfEnlace(e, b[0] + b[1] * x) * b[1];
export const efectoMarginalPromedio = (e: Enlace, b: number[], xs: number[]): number =>
  media(xs.map((x) => efectoMarginal(e, b, x)));

/** Porcentaje de aciertos con el umbral 0.5. */
export function aciertos(prob: number[], y: number[]): number {
  return y.reduce((s, v, i) => s + ((prob[i] >= 0.5 ? 1 : 0) === v ? 1 : 0), 0) / y.length;
}

/**
 * Perfil de la log-verosimilitud en β₁: para cada β₁ se maximiza en β₀ (Newton en una
 * dimensión). El intervalo de razón de verosimilitudes son los β₁ con ln L ≥ máx − χ²₁/2.
 */
export function perfilVerosimilitud(
  e: Enlace,
  m: MuestraB,
  b1s: number[],
  b0Inicial: number,
): number[] {
  let b0 = b0Inicial;
  return b1s.map((b1) => {
    for (let it = 0; it < 30; it++) {
      let g = 0;
      let h = 0;
      for (let i = 0; i < m.x.length; i++) {
        const z = b0 + b1 * m.x[i];
        const F = Math.min(1 - 1e-12, Math.max(1e-12, cdfEnlace(e, z)));
        const f = pdfEnlace(e, z);
        g += ((m.y[i] - F) * f) / (F * (1 - F));
        h += (f * f) / (F * (1 - F));
      }
      const paso = g / Math.max(h, 1e-12);
      b0 += Math.max(-5, Math.min(5, paso));
      if (Math.abs(paso) < 1e-7) break;
    }
    return logVerosimilitud(e, m, [b0, b1]);
  });
}
