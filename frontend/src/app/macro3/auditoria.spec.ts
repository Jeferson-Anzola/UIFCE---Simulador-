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
import * as R90 from './modelos/romer90';
import * as SCH from './modelos/schumpeter';
import * as AH from './modelos/aghionHowitt';
import * as VEN from './modelos/ventura';
import { escenariosAH } from './simuladores/aghion-howitt';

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

describe('Pasada 4 · bloque 3: ideas, innovación y economía abierta', () => {
  it('Romer (1990): los marcadores de mercado y planificador son la solución del motor y están sobre Euler', async () => {
    const d = await M3()['romer90']();
    for (const cambios of [
      {},
      { politica: 'id', sI: 0.5 },
      { politica: 'intermedios' },
      { modelo: 'equipo', lambda: 0.064 },
    ]) {
      const p: any = { ...d.defecto, ...cambios };
      const r = R90.resolver(p);
      const s = d.calcular(p);
      const m = marcador(s, 'Mercado');
      const pl = marcador(s, 'Planificador');
      expect(m.x[0]).toBeCloseTo(r.g, 12);
      expect(m.y[0]).toBeCloseTo(p.rho + p.theta * r.g, 12);
      expect(pl.x[0]).toBeCloseTo(r.gPlan, 12);
      expect(pl.y[0]).toBeCloseTo(R90.rendimientoSocial(p), 12);
      // La recta de arbitraje dibujada pasa por el punto de mercado.
      const arb = s.fig.data.find(
        (t) =>
          String(t.name).startsWith('Rendimiento privado de') ||
          String(t.name).startsWith('Rendimiento privado del'),
      );
      const i = arb.x.findIndex((x: number) => x >= r.g);
      if (i > 0) expect(arb.y[i]).toBeCloseTo(R90.arbitraje(p, arb.x[i]), 12);
    }
  });
  it('Schumpeter: n* está donde la curva verde vale 1 y la senda de un sector sube a saltos de ln γ', async () => {
    const d = await M3()['schumpeter']();
    const p: any = d.defecto;
    const s = d.calcular(p);
    const r = SCH.resolver(p);
    expect(marcador(s, 'Investigación de equilibrio').x[0]).toBeCloseTo(r.n, 12);
    const ln = s.fig.data.find((t) => t.name === 'ln A del sector');
    const saltos = ln.y
      .slice(1)
      .map((v: number, i: number) => v - ln.y[i])
      .filter((x: number) => x > 0);
    for (const x of saltos) expect(x).toBeCloseTo(Math.log(p.gamma), 12);
    const muchos = d.calcular({ ...p, sectores: 'muchos' });
    expect(muchos.fig.data.some((t) => t.name === 'ln A promedio')).toBe(true);
  });
  it('Aghion-Howitt: la estrella es el corte RR = KK; con choque de ahorro E₀ queda atrás y g* sube', async () => {
    const d = await M3()['aghion-howitt']();
    const s = d.calcular(d.defecto);
    const r = AH.estadoEstacionario(escenariosAH(d.defecto)[1]);
    const e = marcador(s, 'Estado estacionario');
    expect(e.x[0]).toBeCloseTo(r.kappa, 10);
    expect(e.y[0]).toBeCloseTo(r.g, 12);
    const p = pulsar(d, d.defecto, 'ahorro');
    p['escenario'] = 'choque';
    const c = d.calcular(p);
    const [b, n] = escenariosAH(p);
    expect(n.s).toBeCloseTo(b.s + 0.1, 12);
    expect(marcador(c, 'Estado estacionario inicial').x[0]).toBeCloseTo(
      AH.estadoEstacionario(b).kappa,
      10,
    );
    expect(marcador(c, 'Estado estacionario').y[0]).toBeGreaterThan(r.g);
  });
  it('Ventura: la estrella es (p_f*, A*) y con términos fijos las tasas no cambian en el tiempo', async () => {
    const d = await M3()['ventura']();
    const p: any = d.defecto;
    const ss = VEN.estadoEstacionario(p);
    const s = d.calcular(p);
    const e = marcador(s, 'Doméstico a largo plazo');
    expect(e.x[0]).toBeCloseTo(ss.pf, 12);
    expect(e.y[0]).toBeCloseTo(ss.A, 12);
    const f = d.calcular({ ...p, terminos: 'fijos' });
    const g = f.fig.data.find((t) => t.name === 'Doméstico g');
    expect(Math.max(...g.y) - Math.min(...g.y)).toBeLessThan(1e-15);
    const gf = d.calcular({ ...p, T: 200 }).fig.data.find((t) => t.name === 'Doméstico g');
    expect(gf.y[gf.y.length - 1]).toBeCloseTo(ss.gMundial, 4);
  });
});
