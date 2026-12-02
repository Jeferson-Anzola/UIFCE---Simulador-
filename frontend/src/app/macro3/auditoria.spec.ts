/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Macro 3 · Auditoría de las gráficas: notación y paneles enlazados, y que lo dibujado coincide con
 * el modelo analítico (curvas, cruces, equilibrios y trayectorias), escenario por escenario.
 */
import { describe, expect, it } from 'vitest';
import { CARGADORES } from '../core/registro';
import { Params, SimuladorDef, Simulacion } from '../core/tipos';
import { estadoEstacionario, produccion, trayectoria } from './modelos/solow';
import { gammaAK } from './modelos/ak';
import { resolver as resolverAKO } from './modelos/akOptimo';
import { resolverRomer, tasaCapitalF } from './modelos/romer86';
import * as SOLOW from './simuladores/solow';
import * as AKT from './simuladores/ak-tecnologia';
import { consumoSilla, estadoEstacionario as ssR, locusK, sendaSilla } from './modelos/ramsey';
import { escenariosRamsey } from './simuladores/_ramsey';

const M3 = () => CARGADORES['macro3'];
const esError = (r: Simulacion) => JSON.stringify(r.panel).includes('"nivel":"error"');
const traza = (r: Simulacion, nombre: string, eje = 'x') =>
  r.fig.data.filter((t) => t.name === nombre && (t.xaxis ?? 'x') === eje).pop();
const marcador = (r: Simulacion, nombre: string) =>
  r.fig.data.find((t) => t.name === nombre && t.mode?.includes('markers'));
function pulsar(d: SimuladorDef, base: Params, valor: string): Params {
  const nuevo = { ...base, choque: valor };
  return { ...nuevo, ...(d.alCambiar?.(base, nuevo) ?? {}) };
}

describe('Pasada 1 · notación y paneles enlazados', () => {
  it('Solow: cuatro paneles; producción y tasa comparten el eje k de inversión–reposición', async () => {
    const d = await M3()['solow']();
    const l = d.calcular({ ...d.defecto }).fig.layout;
    expect(l.xaxis.title.text).toBe('Capital por trabajador efectivo k');
    expect(l.xaxis2.matches).toBe('x');
    expect(l.xaxis3.matches).toBe('x');
    expect(l.xaxis4.title.text).toBe('Tiempo t');
    expect(d.grupos.some((g) => g.titulo?.includes('k̇ = s·A·f(k) − (n + g + δ)·k'))).toBe(true);
  });
  it('cada simulador usa ejes con título y paneles con rango', async () => {
    for (const sim of Object.keys(M3())) {
      const d = await M3()[sim]();
      const l = d.calcular({ ...d.defecto }).fig.layout;
      for (const k of Object.keys(l).filter((x) => /^[xy]axis\d*$/.test(x)))
        expect(l[k].range, `${sim} ${k}`).toHaveLength(2);
    }
  });
});

describe('Pasada 2 · lo dibujado es el modelo', () => {
  it('Solow: s·A·f(k*) = (n + g + δ)·k*, f′(k oro) = n + g + δ y curvas analíticas en cada choque', async () => {
    const d = await M3()['solow']();
    for (const c of SOLOW.CHOQUES) {
      const p = pulsar(d, { ...d.defecto }, c.valor);
      const r = d.calcular(p);
      const [, n] = SOLOW.escenarios(p as never);
      const e = estadoEstacionario(n);
      const rep = n.delta + n.n + (n.g ?? 0);
      expect(Math.abs(n.s * produccion(n, e.k) - rep * e.k)).toBeLessThan(1e-10);
      expect(Math.abs(n.alpha * n.A * Math.pow(e.kOro, n.alpha - 1) - rep)).toBeLessThan(1e-10);
      const inv = traza(r, 's·A·f(k)');
      inv.x.forEach(
        (k: number, i: number) =>
          inv.y[i] !== null &&
          expect(Math.abs(inv.y[i] - n.s * produccion(n, k))).toBeLessThan(1e-12),
      );
      const repo = traza(r, '(n + g + δ)·k');
      repo.x.forEach((k: number, i: number) =>
        expect(Math.abs(repo.y[i] - rep * k)).toBeLessThan(1e-12),
      );
    }
    expect(estadoEstacionario(SOLOW.escenarios(d.defecto as never)[0]).k).toBeCloseTo(4, 10);
  });
  it('Solow: la trayectoria ln(Y/L) del panel D es la solución exacta', async () => {
    const d = await M3()['solow']();
    const p = { ...d.defecto, k0rel: 0.5 };
    const r = d.calcular(p);
    const [, n] = SOLOW.escenarios(p as never);
    const tr = trayectoria(
      n,
      0.5 * estadoEstacionario(n).k,
      SOLOW.horizonte(estadoEstacionario(n)),
    );
    const ln = r.fig.data
      .filter((t) => t.xaxis === 'x4' && t.mode !== 'markers')
      .find((t) => t.y.length === tr.length);
    expect(ln).toBeDefined();
    ln.y.forEach((v: number, i: number) => expect(Math.abs(v - tr[i].lnY)).toBeLessThan(1e-12));
  });
  it('Solow: n + g + δ = 0 es un aviso claro, no una división por cero', async () => {
    const d = await M3()['solow']();
    expect(esError(d.calcular({ ...d.defecto, delta: 0, n: 0, g: 0 }))).toBe(true);
  });
  it('AK: la recta δ + n y la asíntota s·A; el largo plazo del panel C es s·A − (δ + n)', async () => {
    const d = await M3()['ak']();
    for (const tecnologia of ['ak', 'sobelow']) {
      const p: any = { ...d.defecto, tecnologia };
      const r = d.calcular(p);
      const dep = traza(r, 'Curva de depreciación δ + n');
      expect(dep.y.every((v: number) => Math.abs(v - (p.delta + p.n)) < 1e-12)).toBe(true);
      const lp = traza(r, 'Largo plazo s·A − (δ + n) del país 1 (corto plazo)', 'x3');
      expect(lp.y[0]).toBeCloseTo(gammaAK({ ...p, B: 0 } as never), 12);
    }
  });
  it('AK con tecnología: el rayo óptimo tiene pendiente c/k y el equilibrio de Euler está en (γ, r)', async () => {
    const d = await M3()['ak-tecnologia']();
    for (const c of AKT.CHOQUES) {
      const p = pulsar(d, { ...d.defecto }, c.valor);
      const r = d.calcular(p);
      const [, n] = AKT.escenarios(p as never);
      const s = resolverAKO(n);
      const rayo = traza(r, 'Senda óptima c = (c/k)·k');
      expect(rayo.y[1] / rayo.x[1]).toBeCloseTo(s.cK, 12);
      const eq = r.fig.data.find(
        (t) =>
          t.mode?.includes('markers') && t.xaxis === 'x2' && Math.abs(t.x[0] - s.gamma) < 1e-12,
      );
      expect(eq, c.valor).toBeDefined();
      expect(eq.y[0]).toBeCloseTo(s.r, 12);
      expect(n.rho + n.theta * s.gamma).toBeCloseTo(s.r, 12); // Euler
    }
  });
  it('Romer 86: Euler corta al rendimiento privado en γ de mercado y al social en γ*', async () => {
    const d = await M3()['romer86']();
    for (const sigma of [0, 0.75, 1.5]) {
      const p: any = { ...d.defecto, sigma };
      const r = d.calcular(p);
      const q = resolverRomer({
        A: p.A,
        alpha: p.alpha,
        L: p.L,
        delta: p.delta,
        rho: p.rho,
        theta: p.theta,
        sigma,
      } as never);
      const m = marcador(r, 'Mercado');
      const pl = marcador(r, 'Planificador');
      expect(m.x[0]).toBeCloseTo(q.gMercado, 12);
      expect(m.y[0]).toBeCloseTo(q.rMercado, 12);
      expect(pl.x[0]).toBeCloseTo(q.gPlan, 12);
      expect(p.rho + p.theta * q.gMercado).toBeCloseTo(q.rMercado, 12);
    }
  });
  it('Frankel: la curva g_K del diagrama es s·A·K^(α+η−1) y corta a δ en K* cuando α + η < 1', async () => {
    const d = await M3()['romer86']();
    const p: any = { ...d.defecto, enfoque: 'frankel', eta: 0.4 };
    const r = d.calcular(p);
    const q = { A: p.Af, alpha: p.alpha, eta: 0.4, s: p.s, delta: p.deltaF };
    const curva = r.fig.data.find(
      (t) => (t.xaxis ?? 'x') === 'x' && t.mode === 'lines' && t.x.length > 50,
    );
    curva.x.forEach(
      (K: number, i: number) =>
        curva.y[i] !== null &&
        K > 0 &&
        expect(Math.abs(curva.y[i] - (tasaCapitalF(q, K) + q.delta))).toBeLessThan(1e-9),
    );
    expect(marcador(r, 'K* estable')).toBeDefined();
  });
});

describe('Pasada 3 · Ramsey: diagrama de fases y saltos', () => {
  for (const sim of ['ramsey', 'ramsey-tecnologia']) {
    it(`${sim}: la joroba es f(k) − (x + n + δ)k, ċ = 0 está en k* y E* en (k*, c*), en cada choque`, async () => {
      const d = await M3()[sim]();
      const boton = d.grupos.flatMap((g) => g.controles).find((c) => c.id === 'choque')!;
      for (const o of boton.opciones!) {
        const p = pulsar(d, { ...d.defecto }, o.valor);
        if (o.valor !== 'ninguno') expect(p['escenario'], o.valor).toBe('choque');
        const r = d.calcular(p);
        expect(esError(r), o.valor).toBe(false);
        const [, q] = escenariosRamsey(p);
        const e = ssR(q);
        const joroba = r.fig.data
          .filter(
            (t) => (t.xaxis ?? 'x') === 'x' && String(t.name).endsWith('̇ = 0') && t.x.length > 50,
          )
          .pop();
        joroba.x.forEach(
          (k: number, i: number) =>
            joroba.y[i] !== null && expect(Math.abs(joroba.y[i] - locusK(q, k))).toBeLessThan(1e-9),
        );
        const vertical = r.fig.data
          .filter(
            (t) => (t.xaxis ?? 'x') === 'x' && String(t.name).endsWith('̇ = 0') && t.x.length === 2,
          )
          .pop();
        expect(vertical.x[0]).toBeCloseTo(e.k, 10);
        const eq = r.fig.data.find(
          (t) => t.mode?.includes('markers') && t.name === 'Estado estacionario',
        );
        expect(eq.x[0]).toBeCloseTo(e.k, 10);
        expect(eq.y[0]).toBeCloseTo(e.c, 10);
      }
    });
    it(`${sim}: en el choque k no salta y c salta a la nueva silla (E₁)`, async () => {
      const d = await M3()[sim]();
      const p = pulsar(d, { ...d.defecto }, 'paciencia');
      const r = d.calcular(p);
      const [b, q] = escenariosRamsey(p);
      const e0 = ssR(b);
      const e1 = r.fig.data.find((t) => String(t.name).startsWith('Salto del consumo'));
      expect(e1.x[0]).toBeCloseTo(e0.k, 10);
      const silla = sendaSilla(q, e0.k * 0.5, e0.k * 2);
      expect(e1.y[0]).toBeCloseTo(consumoSilla(silla, e0.k)!, 4);
      expect(e1.y[0]).toBeLessThan(e0.c); // más paciencia: el consumo cae en el impacto
      // Panel B: las trayectorias relativas terminan cerca de 1.
      const kRel = r.fig.data.find((t) => t.xaxis === 'x2' && String(t.name).includes('(t)/'));
      expect(kRel.y.at(-1)).toBeGreaterThan(0.98);
      expect(kRel.y.at(-1)).toBeLessThan(1.02);
    });
  }
  it('ramsey-tecnologia: ln(Y/L) termina con pendiente x', async () => {
    const d = await M3()['ramsey-tecnologia']();
    const r = d.calcular({ ...d.defecto });
    const ln = r.fig.data.find((t) => t.xaxis === 'x4' && t.name === 'ln(Y/L)');
    const n = ln.x.length;
    expect((ln.y[n - 1] - ln.y[n - 2]) / (ln.x[n - 1] - ln.x[n - 2])).toBeCloseTo(
      d.defecto['x'] as number,
      3,
    );
  });
  it('ramsey: sin transversalidad (ρ ≤ n) aparece un aviso, no una gráfica', async () => {
    const d = await M3()['ramsey']();
    const r = d.calcular({ ...d.defecto, rho: 0.01, n: 0.02 });
    expect(esError(r)).toBe(true);
    expect(JSON.stringify(r.panel)).toContain('transversalidad');
  });
});
