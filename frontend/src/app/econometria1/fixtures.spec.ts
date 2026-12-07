/**
 * Econometría 1 · Paridad con fixtures numéricos independientes (tools/fixtures_econometria1.py).
 *
 * El script de Python reproduce los datos simulados (mismo generador y mismas semillas) y los estima con
 * statsmodels y SciPy: MCO y sus pruebas, errores de White, MCP, Durbin-Watson, prueba de White, logit,
 * probit y sus efectos marginales, potencia con la t no central. Aquí se comprueba que el motor
 * TypeScript llega a los mismos números.
 */
import { describe, expect, it } from 'vitest';
import fixtures from './fixtures.json';
import { disenoSimple, mco, varcovWhite } from './modelos/mco';
import * as S from './modelos/simple';
import * as FF from './modelos/formas';
import * as M from './modelos/multiple';
import * as SP from './modelos/supuestos';
import * as C from './modelos/cualitativas';
import { Perturbacion } from './modelos/azar';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Caso = { p: any; esperado: any };
const F = fixtures as unknown as Record<string, Caso[]>;

/** Igualdad relativa (con piso absoluto para valores cercanos a cero). */
function cerca(real: number, esperado: number, rel: number, etiqueta: string): void {
  const tol = rel * Math.max(1, Math.abs(esperado));
  expect(Math.abs(real - esperado), `${etiqueta}: ${real} vs ${esperado}`).toBeLessThanOrEqual(tol);
}
const vector = (real: number[], esperado: number[], rel: number, etiqueta: string) => {
  expect(real.length, etiqueta).toBe(esperado.length);
  real.forEach((v, i) => cerca(v, esperado[i], rel, `${etiqueta}[${i}]`));
};
const R = 1e-9;

describe('fixtures independientes (statsmodels / SciPy)', () => {
  it('hay casos de los siete motores', () => {
    expect(Object.keys(F).sort()).toEqual([
      'autocorrelacion',
      'binaria',
      'dummies',
      'formas',
      'hetero',
      'multiple',
      'simple',
    ]);
    for (const k of Object.keys(F)) expect(F[k].length, k).toBeGreaterThanOrEqual(3);
  });

  it.each(F['simple'].map((c, i) => [i, c] as const))(
    'regresión simple, caso %i: datos, MCO, intervalos y potencia',
    (_i, { p, esperado: e }) => {
      const q: S.PGDSimple = {
        b0: p.b0,
        b1: p.b1,
        sigma: p.sigma,
        n: p.n,
        mx: p.mx,
        sx: p.sx,
        semilla: p.semilla,
        errores: (p.errores ?? 'normal') as Perturbacion,
      };
      const m = S.muestra(q);
      vector(m.x.slice(0, 3), e.x3, 1e-12, 'x');
      vector(m.y.slice(0, 3), e.y3, 1e-12, 'y');
      const r = S.estimar(m);
      vector(r.b, e.b, R, 'β̂');
      vector(r.ee, e.ee, R, 'ee');
      vector(r.t, e.t, R, 't');
      vector(r.p, e.p, 1e-8, 'valor p');
      cerca(r.r2, e.r2, R, 'R²');
      cerca(r.r2aj, e.r2aj, R, 'R² ajustado');
      cerca(r.F, e.F, R, 'F');
      cerca(r.pF, e.pF, 1e-8, 'valor p de F');
      cerca(r.scr, e.scr, R, 'SCR');
      const pr = S.prediccion(m, r, p.x0, p.nivel);
      cerca(pr.y0, e.y0, R, 'ŷ₀');
      vector(pr.media, e.media, 1e-8, 'IC de E[Y|x₀]');
      vector(pr.pred, e.pred, 1e-8, 'IC de predicción');
      cerca(S.eeVerdadero(q), e.eeVerdadero, R, 'ee verdadero');
      cerca(S.potencia(q, p.b1, p.b10, p.alfa, 'dos'), e.potencia, 2e-4, 'potencia (t no central)');
    },
  );

  it.each(F['formas'].map((c, i) => [c.p.forma + ' ' + i, c] as const))(
    'forma funcional %s: MCO en la escala transformada',
    (_i, { p, esperado: e }) => {
      const m = FF.muestraForma(p);
      vector(m.y.slice(0, 3), e.y3, 1e-12, 'y');
      const aj = FF.ajustar(p.forma, m);
      vector(aj.r.b, e.b, R, 'β̂');
      vector(aj.r.ee, e.ee, R, 'ee');
      cerca(aj.r.r2, e.r2, R, 'R²');
    },
  );

  it.each(F['multiple'].map((c, i) => [i, c] as const))(
    'regresión múltiple, caso %i: larga, corta, pruebas F, FIV y ridge',
    (_i, { p, esperado: e }) => {
      const m = M.muestraM(p);
      vector(m.y.slice(0, 3), e.y3, 1e-12, 'y');
      const larga = M.larga(m);
      vector(larga.b, e.b, R, 'β̂ larga');
      vector(larga.ee, e.ee, R, 'ee larga');
      vector(M.corta(m).b, e.bCorta, R, 'β̃ corta');
      const sig = M.pruebaRestriccion(m, 'significancia');
      cerca(sig.F, e.F, R, 'F de significancia');
      cerca(sig.p, e.pF, 1e-8, 'valor p de significancia');
      const suma = M.pruebaRestriccion(m, 'suma');
      cerca(suma.F, e.Fsuma, 1e-8, 'F de β₁ + β₂ = 1');
      cerca(suma.p, e.pSuma, 1e-8, 'valor p de β₁ + β₂ = 1');
      cerca(M.varianzas(p).fiv, e.fiv, R, 'FIV');
      const rd = M.ridge(m, p.k);
      vector([rd.b1, rd.b2], e.ridge, R, 'ridge');
    },
  );

  it.each(F['hetero'].map((c, i) => [i, c] as const))(
    'heterocedasticidad, caso %i: White HC0, Goldfeld-Quandt, prueba de White y MCP factible',
    (_i, { p, esperado: e }) => {
      const m = SP.muestraH(p);
      vector(m.y.slice(0, 3), e.y3, 1e-12, 'y');
      const X = disenoSimple(m.x);
      const r = mco(X, m.y);
      vector(r.b, e.b, R, 'β̂');
      vector(r.ee, e.ee, R, 'ee clásico');
      const w = varcovWhite(X, r);
      vector([Math.sqrt(w[0][0]), Math.sqrt(w[1][1])], e.eeWhite, R, 'ee de White');
      const gq = SP.goldfeldQuandt(m);
      cerca(gq.F, e.gq.F, R, 'F de Goldfeld-Quandt');
      cerca(gq.p, e.gq.p, 1e-8, 'valor p de Goldfeld-Quandt');
      expect([gq.gl1, gq.gl2]).toEqual([e.gq.gl1, e.gq.gl2]);
      const wh = SP.white(m, r);
      cerca(wh.LM, e.white.LM, R, 'nR² de White');
      cerca(wh.p, e.white.p, 1e-8, 'valor p de White');
      const g = SP.mcpFactible(m, r);
      cerca(g.h, e.mcp.h, R, 'ĥ');
      vector(g.r.b, e.mcp.b, R, 'β̂ MCP');
      vector(g.r.ee, e.mcp.ee, R, 'ee MCP');
    },
  );

  it.each(F['autocorrelacion'].map((c, i) => [i, c] as const))(
    'autocorrelación, caso %i: Durbin-Watson, Breusch-Godfrey y Cochrane-Orcutt',
    (_i, { p, esperado: e }) => {
      const m = SP.muestraAR(p);
      vector(m.y.slice(0, 3), e.y3, 1e-12, 'y');
      const r = mco(disenoSimple(m.x), m.y);
      vector(r.b, e.b, R, 'β̂');
      cerca(SP.durbinWatson(r.residuos), e.dw, R, 'DW');
      cerca(SP.rhoResiduos(r.residuos), e.rho, R, 'ρ̂');
      const bg = SP.breuschGodfrey(m.x, r.residuos);
      cerca(bg.LM, e.bg.LM, 1e-8, 'LM de Breusch-Godfrey');
      cerca(bg.p, e.bg.p, 1e-8, 'valor p de Breusch-Godfrey');
      const co = SP.cochraneOrcutt(m.x, m.y);
      cerca(co.rho, e.co.rho, 1e-7, 'ρ de Cochrane-Orcutt');
      vector(co.b, e.co.b, 1e-7, 'β̂ de Cochrane-Orcutt');
      vector(co.ee, e.co.ee, 1e-7, 'ee de Cochrane-Orcutt');
    },
  );

  it.each(F['dummies'].map((c, i) => [i, c] as const))(
    'dicótomas, caso %i: modelos con D y D·X y prueba de Chow',
    (_i, { p, esperado: e }) => {
      const m = C.muestraD(p);
      vector(m.y.slice(0, 3), e.y3, 1e-12, 'y');
      const a = C.ajustesD(m);
      vector(a.completo.b, e.completo.b, R, 'β̂ completo');
      vector(a.completo.ee, e.completo.ee, R, 'ee completo');
      vector(a.intercepto.b, e.intercepto.b, R, 'β̂ intercepto');
      vector(a.intercepto.ee, e.intercepto.ee, R, 'ee intercepto');
      const ch = C.chow(m);
      cerca(ch.F, e.chow.F, 1e-8, 'F de Chow (f_test)');
      cerca(ch.F, e.chow.Fseparadas, 1e-8, 'F de Chow (regresiones separadas)');
      cerca(ch.p, e.chow.p, 1e-8, 'valor p de Chow');
    },
  );

  it.each(F['binaria'].map((c, i) => [`${i} (${c.p.enlace})`, c] as const))(
    'variable binaria, caso %s: logit, probit, MPL y efectos marginales',
    (_i, { p, esperado: e }) => {
      const m = C.muestraB(p);
      expect(m.y.reduce((s, v) => s + v, 0)).toBe(e.unos);
      for (const enlace of ['logit', 'probit'] as const) {
        const r = C.maximaVerosimilitud(enlace, m);
        const x = e[enlace];
        vector(r.b, x.b, 1e-6, `β̂ ${enlace}`);
        cerca(r.logL, x.logL, 1e-9, `ln L ${enlace}`);
        cerca(r.logL0, x.logL0, 1e-9, `ln L₀ ${enlace}`);
        cerca(r.r2McFadden, x.r2, 1e-8, `pseudo R² ${enlace}`);
        cerca(r.LR, x.LR, 1e-7, `LR ${enlace}`);
        cerca(r.pLR, x.pLR, 1e-7, `valor p de LR ${enlace}`);
        const xbar = m.x.reduce((s, v) => s + v, 0) / m.x.length;
        cerca(C.efectoMarginal(enlace, r.b, xbar), x.emMedia, 1e-6, `efecto en la media ${enlace}`);
        cerca(
          C.efectoMarginalPromedio(enlace, r.b, m.x),
          x.emp,
          1e-6,
          `efecto marginal promedio ${enlace}`,
        );
        if (enlace === 'logit') vector(r.ee, x.ee, 1e-6, 'ee logit');
        else {
          // El motor usa la información esperada; statsmodels, la observada: coinciden en la exacta y se parecen a la otra.
          vector(r.ee, x.eeEsperada, 1e-6, 'ee probit (información esperada)');
          vector(r.ee, x.ee, 0.05, 'ee probit (información observada, statsmodels)');
        }
      }
      const l = C.mpl(m);
      vector(l.r.b, e.mpl, R, 'MPL');
      expect(l.fuera).toBe(e.fueraMPL);
    },
  );
});
