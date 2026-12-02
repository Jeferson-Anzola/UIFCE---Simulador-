/**
 * Macro 3 · Variedad de productos: Romer (1990) y su versión «de laboratorio» (Sala-i-Martin, cap. 9;
 * Aghion y Howitt, 2009, secciones 3.2.1 y 3.2.2).
 *
 * Producción final Y = L₁^(1−α)·∫₀ᴹ xᵢ^α di; cada intermedio lo produce un monopolista con una unidad
 * de bien final por unidad (precio 1/α y cantidad x = α^(2/(1−α))·L₁).
 *
 * «equipo» (lab-equipment): Ṁ = λ·R con R en bien final; L₁ = L.
 *   π = (1 − α)·α^((1+α)/(1−α))·L,  r = λπ,  g = (λπ − ρ)/θ.
 *   Planificador: x* = α^(1/(1−α))·L, Ψ = (1 − α)·α^(α/(1−α))·L (producto neto por variedad) y
 *   g* = (λΨ − ρ)/θ.
 * «trabajo» (Romer, 1990): Ṁ = λ·M·L₂ con L = L₁ + L₂ y desbordamiento del conocimiento M.
 *   r = α·λ·L₁ = α(λL − g),  g = (αλL − ρ)/(θ + α).  Planificador: g* = (λL − ρ)/θ.
 *
 * Políticas: subsidio a la I+D a la tasa sI (el innovador paga 1 − sI del costo) y subsidio a la
 * compra de intermedios (los productores finales pagan α·p: desaparece la distorsión estática).
 * Transversalidad: ρ > (1 − θ)·g.
 */
import { ErrorParametro, positivo } from '../../core/errores';

export interface ParamsRomer90 {
  modelo: string; // 'equipo' | 'trabajo'
  alpha: number;
  lambda: number;
  L: number;
  rho: number;
  theta: number;
  politica: string; // 'ninguna' | 'id' | 'intermedios'
  sI: number;
}

export interface ResRomer90 {
  /** Crecimiento de mercado (0 si no conviene investigar). */
  g: number;
  r: number;
  gPlan: number;
  rPlan: number;
  /** Beneficio por variedad (equipo: por período; trabajo: por unidad de M). */
  pi: number;
  /** Cantidad de cada intermedio en el mercado y en el óptimo. */
  x: number;
  xPlan: number;
  /** Trabajo en investigación (solo «trabajo»). */
  L2: number;
  L2Plan: number;
  /** Subsidio a la I+D que iguala g con g*. */
  sIOpt: number;
  /** ln del PIB por variedad, ln[(Y − X)/M], del mercado y del planificador. */
  nivel: number;
  nivelPlan: number;
}

const potencia = (a: number, e: number): number => Math.pow(a, e);

export function validar(p: ParamsRomer90): void {
  if (!(p.alpha > 0 && p.alpha < 1)) throw new ErrorParametro('α debe estar entre 0 y 1.');
  positivo('λ', p.lambda);
  positivo('L', p.L);
  positivo('ρ', p.rho);
  positivo('θ', p.theta);
  if (p.politica === 'id' && !(p.sI >= 0 && p.sI < 1))
    throw new ErrorParametro('El subsidio a la I+D debe estar entre 0 y 1.');
}

/** PIB por variedad (Y − X)/M = L₁^(1−α)·x^α − x. */
const pibPorVariedad = (L1: number, x: number, a: number): number =>
  potencia(L1, 1 - a) * potencia(x, a) - x;

export function resolver(p: ParamsRomer90): ResRomer90 {
  validar(p);
  const a = p.alpha;
  const sub = p.politica === 'id' ? p.sI : 0;
  const inter = p.politica === 'intermedios';
  let g: number;
  let r: number;
  let gPlan: number;
  let pi: number;
  let x: number;
  let xPlan: number;
  let L2 = 0;
  let L2Plan = 0;
  let sIOpt: number;
  let L1 = p.L;
  let L1Plan = p.L;
  if (p.modelo === 'trabajo') {
    const lL = p.lambda * p.L;
    // Con subsidio a intermedios el rendimiento privado de investigar es λ·L₁ (en vez de α·λ·L₁).
    const k = inter ? 1 : a;
    // r = k·λ·L₁/(1 − sI), L₁ = L − g/λ, r = ρ + θg  ⇒  g = (k·λL − (1 − sI)ρ)/(k + (1 − sI)θ).
    const u = 1 - sub;
    g = Math.max(0, (k * lL - u * p.rho) / (k + u * p.theta));
    L2 = g / p.lambda;
    L1 = p.L - L2;
    r = p.rho + p.theta * g; // sin I+D (g = 0) el interés es ρ
    gPlan = Math.max(0, (lL - p.rho) / p.theta);
    L2Plan = gPlan / p.lambda;
    L1Plan = p.L - L2Plan;
    if (L1Plan <= 0)
      throw new ErrorParametro('El planificador pondría a todos a investigar: sube θ o ρ.');
    // Con subsidio a intermedios el monopolista vende más (precio pagado α/α = 1) y su beneficio es Ψ·L₁.
    pi =
      (inter ? (1 - a) * potencia(a, a / (1 - a)) : (1 - a) * potencia(a, (1 + a) / (1 - a))) * L1;
    // Subsidio a la I+D que iguala g con g* (con la distorsión estática presente).
    sIOpt = 1 - (a * ((p.theta - 1) * lL + p.rho)) / (p.theta * lL);
  } else {
    const piM = (1 - a) * potencia(a, (1 + a) / (1 - a)) * p.L;
    const psi = (1 - a) * potencia(a, a / (1 - a)) * p.L;
    pi = inter ? psi : piM;
    r = (p.lambda * pi) / (1 - sub);
    g = Math.max(0, (r - p.rho) / p.theta);
    if (g === 0) r = p.rho;
    gPlan = Math.max(0, (p.lambda * psi - p.rho) / p.theta);
    sIOpt = 1 - piM / psi; // = 1 − α^(1/(1−α))
  }
  x = (inter ? potencia(a, 1 / (1 - a)) : potencia(a, 2 / (1 - a))) * L1;
  xPlan = potencia(a, 1 / (1 - a)) * L1Plan;
  if (g > 0 && p.rho <= (1 - p.theta) * g)
    throw new ErrorParametro(
      `No se cumple la transversalidad del mercado: ρ ≤ (1 − θ)·g = ${((1 - p.theta) * g).toFixed(4)}. Sube ρ o θ.`,
    );
  if (gPlan > 0 && p.rho <= (1 - p.theta) * gPlan)
    throw new ErrorParametro(
      `No se cumple la transversalidad del planificador: ρ ≤ (1 − θ)·g* = ${((1 - p.theta) * gPlan).toFixed(4)}. Sube ρ o θ.`,
    );
  return {
    g,
    r,
    gPlan,
    rPlan: p.rho + p.theta * gPlan,
    pi,
    x,
    xPlan,
    L2,
    L2Plan,
    sIOpt,
    nivel: Math.log(pibPorVariedad(L1, x, a)),
    nivelPlan: Math.log(pibPorVariedad(L1Plan, xPlan, a)),
  };
}

/** Rendimiento privado de la investigación como función de g (recta de arbitraje del panel A). */
export function arbitraje(p: ParamsRomer90, g: number): number {
  const a = p.alpha;
  const sub = p.politica === 'id' ? p.sI : 0;
  const inter = p.politica === 'intermedios';
  if (p.modelo === 'trabajo') return ((inter ? 1 : a) * (p.lambda * p.L - g)) / (1 - sub);
  const pi = inter
    ? (1 - a) * potencia(a, a / (1 - a)) * p.L
    : (1 - a) * potencia(a, (1 + a) / (1 - a)) * p.L;
  return (p.lambda * pi) / (1 - sub);
}

/** Rendimiento social: trabajo λL (constante); equipo λΨ. */
export function rendimientoSocial(p: ParamsRomer90): number {
  if (p.modelo === 'trabajo') return p.lambda * p.L;
  return p.lambda * (1 - p.alpha) * potencia(p.alpha, p.alpha / (1 - p.alpha)) * p.L;
}
