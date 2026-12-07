/**
 * Econometría 1 · Pruebas matemáticas de los motores de regresión múltiple, violación de supuestos y
 * variables cualitativas: identidades exactas (Chow = F de las dicótomas, F con q = 1 = t², ridge con
 * k = 0 = MCO, forma cerrada = matrices), propiedades de muestreo por Monte Carlo y condiciones de
 * primer orden de la máxima verosimilitud.
 */
import { describe, expect, it } from 'vitest';
import { ErrorParametro } from '../core/errores';
import {
  disenoSimple,
  eeWhiteSimple,
  mco,
  pruebaF,
  simpleRapida,
  varcovWhite,
} from './modelos/mco';
import * as M from './modelos/multiple';
import * as SP from './modelos/supuestos';
import * as C from './modelos/cualitativas';
import { chi2Cola, fCola, normalCdf, tCola } from './modelos/distribuciones';

const PM: M.PGDMultiple = {
  b0: 5,
  b1: 1,
  b2: 0.8,
  rho: 0.6,
  sigma: 3,
  n: 50,
  s1: 2,
  s2: 2,
  semilla: 1,
};
const PH: SP.PGDHetero = { b0: 5, b1: 2, sigma: 1, h: 2, n: 60, semilla: 1 };
const PA: SP.PGDAR = { b0: 2, b1: 1, sigma: 1, rho: 0.7, n: 50, semilla: 1 };
const PD: C.PGDDummy = { b0: 10, d0: 5, b1: 1.5, d1: 0.5, sigma: 4, n: 60, prop: 0.5, semilla: 1 };
const PB: C.PGDBinaria = { b0: -4, b1: 0.8, n: 200, semilla: 1, enlace: 'logit' };

describe('regresión múltiple', () => {
  it('sesgo por variable omitida: la media de Monte Carlo de β̃₁ es β₁ + β₂δ̂', () => {
    const mc = M.montecarloM(PM, 4000);
    const s = M.resumen(mc.map((r) => r.b1C));
    const { sesgo } = M.sesgoOmitida(PM);
    expect(Math.abs(s.media - (PM.b1 + sesgo))).toBeLessThan((4 * s.de) / Math.sqrt(4000));
    // La regresión larga es insesgada.
    const l = M.resumen(mc.map((r) => r.b1L));
    expect(Math.abs(l.media - PM.b1)).toBeLessThan((4 * l.de) / Math.sqrt(4000));
  });
  it('la varianza de β̂₁ en la regresión larga es la corta por el FIV', () => {
    const v = M.varianzas(PM);
    expect(v.larga).toBeCloseTo(v.corta * v.fiv, 12);
    expect(v.fiv).toBeCloseTo(1 / (1 - v.r12 ** 2), 12);
  });
  it('ridge con k = 0 reproduce las pendientes de MCO y encoge con k > 0', () => {
    const m = M.muestraM(PM);
    const r = M.larga(m);
    const k0 = M.ridge(m, 0);
    expect(k0.b1).toBeCloseTo(r.b[1], 9);
    expect(k0.b2).toBeCloseTo(r.b[2], 9);
    const k1 = M.ridge(m, 0.5);
    expect(Math.hypot(k1.b1, k1.b2)).toBeLessThan(Math.hypot(k0.b1, k0.b2));
  });
  it('F de significancia = [R²/2]/[(1 − R²)/(n − 3)] y coincide con la F del modelo', () => {
    const m = M.muestraM(PM);
    const f = M.pruebaRestriccion(m, 'significancia');
    expect(f.F).toBeCloseTo(f.nr.r2 / 2 / ((1 - f.nr.r2) / f.nr.gl), 9);
    expect(f.F).toBeCloseTo(f.nr.F, 9);
  });
  it('F de β₁ + β₂ = 1 (q = 1) es el cuadrado del t de β̂₁ + β̂₂ − 1', () => {
    const m = M.muestraM({ ...PM, b2: 0.7, b1: 0.3, sigma: 0.5 });
    const f = M.pruebaRestriccion(m, 'suma');
    const V = f.nr.varcov;
    const t = (f.nr.b[1] + f.nr.b[2] - 1) / Math.sqrt(V[1][1] + V[2][2] + 2 * V[1][2]);
    expect(f.F).toBeCloseTo(t * t, 8);
    expect(f.p).toBeCloseTo(2 * tCola(Math.abs(t), f.nr.gl), 8);
  });
  it('el origen queda fuera de la elipse exactamente cuando la F de significancia rechaza', () => {
    for (let semilla = 1; semilla <= 30; semilla++) {
      const m = M.muestraM({ ...PM, b1: 0.15, b2: 0.15, rho: 0.9, semilla });
      const f = M.pruebaRestriccion(m, 'significancia');
      // Con H₀: β₁ = β₂ = 0 la F de Wald usa la misma forma cuadrática que la elipse.
      expect(!M.dentroElipse(f.nr, 0.05, 0, 0), `semilla ${semilla}`).toBe(f.p < 0.05);
    }
  });
});

describe('heterocedasticidad', () => {
  it('la regresión simple en forma cerrada coincide con la de matrices (con y sin pesos)', () => {
    const m = SP.muestraH(PH);
    const r = mco(disenoSimple(m.x), m.y);
    const s = simpleRapida(m.x, m.y);
    expect(s.b1).toBeCloseTo(r.b[1], 10);
    expect(s.ee1).toBeCloseTo(r.ee[1], 10);
    expect(eeWhiteSimple(m.x, s.residuos, s.mx, s.sxx)).toBeCloseTo(
      Math.sqrt(varcovWhite(disenoSimple(m.x), r)[1][1]),
      10,
    );
    const w = m.x.map((v) => 1 / v ** 2);
    const rw = mco(disenoSimple(m.x), m.y, w);
    const sw = simpleRapida(m.x, m.y, w);
    expect(sw.b1).toBeCloseTo(rw.b[1], 10);
    expect(sw.ee1).toBeCloseTo(rw.ee[1], 10);
  });
  it('Goldfeld-Quandt: F = (SCR₂/gl₂)/(SCR₁/gl₁) de los extremos, y su valor p es la cola F', () => {
    const m = SP.muestraH(PH);
    const g = SP.goldfeldQuandt(m);
    const k = Math.floor((m.x.length - g.c) / 2);
    const r1 = mco(disenoSimple(m.x.slice(0, k)), m.y.slice(0, k));
    const r2 = mco(disenoSimple(m.x.slice(-k)), m.y.slice(-k));
    expect(g.F).toBeCloseTo(r2.scr / r2.gl / (r1.scr / r1.gl), 9);
    expect(g.p).toBeCloseTo(fCola(g.F, g.gl2, g.gl1), 12);
  });
  it('White: nR² de e² sobre 1, X, X² con valor p χ²₂', () => {
    const m = SP.muestraH(PH);
    const r = mco(disenoSimple(m.x), m.y);
    const w = SP.white(m, r);
    expect(w.LM).toBeCloseTo(m.x.length * w.aux.r2, 10);
    expect(w.p).toBeCloseTo(chi2Cola(w.LM, 2), 12);
  });
  it('con h = 0 las pruebas rechazan cerca del 5 % y con h = 2 casi siempre (n = 60, 300 muestras)', () => {
    const tasa = (h: number) => {
      let gq = 0;
      let wh = 0;
      for (let r = 0; r < 300; r++) {
        const m = SP.muestraH({ ...PH, h }, r);
        if (SP.goldfeldQuandt(m).p < 0.05) gq++;
        if (SP.white(m, mco(disenoSimple(m.x), m.y)).p < 0.05) wh++;
      }
      return [gq / 300, wh / 300];
    };
    const [g0, w0] = tasa(0);
    expect(g0).toBeGreaterThan(0.01);
    expect(g0).toBeLessThan(0.1);
    expect(w0).toBeLessThan(0.1);
    const [g2, w2] = tasa(2);
    expect(g2).toBeGreaterThan(0.9);
    expect(w2).toBeGreaterThan(0.6);
  });
  it('Monte Carlo: MCO y MCP insesgados, MCP más eficiente y el ee de White sigue a la dispersión real', () => {
    const mc = SP.montecarloH({ ...PH, h: 3 }, 2000);
    const o = M.resumen(mc.map((r) => r.bMCO));
    const g = M.resumen(mc.map((r) => r.bMCP));
    expect(Math.abs(o.media - PH.b1)).toBeLessThan((4 * o.de) / Math.sqrt(2000));
    expect(Math.abs(g.media - PH.b1)).toBeLessThan((4 * g.de) / Math.sqrt(2000));
    expect(g.de).toBeLessThan(0.8 * o.de);
    const eeW = mc.reduce((s, r) => s + r.eeWhite, 0) / mc.length;
    expect(Math.abs(eeW / o.de - 1)).toBeLessThan(0.15);
  });
  it('el Monte Carlo rápido reproduce el estimador de MCP factible de la muestra', () => {
    const m = SP.muestraH(PH, 7);
    const r = mco(disenoSimple(m.x), m.y);
    const g = SP.mcpFactible(m, r);
    const fila = SP.montecarloH(PH, 8)[7];
    expect(fila.bMCP).toBeCloseTo(g.r.b[1], 9);
    expect(fila.eeMCP).toBeCloseTo(g.r.ee[1], 9);
    expect(fila.bMCO).toBeCloseTo(r.b[1], 10);
  });
});

describe('autocorrelación', () => {
  it('DW ≈ 2(1 − ρ̂) y el DW de los errores verdaderos baja con ρ', () => {
    const m = SP.muestraAR(PA);
    const e = mco(disenoSimple(m.x), m.y).residuos;
    const dw = SP.durbinWatson(e);
    // Diferencia exacta: (e₁² + e_T²)/Σe².
    const s = e.reduce((a, v) => a + v * v, 0);
    expect(Math.abs(dw - 2 * (1 - SP.rhoResiduos(e)))).toBeLessThan(
      (e[0] ** 2 + e[e.length - 1] ** 2) / s + 0.1,
    );
    const media = (rho: number) => {
      let t = 0;
      for (let r = 0; r < 200; r++) t += SP.durbinWatson(SP.erroresAR({ ...PA, rho, n: 200 }, r));
      return t / 200;
    };
    expect(media(0)).toBeCloseTo(2, 1);
    expect(media(0.5)).toBeCloseTo(1, 1);
  });
  it('los errores AR(1) son estacionarios: varianza σ²/(1 − ρ²) y autocorrelación ρ', () => {
    let v = 0;
    let c = 0;
    let k = 0;
    for (let r = 0; r < 400; r++) {
      const u = SP.erroresAR({ ...PA, n: 100 }, r);
      for (let t = 1; t < u.length; t++) {
        v += u[t] * u[t];
        c += u[t] * u[t - 1];
        k++;
      }
    }
    expect(v / k).toBeCloseTo(1 / (1 - 0.49), 1);
    expect(c / v).toBeCloseTo(0.7, 1);
  });
  it('la distribución nula del DW está ordenada, centrada cerca de 2, y su 5 % rechaza con ρ = 0.7', () => {
    const m = SP.muestraAR(PA);
    const nula = SP.dwNula(m.x, PA.semilla);
    expect(nula.every((v, i) => i === 0 || v >= nula[i - 1])).toBe(true);
    expect(SP.cuantil(nula, 0.5)).toBeGreaterThan(1.8);
    expect(SP.cuantil(nula, 0.5)).toBeLessThan(2.2);
    expect(SP.durbinWatson(mco(disenoSimple(m.x), m.y).residuos)).toBeLessThan(
      SP.cuantil(nula, 0.05),
    );
  });
  it('Breusch-Godfrey: nR² de la regresión auxiliar con valor p χ²₁', () => {
    const m = SP.muestraAR(PA);
    const e = mco(disenoSimple(m.x), m.y).residuos;
    const bg = SP.breuschGodfrey(m.x, e);
    const aux = mco(
      m.x.map((v, t) => [1, v, t === 0 ? 0 : e[t - 1]]),
      e,
    );
    expect(bg.LM).toBeCloseTo(m.x.length * aux.r2, 10);
    expect(bg.p).toBeCloseTo(chi2Cola(bg.LM, 1), 12);
  });
  it('Cochrane-Orcutt: punto fijo (ρ̂ de sus residuos = su ρ), forma rápida = forma con matrices', () => {
    const m = SP.muestraAR(PA);
    const co = SP.cochraneOrcutt(m.x, m.y);
    const e = m.y.map((v, t) => v - co.b[0] - co.b[1] * m.x[t]);
    expect(SP.rhoResiduos(e)).toBeCloseTo(co.rho, 7);
    const rapido = SP.cochraneOrcutt(m.x, m.y, 50, false);
    expect(rapido.b[0]).toBeCloseTo(co.b[0], 6);
    expect(rapido.b[1]).toBeCloseTo(co.b[1], 6);
    expect(rapido.ee[1]).toBeCloseTo(co.ee[1], 6);
  });
  it('Cochrane-Orcutt: el intercepto de la regresión transformada es β₀(1 − ρ), en las dos formas', () => {
    const m = SP.muestraAR(PA);
    for (const pruebas of [true, false]) {
      const co = SP.cochraneOrcutt(m.x, m.y, 50, pruebas);
      const ys = m.y.slice(1).map((v, t) => v - co.rho * m.y[t]);
      const xs = m.x.slice(1).map((v, t) => v - co.rho * m.x[t]);
      const tr = mco(disenoSimple(xs), ys);
      expect(co.b[0] * (1 - co.rho)).toBeCloseTo(tr.b[0], 5);
      expect(co.b[1]).toBeCloseTo(tr.b[1], 5);
    }
  });
  it('Monte Carlo con ρ = 0.7: el ee de MCO subestima la dispersión y Cochrane-Orcutt es más eficiente', () => {
    const mc = SP.montecarloAR({ ...PA, n: 60 }, 1500);
    const o = M.resumen(mc.map((r) => r.bMCO));
    const c = M.resumen(mc.map((r) => r.bCO));
    const eeO = mc.reduce((s, r) => s + r.eeMCO, 0) / mc.length;
    expect(Math.abs(o.media - PA.b1)).toBeLessThan((4 * o.de) / Math.sqrt(1500));
    expect(eeO).toBeLessThan(o.de);
    expect(c.de).toBeLessThan(o.de);
  });
  it('|ρ| ≥ 1 es un aviso claro', () => {
    expect(() => SP.muestraAR({ ...PA, rho: 1 })).toThrow(ErrorParametro);
  });
});

describe('variables dicótomas', () => {
  it('el modelo con D y D·X da las mismas rectas que dos regresiones separadas', () => {
    const m = C.muestraD(PD);
    const r = C.ajustesD(m).completo;
    for (const g of [0, 1]) {
      const idx = m.d.map((d, i) => (d === g ? i : -1)).filter((i) => i >= 0);
      const s = simpleRapida(
        idx.map((i) => m.x[i]),
        idx.map((i) => m.y[i]),
      );
      expect(r.b[0] + g * r.b[1]).toBeCloseTo(s.b0, 9);
      expect(r.b[2] + g * r.b[3]).toBeCloseTo(s.b1, 9);
    }
  });
  it('la prueba de Chow es la F de H₀: δ₀ = δ₁ = 0 en el modelo con dicótomas', () => {
    const m = C.muestraD(PD);
    const a = C.ajustesD(m);
    const ch = C.chow(m);
    const f = pruebaF(a.agrupado.scr, a.completo.scr, 2, a.completo.gl);
    expect(ch.F).toBeCloseTo(f.F, 9);
    expect(ch.p).toBeCloseTo(f.p, 12);
    expect(ch.scrA + ch.scrB).toBeCloseTo(a.completo.scr, 8);
  });
  it('sin diferencias entre grupos Chow rechaza cerca del 5 % (400 muestras)', () => {
    let rech = 0;
    for (let r = 0; r < 400; r++)
      if (C.chow(C.muestraD({ ...PD, d0: 0, d1: 0 }, r)).p < 0.05) rech++;
    expect(rech / 400).toBeGreaterThan(0.02);
    expect(rech / 400).toBeLessThan(0.09);
  });
  it('trampa de las dicótomas: una dicótoma por grupo más el intercepto es multicolinealidad perfecta', () => {
    const m = C.muestraD(PD);
    expect(() =>
      mco(
        m.x.map((v, i) => [1, m.d[i], 1 - m.d[i], v]),
        m.y,
      ),
    ).toThrow(ErrorParametro);
  });
});

describe('variable dependiente binaria', () => {
  it('logit y probit: el gradiente de ln L se anula en el estimador y ln L ≥ ln L₀', () => {
    const m = C.muestraB(PB);
    for (const e of ['logit', 'probit'] as const) {
      const r = C.maximaVerosimilitud(e, m);
      const h = 1e-6;
      for (const j of [0, 1]) {
        const mas = [...r.b];
        const menos = [...r.b];
        mas[j] += h;
        menos[j] -= h;
        const g = (C.logVerosimilitud(e, m, mas) - C.logVerosimilitud(e, m, menos)) / (2 * h);
        expect(Math.abs(g), `${e} β${j}`).toBeLessThan(1e-4);
      }
      expect(r.logL).toBeGreaterThanOrEqual(r.logL0);
      expect(r.pLR).toBeCloseTo(chi2Cola(r.LR, 1), 12);
      expect(r.p[1]).toBeCloseTo(2 * (1 - normalCdf(Math.abs(r.z[1]))), 12);
    }
  });
  it('en el logit, Σ(yᵢ − F̂ᵢ) = 0: la probabilidad media predicha es la proporción de unos', () => {
    const m = C.muestraB(PB);
    const r = C.maximaVerosimilitud('logit', m);
    const pm = m.x.reduce((s, x) => s + C.cdfEnlace('logit', r.b[0] + r.b[1] * x), 0) / m.x.length;
    expect(pm).toBeCloseTo(m.y.reduce((s, v) => s + v, 0) / m.y.length, 8);
  });
  it('con n grande la MV recupera β y la regla de Amemiya: logit ≈ 1.6·probit', () => {
    const m = C.muestraB({ ...PB, n: 5000, semilla: 3 });
    const lo = C.maximaVerosimilitud('logit', m);
    const pr = C.maximaVerosimilitud('probit', m);
    expect(Math.abs(lo.b[1] - PB.b1)).toBeLessThan(4 * lo.ee[1]);
    expect(Math.abs(lo.b[0] - PB.b0)).toBeLessThan(4 * lo.ee[0]);
    expect(lo.b[1] / pr.b[1]).toBeGreaterThan(1.5);
    expect(lo.b[1] / pr.b[1]).toBeLessThan(1.9);
  });
  it('MPL = MCO de Y sobre X y el efecto marginal logit es F(1 − F)β₁', () => {
    const m = C.muestraB(PB);
    const l = C.mpl(m);
    expect(l.r.b[1]).toBeCloseTo(mco(disenoSimple(m.x), m.y).b[1], 12);
    expect(l.fuera).toBe(l.r.ajustados.filter((v) => v < 0 || v > 1).length);
    const b = [-4, 0.8];
    const F = C.cdfEnlace('logit', b[0] + b[1] * 3);
    expect(C.efectoMarginal('logit', b, 3)).toBeCloseTo(F * (1 - F) * 0.8, 12);
    const h = 1e-6;
    expect(C.efectoMarginal('probit', b, 3)).toBeCloseTo(
      (C.cdfEnlace('probit', b[0] + b[1] * (3 + h)) -
        C.cdfEnlace('probit', b[0] + b[1] * (3 - h))) /
        (2 * h),
      6,
    );
  });
  it('el perfil de ln L alcanza su máximo en el estimador', () => {
    const m = C.muestraB(PB);
    const r = C.maximaVerosimilitud('logit', m);
    const b1s = [r.b[1] - 0.2, r.b[1] - 0.05, r.b[1], r.b[1] + 0.05, r.b[1] + 0.2];
    const pf = C.perfilVerosimilitud('logit', m, b1s, r.b[0]);
    expect(pf[2]).toBeCloseTo(r.logL, 6);
    expect(Math.max(...pf)).toBeCloseTo(pf[2], 9);
  });
  it('separación perfecta o sin variación en Y: aviso claro', () => {
    expect(() => C.maximaVerosimilitud('logit', { x: [1, 2, 3, 4], y: [0, 0, 1, 1] })).toThrow(
      ErrorParametro,
    );
    expect(() => C.maximaVerosimilitud('logit', { x: [1, 2, 3, 4], y: [1, 1, 1, 1] })).toThrow(
      ErrorParametro,
    );
  });
});
