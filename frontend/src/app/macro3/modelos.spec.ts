/**
 * Macro 3 · Pruebas matemáticas y teóricas de los motores: ejercicios de las fichas, propiedades de
 * cada modelo (estado estacionario, regla de oro, Euler, transversalidad, casos de Frankel…) y los
 * resultados clásicos de los manuales.
 */
import { describe, expect, it } from 'vitest';
import { derivada } from '../core/errores';
import {
  capitalEn,
  estadoEstacionario,
  produccion,
  tasaCapital,
  trayectoria,
} from './modelos/solow';
import * as AK from './modelos/ak';
import { resolver as resolverAKO } from './modelos/akOptimo';
import { capitalEnF, capitalEstacionario, caso, resolverRomer } from './modelos/romer86';
import { SIM as SIM_SOLOW } from './simuladores/solow';
import { teoria } from './teoria';
import * as R from './modelos/ramsey';
import * as R90 from './modelos/romer90';
import * as SCH from './modelos/schumpeter';
import * as AH from './modelos/aghionHowitt';
import * as VEN from './modelos/ventura';

describe('Solow (movido de Macro 2)', () => {
  const p = { A: 1, alpha: 0.5, s: 0.3, delta: 0.08, n: 0.05, g: 0.02 };
  it('ejercicio del modal: k* = 4, y* = 2, c* = 1.4', () => {
    const r = estadoEstacionario(p);
    expect(r.k).toBeCloseTo(4, 12);
    expect(r.y).toBeCloseTo(2, 12);
    expect(r.c).toBeCloseTo(1.4, 12);
  });
  it('ejercicio del modal: s = 0.45 ⇒ k* = 9, y* = 3, c* = 1.65', () => {
    const r = estadoEstacionario({ ...p, s: 0.45 });
    expect(r.k).toBeCloseTo(9, 12);
    expect(r.y).toBeCloseTo(3, 12);
    expect(r.c).toBeCloseTo(1.65, 12);
  });
  it('en k* la inversión iguala la reposición; la regla de oro maximiza c', () => {
    const r = estadoEstacionario(p);
    expect(p.s * produccion(p, r.k)).toBeCloseTo((p.delta + p.n + p.g) * r.k, 12);
    expect(r.sOro).toBe(0.5);
    expect(r.kOro).toBeCloseTo(100 / 9, 10);
    expect(r.cOro).toBeCloseTo(5 / 3, 10);
    for (const s of [0.3, 0.45, 0.6, 0.8])
      expect(estadoEstacionario({ ...p, s }).c).toBeLessThanOrEqual(r.cOro + 1e-12);
    expect(estadoEstacionario({ ...p, s: 0.5 }).c).toBeCloseTo(r.cOro, 12);
  });
  it('los valores por defecto del simulador son los del ejercicio', () => {
    expect(SIM_SOLOW.defecto).toMatchObject(p);
    const t = teoria('solow', {})!;
    expect(t.ejemplo.resultado).toContain('k* = 4, y* = 2 y c* = 1.4');
    expect(t.ejemplo.resultado).toContain('k* = 9, y* = 3 y c* = 1.65');
  });
  it('transición: la solución exacta cumple k̇ = s·f(k) − (n + g + δ)·k y converge a k*', () => {
    const k0 = 1;
    for (const t of [0.5, 5, 20, 60]) {
      const kd = derivada((x) => capitalEn(p, k0, x), t, 1e-4);
      const k = capitalEn(p, k0, t);
      expect(kd).toBeCloseTo(p.s * produccion(p, k) - (p.n + p.g + p.delta) * k, 7);
    }
    expect(capitalEn(p, k0, 0)).toBeCloseTo(1, 12);
    expect(capitalEn(p, k0, 500)).toBeCloseTo(4, 8);
  });
  it('diagrama de Sala: γₖ > 0 por debajo de k*, = 0 en k* y < 0 por encima; decrece con k (convergencia)', () => {
    expect(tasaCapital(p, 1)).toBeGreaterThan(0);
    expect(tasaCapital(p, 4)).toBeCloseTo(0, 12);
    expect(tasaCapital(p, 9)).toBeLessThan(0);
    expect(tasaCapital(p, 1)).toBeGreaterThan(tasaCapital(p, 2));
  });
  it('vida media: en t = ln 2/β se cerró la mitad de la brecha en k^(1−α)', () => {
    const r = estadoEstacionario(p);
    const z = (k: number) => Math.pow(k, 1 - p.alpha);
    const k0 = 1;
    expect(z(capitalEn(p, k0, r.vidaMedia))).toBeCloseTo((z(k0) + z(r.k)) / 2, 10);
    expect(r.lambda).toBeCloseTo(0.5 * 0.15, 12);
  });
  it('trayectoria: ln(Y/L) incluye g·t y su pendiente final tiende a g', () => {
    const tr = trayectoria(p, 4, 100, 101);
    const pend = (tr[100].lnY - tr[99].lnY) / (tr[100].t - tr[99].t);
    expect(pend).toBeCloseTo(p.g, 10);
    expect(tr[100].gy).toBeCloseTo(p.g, 10);
  });
});

describe('AK y Sobelow', () => {
  const ak = { A: 0.5, s: 0.2, delta: 0.05, n: 0.01, B: 0, alpha: 0.5 };
  it('AK puro: γ = s·A − (δ + n) para cualquier k (sin transición) y k(t) = k₀·e^{γt}', () => {
    expect(AK.gammaAK(ak)).toBeCloseTo(0.04, 12);
    for (const k of [0.1, 1, 50]) expect(AK.tasaCapital(ak, k)).toBeCloseTo(0.04, 12);
    expect(AK.capitalEn(ak, 2, 10)).toBeCloseTo(2 * Math.exp(0.4), 10);
    expect(AK.estadoEstacionario(ak)).toBeNull();
  });
  it('Sobelow: γ decrece con k y tiende a s·A − (δ + n); con s·A < δ + n hay k*', () => {
    const sb = { ...ak, B: 1 };
    expect(AK.tasaCapital(sb, 0.25)).toBeGreaterThan(AK.tasaCapital(sb, 1));
    expect(AK.tasaCapital(sb, 1e8)).toBeCloseTo(0.04, 4);
    const baja = { ...sb, A: 0.1 };
    expect(AK.estadoEstacionario(baja)).toBeCloseTo(25, 10);
    expect(AK.tasaCapital(baja, 25)).toBeCloseTo(0, 12);
  });
  it('Sobelow: el país pobre crece más (convergencia condicional) y la brecha se reduce', () => {
    const sb = { ...ak, B: 1 };
    const rico = AK.trayectoria(sb, 1, 60, 2);
    const pobre = AK.trayectoria(sb, 0.25, 60, 2);
    expect(pobre[0].gy).toBeGreaterThan(rico[0].gy);
    expect(rico[1].lnY - pobre[1].lnY).toBeLessThan(rico[0].lnY - pobre[0].lnY);
  });
  it('AK puro: la brecha de ln y se mantiene con igual ahorro (sin convergencia)', () => {
    const a = AK.trayectoria(ak, 1, 60, 2);
    const b = AK.trayectoria(ak, 0.25, 60, 2);
    expect(a[1].lnY - b[1].lnY).toBeCloseTo(Math.log(4), 10);
  });
});

describe('AK con hogares que optimizan', () => {
  const p = {
    A: 0.12,
    delta: 0.03,
    n: 0.01,
    rho: 0.03,
    theta: 2,
    tau: 0,
    modelo: 'ak',
    alpha: 0.3,
  };
  it('Euler: γ = (A − δ − ρ)/θ = 3 %, c/k = 0.05 y s = 0.583', () => {
    const r = resolverAKO(p);
    expect(r.gamma).toBeCloseTo(0.03, 12);
    expect(r.cK).toBeCloseTo(0.05, 12);
    expect(r.s).toBeCloseTo(0.07 / 0.12, 12);
    expect(r.gamma).toBeCloseTo(r.gammaPlan, 12); // sin impuesto mercado = planificador
  });
  it('la senda c = (c/k)·k cumple k̇/k = γ (el rayo es invariante)', () => {
    const r = resolverAKO(p);
    expect(r.At - p.delta - p.n - r.cK).toBeCloseTo(r.gamma, 12);
  });
  it('impuesto: τ = 0.4 ⇒ γ = 1.2 %; el crecimiento cae con τ', () => {
    expect(resolverAKO({ ...p, tau: 0.4 }).gamma).toBeCloseTo(0.012, 12);
    expect(resolverAKO({ ...p, tau: 0.2 }).gamma).toBeGreaterThan(
      resolverAKO({ ...p, tau: 0.3 }).gamma,
    );
  });
  it('transversalidad: θ pequeño con mucho rendimiento da error claro', () => {
    expect(() => resolverAKO({ ...p, theta: 0.5, A: 0.4 })).toThrow(/transversalidad/);
  });
  it('capital humano: Ã = A·α^α(1 − α)^(1−α) y H/K = (1 − α)/α', () => {
    const r = resolverAKO({ ...p, modelo: 'humano', A: 0.22 });
    expect(r.At).toBeCloseTo(0.22 * Math.pow(0.3, 0.3) * Math.pow(0.7, 0.7), 12);
    expect(r.hK).toBeCloseTo(7 / 3, 12);
  });
});

describe('Frankel y Romer (1986)', () => {
  const f = { A: 0.5, alpha: 0.4, eta: 0.4, s: 0.2, delta: 0.05 };
  it('tres casos según α + η', () => {
    expect(caso(f)).toBe('decrecientes');
    expect(caso({ ...f, eta: 0.6 })).toBe('constantes');
    expect(caso({ ...f, eta: 0.8 })).toBe('crecientes');
  });
  it('α + η < 1: K* = (s·A/δ)^{1/(1−α−η)} = 32 y es estable', () => {
    expect(capitalEstacionario(f)).toBeCloseTo(32, 10);
    expect(capitalEnF(f, 1, 3000)).toBeCloseTo(32, 6);
    expect(capitalEnF(f, 100, 3000)).toBeCloseTo(32, 6);
  });
  it('α + η = 1: K crece a s·A − δ = 5 %', () => {
    expect(capitalEnF({ ...f, eta: 0.6 }, 1, 10)).toBeCloseTo(Math.exp(0.5), 10);
  });
  it('α + η > 1: K* inestable, explosión desde arriba y colapso desde abajo', () => {
    const c = { ...f, eta: 0.8 };
    const Ks = capitalEstacionario(c)!;
    expect(capitalEnF(c, Ks * 1.01, 1000)).toBe(Infinity);
    expect(capitalEnF(c, Ks * 0.99, 1000)).toBeLessThan(Ks * 0.01);
  });
  const r = { A: 0.15, alpha: 0.4, L: 1, delta: 0.02, rho: 0.02, theta: 2, sigma: 0 };
  it('mercado 1 %, planificador 5.5 %; σ* = (1 − α)/α los iguala', () => {
    const m = resolverRomer(r);
    expect(m.gMercado).toBeCloseTo(0.01, 12);
    expect(m.gPlan).toBeCloseTo(0.055, 12);
    expect(m.sigmaOpt).toBeCloseTo(1.5, 12);
    const o = resolverRomer({ ...r, sigma: 1.5 });
    expect(o.gMercado).toBeCloseTo(o.gPlan, 12);
  });
  it('efecto escala: γ crece con L en el mercado y en el planificador', () => {
    expect(resolverRomer({ ...r, L: 2 }).gMercado).toBeGreaterThan(resolverRomer(r).gMercado);
    expect(resolverRomer({ ...r, L: 2 }).gPlan).toBeGreaterThan(resolverRomer(r).gPlan);
  });
  it('sin solución acotada (A·L^(1−α) − δ ≤ γ*) se avisa', () => {
    expect(() => resolverRomer({ ...r, theta: 0.5, L: 3, A: 0.4 })).toThrow(/acotada/);
  });
});

describe('Ramsey-Cass-Koopmans', () => {
  const p = { A: 1, alpha: 0.5, delta: 0.05, n: 0.01, rho: 0.05, theta: 2, x: 0 };
  it('ejercicio de la ficha: k* = 25, y* = 5, c* = 3.5, r* = 0.05 y s* = 0.3', () => {
    const r = R.estadoEstacionario(p);
    expect(r.k).toBeCloseTo(25, 10);
    expect(r.y).toBeCloseTo(5, 10);
    expect(r.c).toBeCloseTo(3.5, 10);
    expect(r.r).toBeCloseTo(0.05, 12);
    expect(r.s).toBeCloseTo(0.3, 12);
  });
  it('regla de oro modificada: k* < k oro = (αA/(n + δ))^(1/(1−α)) y c* < c oro', () => {
    const r = R.estadoEstacionario(p);
    expect(r.kOro).toBeCloseTo(Math.pow(0.5 / 0.06, 2), 9);
    expect(r.k).toBeLessThan(r.kOro);
    expect(r.c).toBeLessThan(r.cOro);
  });
  it('con progreso técnico: k̂* = 25, ĉ* = 3.25, r* = ρ + θx y s* = α(x + n + δ)/(δ + ρ + θx)', () => {
    const q = { ...p, rho: 0.03, x: 0.01 };
    const r = R.estadoEstacionario(q);
    expect(r.k).toBeCloseTo(25, 10);
    expect(r.c).toBeCloseTo(3.25, 10);
    expect(r.r).toBeCloseTo(q.rho + q.theta * q.x, 12);
    for (const v of [q, { ...q, theta: 1.2, x: 0.03 }, { ...q, alpha: 0.3, A: 1.4 }]) {
      const e = R.estadoEstacionario(v);
      expect(e.s).toBeCloseTo(
        (v.alpha * (v.x + v.n + v.delta)) / (v.delta + v.rho + v.theta * v.x),
        12,
      );
    }
  });
  it('transversalidad: ρ − n ≤ (1 − θ)·x da un error claro', () => {
    expect(() => R.estadoEstacionario({ ...p, rho: 0.01, n: 0.01, theta: 0.5, x: 0.03 })).toThrow(
      /transversalidad/,
    );
    expect(() => R.estadoEstacionario({ ...p, rho: 0.01, n: 0.01 })).toThrow(/transversalidad/);
  });
  it('senda de silla: creciente, bajo la joroba si k < k* y sobre ella si k > k*; pendiente en E* = la del vector propio', () => {
    const r = R.estadoEstacionario(p);
    const s = R.sendaSilla(p, 1, 60);
    for (let i = 1; i < s.k.length; i++) expect(s.c[i]).toBeGreaterThan(s.c[i - 1]);
    expect(R.kPunto(p, 10, R.consumoSilla(s, 10)!)).toBeGreaterThan(0);
    expect(R.kPunto(p, 45, R.consumoSilla(s, 45)!)).toBeLessThan(0);
    const h = 0.01;
    const pend = (R.consumoSilla(s, r.k + h)! - R.consumoSilla(s, r.k - h)!) / (2 * h);
    expect(pend).toBeCloseTo(r.pendiente, 4);
  });
  it('caso exacto θ = 1/s*: la silla es c = (1 − s*)·f(k) y la tasa de ahorro no cambia en la transición', () => {
    const q = { ...p, theta: 1 / 0.3 };
    const r = R.estadoEstacionario(q);
    expect(r.s).toBeCloseTo(0.3, 12);
    const s = R.sendaSilla(q, 2, 60);
    for (const k of [3, 8, 15, 40, 55])
      expect(R.consumoSilla(s, k)! / ((1 - r.s) * R.produccion(q, k))).toBeCloseTo(1, 5);
    for (const pt of R.transicion(q, 5, 80, 81)) expect(pt.s).toBeCloseTo(0.3, 5);
  });
  it('regla del ahorro: s* < 1/θ ⇒ s baja durante la transición desde abajo; s* > 1/θ ⇒ sube', () => {
    const baja = R.transicion(p, 12.5, 60, 3);
    expect(baja[0].s).toBeGreaterThan(baja[2].s);
    const sube = R.transicion({ ...p, theta: 5 }, 12.5, 60, 3);
    expect(sube[0].s).toBeLessThan(sube[2].s);
  });
  it('transición: converge a k* a la velocidad λ de la linealización', () => {
    const r = R.estadoEstacionario(p);
    const tr = R.transicion(p, 12.5, 200, 201);
    expect(r.k - tr[200].k).toBeGreaterThan(0); // llega desde abajo, sin pasarse
    expect(r.k - tr[200].k).toBeLessThan(0.01);
    const ratio = (tr[150].k - r.k) / (tr[140].k - r.k);
    expect(Math.log(ratio) / 10).toBeCloseTo(r.lambda, 3);
    expect(Math.log(2) / -r.lambda).toBeCloseTo(r.vidaMedia, 12);
  });
});

describe('Romer (1990) y modelo de laboratorio', () => {
  const t = {
    modelo: 'trabajo',
    alpha: 0.5,
    lambda: 0.01,
    L: 10,
    rho: 0.02,
    theta: 1,
    politica: 'ninguna',
    sI: 0,
  };
  const e = { ...t, modelo: 'equipo', lambda: 0.064 };
  it('ejercicio de la ficha (trabajo): g = 2 %, g* = 8 %, L₂ = 2 y s_I* = 0.9 lleva g a g*', () => {
    const r = R90.resolver(t);
    expect(r.g).toBeCloseTo(0.02, 12);
    expect(r.gPlan).toBeCloseTo(0.08, 12);
    expect(r.L2).toBeCloseTo(2, 10);
    expect(r.sIOpt).toBeCloseTo(0.9, 12);
    expect(R90.resolver({ ...t, politica: 'id', sI: r.sIOpt }).g).toBeCloseTo(r.gPlan, 12);
  });
  it('el equilibrio de mercado está en el corte de Euler con la recta de arbitraje (varios casos)', () => {
    for (const q of [
      t,
      { ...t, alpha: 0.3, theta: 2.5, L: 25 },
      { ...t, politica: 'id', sI: 0.4 },
      { ...t, politica: 'intermedios' },
      e,
      { ...e, politica: 'id', sI: 0.3, theta: 1.7 },
    ]) {
      const r = R90.resolver(q);
      expect(R90.arbitraje(q, r.g)).toBeCloseTo(q.rho + q.theta * r.g, 12);
      expect(r.r).toBeCloseTo(q.rho + q.theta * r.g, 12);
    }
  });
  it('subsidio a intermedios: corrige todo en el laboratorio, pero no en Romer (1990)', () => {
    const lab = R90.resolver({ ...e, politica: 'intermedios' });
    expect(lab.g).toBeCloseTo(lab.gPlan, 12);
    expect(lab.x).toBeCloseTo(lab.xPlan, 12);
    const tr = R90.resolver({ ...t, politica: 'intermedios' });
    expect(tr.g).toBeGreaterThan(R90.resolver(t).g);
    expect(tr.g).toBeLessThan(tr.gPlan - 0.01);
    expect(R90.resolver({ ...e, politica: 'id', sI: R90.resolver(e).sIOpt }).g).toBeCloseTo(
      lab.gPlan,
      12,
    );
  });
  it('distorsión estática: por trabajador en producción, el monopolio vende α^(1/(1−α)) veces lo eficiente', () => {
    for (const q of [t, e, { ...t, alpha: 0.7 }]) {
      const r = R90.resolver(q);
      const ratio = r.x / (q.L - r.L2) / (r.xPlan / (q.L - r.L2Plan));
      expect(ratio).toBeCloseTo(Math.pow(q.alpha, 1 / (1 - q.alpha)), 12);
      expect(ratio).toBeLessThan(1);
    }
  });
  it('efecto escala: g y g* crecen con L; sin I+D rentable g = 0 y r = ρ', () => {
    expect(R90.resolver({ ...t, L: 20 }).g).toBeGreaterThan(R90.resolver(t).g);
    expect(R90.resolver({ ...e, L: 20 }).gPlan).toBeGreaterThan(R90.resolver(e).gPlan);
    const nada = R90.resolver({ ...t, L: 3 });
    expect(nada.g).toBe(0);
    expect(nada.r).toBe(t.rho);
  });
  it('transversalidad: con θ < 1 y ρ pequeño se rechaza', () => {
    expect(() => R90.resolver({ ...e, theta: 0.5, rho: 0.005, lambda: 0.1 })).toThrow(
      /transversalidad/,
    );
  });
});

describe('Schumpeter (escaleras de calidad)', () => {
  const p = { alpha: 0.5, sigma: 0.5, lambda: 0.5, L: 10, gamma: 1.25, chi: 3 };
  it('ejercicio de la ficha: π = 0.0625, μ = 0.078125, g = 1.953 %; con χ = 1.5, g = 1.736 %', () => {
    const r = SCH.resolver(p);
    expect(r.pi).toBeCloseTo(0.0625, 14);
    expect(r.mu).toBeCloseTo(0.078125, 14);
    expect(r.g).toBeCloseTo(0.01953125, 14);
    expect(SCH.resolver({ ...p, chi: 1.5 }).g).toBeCloseTo(0.15625 / 9, 14);
  });
  it('el beneficio es continuo en χ = 1/α, crece con χ por debajo y es plano por encima', () => {
    for (const a of [0.3, 0.5, 0.7]) {
      const u = 1 / a;
      expect(SCH.beneficio({ alpha: a, chi: u - 1e-9 })).toBeCloseTo(
        SCH.beneficio({ alpha: a, chi: u }),
        7,
      );
      expect(SCH.beneficio({ alpha: a, chi: u * 0.8 })).toBeGreaterThan(
        SCH.beneficio({ alpha: a, chi: u * 0.6 }),
      );
      expect(SCH.beneficio({ alpha: a, chi: u * 1.5 })).toBe(SCH.beneficio({ alpha: a, chi: u }));
    }
  });
  it('arbitraje: el beneficio marginal en n* es exactamente 1 (el costo)', () => {
    for (const q of [p, { ...p, sigma: 0.3, chi: 1.4 }, { ...p, lambda: 0.2, L: 3 }])
      expect(SCH.beneficioMarginal(q, SCH.resolver(q).n)).toBeCloseTo(1, 12);
  });
  it('con muchos sectores ln A(T)/T se acerca a ln(1 + g); la semilla reproduce la historia', () => {
    const r = SCH.resolver(p);
    const s = SCH.simular(p, 200, 7, 2000, 0);
    expect(Math.abs(s.lnA[200] / 200 - Math.log(1 + r.g))).toBeLessThan(0.002);
    expect(Math.abs(s.innovaciones / (200 * 2000) - r.mu)).toBeLessThan(0.003);
    expect(SCH.simular(p, 50, 3).lnA).toEqual(SCH.simular(p, 50, 3).lnA);
    const uno = SCH.simular(p, 80, 3).lnA;
    for (let i = 1; i < uno.length; i++)
      expect([0, Math.log(p.gamma)].some((d) => Math.abs(uno[i] - uno[i - 1] - d) < 1e-12)).toBe(
        true,
      );
  });
  it('μ ≥ 1 se rechaza', () => {
    expect(() => SCH.resolver({ ...p, lambda: 1, L: 200 })).toThrow(/μ/);
  });
});

describe('Aghion-Howitt 5.4 (capital e innovación)', () => {
  const p = { alpha: 0.5, sigma: 0.5, lambda: 0.5, gamma: 1.25, s: 0.2, delta: 0.05 };
  it('en κ* se cortan RR y KK; RR crece y KK decrece con κ', () => {
    const r = AH.estadoEstacionario(p);
    expect(AH.curvaKK(p, r.kappa)).toBeCloseTo(AH.curvaRR(p, r.kappa), 12);
    expect(r.kappa).toBeCloseTo(7.76542835943484, 8);
    expect(AH.curvaRR(p, 2 * r.kappa)).toBeGreaterThan(AH.curvaRR(p, r.kappa));
    expect(AH.curvaKK(p, 2 * r.kappa)).toBeLessThan(AH.curvaKK(p, r.kappa));
  });
  it('más ahorro sube g* y κ*; mejor I+D sube g* pero baja κ*', () => {
    const r = AH.estadoEstacionario(p);
    const s = AH.estadoEstacionario({ ...p, s: 0.3 });
    const l = AH.estadoEstacionario({ ...p, lambda: 0.7 });
    expect(s.g).toBeGreaterThan(r.g);
    expect(s.kappa).toBeGreaterThan(r.kappa);
    expect(l.g).toBeGreaterThan(r.g);
    expect(l.kappa).toBeLessThan(r.kappa);
  });
  it('la transición converge a κ* desde abajo y desde arriba; g_t sigue la curva RR', () => {
    const r = AH.estadoEstacionario(p);
    for (const k0 of [0.3 * r.kappa, 2.5 * r.kappa]) {
      const tr = AH.transicion(p, k0, 400);
      expect(tr[400].kappa).toBeCloseTo(r.kappa, 5);
      expect(tr[17].g).toBeCloseTo(AH.curvaRR(p, tr[17].kappa), 14);
    }
  });
  it('el beneficio ajustado es el máximo de α·x^α − R·x con R = α²κ^(α−1) (derivada nula en x = κ)', () => {
    for (const k of [0.5, 3, 20]) {
      const R = 0.25 * Math.pow(k, -0.5);
      const pi = (x: number) => 0.5 * Math.sqrt(x) - R * x;
      expect(derivada(pi, k)).toBeCloseTo(0, 8);
      expect(pi(k)).toBeCloseTo(AH.beneficioAjustado(p, k), 12);
    }
  });
});

describe('Acemoglu-Ventura (AK abierta)', () => {
  const p = { alpha: 0.5, s: 0.3, sf: 0.2, delta: 0.04 };
  it('ejercicio de la ficha: k_R* = 2.25, p_f* = 1.5 y g* = 2.12 % para los dos países', () => {
    const r = VEN.estadoEstacionario(p);
    expect(r.kR).toBeCloseTo(2.25, 12);
    expect(r.pf).toBeCloseTo(1.5, 12);
    expect(r.g).toBeCloseTo(r.gMundial, 12);
    expect(r.gf).toBeCloseTo(r.gMundial, 12);
    expect(r.gMundial).toBeCloseTo(0.25 * Math.sqrt(0.06) - 0.04, 12);
  });
  it('la solución exacta k_R(t) cumple la EDO y converge a k_R*', () => {
    for (const q of [p, { alpha: 0.3, s: 0.15, sf: 0.4, delta: 0.02 }])
      for (const k0 of [0.3, 1, 6]) {
        const f = (t: number) => Math.log(VEN.capitalRelativo(q, k0, t));
        for (const t of [0, 5, 37]) {
          const e = VEN.enEstado(q, VEN.capitalRelativo(q, k0, t));
          expect(derivada(f, t)).toBeCloseTo(e.g - e.gf, 7);
        }
        expect(VEN.capitalRelativo(q, k0, 2000)).toBeCloseTo(VEN.estadoEstacionario(q).kR, 8);
      }
  });
  it('vida media: la brecha de ln u se reduce a la mitad cerca de k_R*', () => {
    const r = VEN.estadoEstacionario(p);
    const a = (1 - p.alpha) / 2;
    const brecha = (t: number) => Math.log(VEN.capitalRelativo(p, r.kR * 1.001, t) / r.kR) * a;
    expect(brecha(r.vidaMedia) / brecha(0)).toBeCloseTo(0.5, 3);
  });
  it('la trayectoria: ln K − ln K_f = ln k_R y ambas tasas tienden a g*', () => {
    const tr = VEN.trayectoria(p, 1, 300);
    for (const x of [tr[0], tr[50], tr[200]])
      expect(x.lnK - x.lnKf).toBeCloseTo(Math.log(x.kR), 12);
    const fin = tr[tr.length - 1];
    expect(fin.g).toBeCloseTo(VEN.estadoEstacionario(p).gMundial, 5);
    expect((tr[200].lnKf - tr[199].lnKf) / (tr[200].t - tr[199].t)).toBeCloseTo(tr[200].gf, 4);
  });
});
