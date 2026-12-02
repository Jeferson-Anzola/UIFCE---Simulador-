/**
 * Macro 3 · Paridad con fixtures numéricos independientes (tools/fixtures_macro3.py).
 *
 * El script de Python no usa las fórmulas cerradas del motor: resuelve cada modelo con raíces (brentq),
 * optimización (minimize_scalar), integración de las EDO (solve_ivp, DOP853 a 1e-11) o disparo. Aquí se
 * comprueba que el motor TypeScript llega a los mismos números.
 */
import { describe, expect, it } from 'vitest';
import fixtures from './fixtures.json';
import {
  capitalEn as kSolow,
  estadoEstacionario as ssSolow,
  tasaCapital as gSolow,
} from './modelos/solow';
import { capitalEn as kAK, estadoEstacionario as ssAK, tasaProducto } from './modelos/ak';
import { resolver as resolverAKO } from './modelos/akOptimo';
import { capitalEnF, capitalEstacionario, resolverRomer } from './modelos/romer86';
import {
  estadoEstacionario as ssRamsey,
  sendaSilla,
  consumoSilla,
  transicion,
} from './modelos/ramsey';

import { resolver as resolverR90 } from './modelos/romer90';
import { resolver as resolverSch } from './modelos/schumpeter';
import { estadoEstacionario as ssAH, transicion as trAH } from './modelos/aghionHowitt';
import {
  capitalRelativo,
  enEstado as enVen,
  estadoEstacionario as ssVen,
  preciosRelativos,
} from './modelos/ventura';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Caso = { p: any; esperado: any };
const F = fixtures as unknown as Record<string, Caso[]>;

/** Igualdad relativa (con piso absoluto para valores cercanos a cero). */
function cerca(real: number, esperado: number, rel: number, etiqueta: string): void {
  expect(Math.abs(real - esperado), `${etiqueta}: ${real} vs ${esperado}`).toBeLessThanOrEqual(
    rel * Math.max(1, Math.abs(esperado)),
  );
}

describe('fixtures independientes · Solow-Swan', () => {
  for (const [i, { p, esperado: e }] of F['solow'].entries())
    it(`caso ${i}: k*, y*, c*, regla de oro, transición exacta y vida media`, () => {
      const r = ssSolow(p);
      cerca(r.k, e.k, 1e-9, 'k*');
      cerca(r.y, e.y, 1e-9, 'y*');
      cerca(r.c, e.c, 1e-9, 'c*');
      cerca(r.kOro, e.kOro, 1e-6, 'k oro');
      cerca(r.cOro, e.cOro, 1e-9, 'c oro');
      cerca(kSolow(p, e.k0, 10), e.kT10, 1e-8, 'k(10)');
      cerca(kSolow(p, e.k0, 25), e.kT25, 1e-8, 'k(25)');
      cerca(r.vidaMedia, e.vidaMedia, 1e-7, 'vida media');
      cerca(gSolow(p, e.k0), e.gammaK0, 1e-10, 'γₖ(k₀)');
    });
});

describe('fixtures independientes · AK y Sobelow', () => {
  for (const [i, { p, esperado: e }] of F['ak'].entries())
    it(`caso ${i}: k(t) cerrado = integración numérica; k* y γ_y`, () => {
      cerca(kAK(p, p.k0, 10), e.kT10, 1e-8, 'k(10)');
      cerca(kAK(p, p.k0, 40), e.kT40, 1e-8, 'k(40)');
      cerca(tasaProducto(p, kAK(p, p.k0, 10)), e.gy10, 1e-6, 'γ_y(10)');
      const ks = ssAK(p);
      if (e.kss !== undefined) cerca(ks!, e.kss, 1e-9, 'k*');
      else expect(ks).toBeNull();
    });
});

describe('fixtures independientes · AK con hogares que optimizan (disparo)', () => {
  for (const [i, { p, esperado: e }] of F['akOptimo'].entries())
    it(`caso ${i}: Ã, r, γ, c/k y tasa de ahorro`, () => {
      const r = resolverAKO(p);
      cerca(r.At, e.At, 1e-9, 'Ã');
      cerca(r.r, e.r, 1e-9, 'r');
      cerca(r.gamma, e.gamma, 1e-12, 'γ');
      // El disparo de Python localiza c₀ con un horizonte finito: precisión ~1e-4.
      cerca(r.cK, e.cK, 2e-4, 'c/k');
      cerca(r.s, e.s, 2e-3, 's');
      if (e.kShare !== null) cerca(1 / (1 + r.hK!), e.kShare, 1e-6, 'K/(K + H)');
    });
});

describe('fixtures independientes · Frankel y Romer (1986)', () => {
  for (const [i, { p, esperado: e }] of F['frankel'].entries())
    it(`Frankel caso ${i}: K(t) cerrado = integración numérica y K*`, () => {
      cerca(capitalEnF(p, p.K0, 5), e.KT5, 1e-8, 'K(5)');
      cerca(capitalEnF(p, p.K0, 20), e.KT20, 1e-8, 'K(20)');
      if (e.Kss !== undefined) cerca(capitalEstacionario(p)!, e.Kss, 1e-9, 'K*');
    });
  for (const [i, { p, esperado: e }] of F['romer86'].entries())
    it(`Romer caso ${i}: rendimientos privado y social por derivada numérica`, () => {
      const r = resolverRomer(p);
      cerca(r.rMercado, e.rMercado, 1e-7, 'r mercado');
      cerca(r.rPlan, e.rPlan, 1e-7, 'r planificador');
      cerca(r.gMercado, e.gMercado, 1e-7, 'γ mercado');
      cerca(r.gPlan, e.gPlan, 1e-7, 'γ planificador');
    });
});

describe('fixtures independientes · Ramsey (disparo sobre el sistema completo)', () => {
  for (const [i, { p, esperado: e }] of F['ramsey'].entries())
    it(`caso ${i}: k*, c*, s*, r*, regla de oro, raíz estable, salto del consumo y transición`, () => {
      const r = ssRamsey(p);
      cerca(r.k, e.k, 1e-10, 'k*');
      cerca(r.c, e.c, 1e-10, 'c*');
      cerca(r.s, e.s, 1e-10, 's*');
      cerca(r.r, e.r, 1e-10, 'r*');
      cerca(r.kOro, e.kOro, 1e-9, 'k oro');
      cerca(r.lambda, e.lambda, 1e-6, 'λ estable');
      // La senda de silla (integración hacia atrás + interpolación) frente al disparo hacia adelante.
      const senda = sendaSilla(p, e.k0 * 0.5, Math.max(e.k0, r.k) * 1.5);
      cerca(consumoSilla(senda, e.k0)!, e.c0, 2e-5, 'c₀ sobre la silla');
      const tr = transicion(p, e.k0, 25, 101);
      cerca(tr[40].k, e.kT10, 1e-4, 'k(10)');
      cerca(tr[100].k, e.kT25, 1e-4, 'k(25)');
    });
});

describe('fixtures independientes · Romer (1990) y laboratorio (monopolio y planificador numéricos)', () => {
  for (const [i, { p, esperado: e }] of F['romer90'].entries())
    it(`caso ${i} (${p.modelo}, ${p.politica}): g, r, g*, beneficio y cantidades`, () => {
      const r = resolverR90(p);
      cerca(r.g, e.g, 1e-9, 'g');
      cerca(r.r, e.r, 1e-9, 'r');
      cerca(r.gPlan, e.gPlan, 1e-7, 'g*');
      cerca(r.pi, e.pi, 1e-7, 'π');
      cerca(r.x, e.x, 1e-6, 'x');
      if (e.xPlan !== undefined) cerca(r.xPlan, e.xPlan, 1e-6, 'x*');
      if (e.L2 !== undefined) {
        cerca(r.L2, e.L2, 1e-7, 'L₂');
        cerca(r.L2Plan, e.L2Plan, 1e-6, 'L₂*');
      }
    });
});

describe('fixtures independientes · Schumpeter (precio límite y arbitraje numéricos)', () => {
  for (const [i, { p, esperado: e }] of F['schumpeter'].entries())
    it(`caso ${i}: π, n, μ, g y tipo de innovación`, () => {
      const r = resolverSch(p);
      expect(r.drastica).toBe(e.drastica);
      cerca(r.pi, e.pi, 1e-9, 'π');
      cerca(r.n, e.n, 1e-7, 'n');
      cerca(r.mu, e.mu, 1e-8, 'μ');
      cerca(r.g, e.g, 1e-8, 'g');
    });
});

describe('fixtures independientes · Aghion-Howitt 5.4 (beneficio numérico y raíz de KK = RR)', () => {
  for (const [i, { p, esperado: e }] of F['aghionHowitt'].entries())
    it(`caso ${i}: κ*, g* y κ tras 30 períodos`, () => {
      const r = ssAH(p);
      cerca(r.kappa, e.kappa, 1e-8, 'κ*');
      cerca(r.g, e.g, 1e-9, 'g*');
      cerca(trAH(p, p.k0rel * r.kappa, 30)[30].kappa, e.kappa30, 1e-7, 'κ₃₀');
    });
});

describe('fixtures independientes · Acemoglu-Ventura (demandas y balanza comercial numéricas, EDO)', () => {
  for (const [i, { p, esperado: e }] of F['ventura'].entries())
    it(`caso ${i}: términos de intercambio, productividades, k_R* y k_R(40)`, () => {
      const v = enVen(p, p.kR0);
      cerca(preciosRelativos(p.alpha, p.kR0), e.pf0, 1e-7, 'p_f');
      cerca(v.A, e.A0, 1e-6, 'A');
      cerca(v.Af, e.Af0, 1e-6, 'A_f');
      cerca(v.g, e.g0, 1e-6, 'g');
      cerca(v.gf, e.gf0, 1e-6, 'g_f');
      cerca(ssVen(p).kR, e.kRss, 1e-7, 'k_R*');
      cerca(capitalRelativo(p, p.kR0, 40), e.kR40, 1e-8, 'k_R(40)');
    });
});
