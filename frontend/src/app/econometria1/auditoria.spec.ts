/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Econometría 1 · Auditoría de las gráficas: ejes con título y rango, y que lo dibujado coincide con
 * lo que calculan los motores (rectas estimadas, estadísticos marcados, intervalos y curvas), en cada
 * planteamiento y en varias muestras.
 */
import { describe, expect, it } from 'vitest';
import { CARGADORES } from '../core/registro';
import { Params, Simulacion } from '../core/tipos';
import { tInv } from './modelos/distribuciones';
import { elasticidad, nivel } from './modelos/formas';
import { cdfEnlace, efectoMarginal, efectoMarginalPromedio } from './modelos/cualitativas';
import { media } from './modelos/algebra';
import { fmt } from '../core/formato';
import * as MCO from './simuladores/mco-simple';
import * as INF from './simuladores/inferencia';
import * as FOR from './simuladores/formas-funcionales';
import * as OMI from './simuladores/omitida';
import * as PF from './simuladores/prueba-f';
import * as HET from './simuladores/heterocedasticidad';
import * as AR from './simuladores/autocorrelacion';
import * as DUM from './simuladores/dummies';
import * as PROB from './simuladores/probabilidad';

const E1 = () => CARGADORES['econometria1'];
const traza = (r: Simulacion, nombre: string) => {
  const t = r.fig.data.find((d: any) => d.name === nombre);
  expect(t, `falta la traza «${nombre}»`).toBeDefined();
  return t as any;
};
const marcador = (r: Simulacion, nombre: string) => {
  const t = r.fig.data.find((d: any) => d.name === nombre && d.mode?.includes('markers'));
  expect(t, `falta el marcador «${nombre}»`).toBeDefined();
  return t as any;
};
/** Cada punto (x, y) de la traza cumple y = f(x). */
function sigue(t: any, f: (x: number) => number, dec = 8): void {
  t.x.forEach((x: number | null, i: number) => {
    if (x === null || t.y[i] === null) return;
    expect(t.y[i], `${t.name} en x = ${x}`).toBeCloseTo(f(x), dec);
  });
}
const SEMILLAS = [1, 7, 42];

describe('Pasada 1 · ejes', () => {
  it('cada planteamiento de cada simulador tiene ejes con título y rango finito', async () => {
    for (const sim of Object.keys(E1())) {
      const d = await E1()[sim]();
      for (const o of d.planteamientos!.opciones) {
        const l = d.calcular({ ...d.defecto, [d.planteamientos!.param]: o.valor }).fig.layout;
        for (const k of Object.keys(l).filter((x) => /^[xy]axis\d*$/.test(x))) {
          expect(l[k].range, `${sim}/${o.valor} ${k}`).toHaveLength(2);
          expect(l[k].range.every(Number.isFinite), `${sim}/${o.valor} ${k}`).toBe(true);
          if (k.startsWith('y'))
            expect(
              String(l[k].title?.text ?? '').length,
              `${sim}/${o.valor} ${k} sin título`,
            ).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('Pasada 2 · lo dibujado es el modelo', () => {
  it('MCO simple: la recta dibujada es la de MCO y el mínimo de SCR(b) está en β̂₁', () => {
    for (const semilla of SEMILLAS) {
      const p = { ...MCO.SIM.defecto, semilla } as any;
      const { r } = MCO.resolver(p);
      const s = MCO.calcular(p);
      sigue(traza(s, 'Recta de MCO Ŷ = β̂₀ + β̂₁X'), (x) => r.b[0] + r.b[1] * x);
      expect(marcador(s, 'Mínimo: β̂₁ de MCO').x[0]).toBeCloseTo(r.b[1], 10);
    }
  });
  it('inferencia: el promedio marcado es la media de Monte Carlo de β̂₁', () => {
    const p = { ...INF.SIM.defecto } as any;
    expect(marcador(INF.calcular(p), 'Promedio de β̂₁').x[0]).toBeCloseTo(
      INF.resumenMC(p).media,
      10,
    );
  });
  it('formas funcionales: curva estimada y elasticidad son las de los coeficientes de MCO, en las 4 formas', () => {
    for (const forma of ['loglog', 'loglin', 'linlog', 'reciproca']) {
      const p = {
        ...FOR.SIM.defecto,
        forma,
        ...FOR.PRESETS[forma as keyof typeof FOR.PRESETS],
      } as any;
      const { aj } = FOR.resolver(p);
      const [a, b] = aj.r.b;
      const s = FOR.calcular(p);
      sigue(traza(s, `Curva estimada (${forma})`), (x) => nivel(forma as any, a, b, x), 6);
      sigue(
        traza(s, 'Elasticidad de la forma estimada'),
        (x) => elasticidad(forma as any, a, b, x),
        6,
      );
    }
  });
  it('variable omitida: el promedio marcado de β̃₁ es el del Monte Carlo', () => {
    const p = { ...OMI.SIM.defecto } as any;
    expect(marcador(OMI.calcular(p), 'Promedio de β̃₁ (corta)').x[0]).toBeCloseTo(
      OMI.resolver(p).corto.media,
      10,
    );
  });
  it('prueba F: el F marcado es el de la prueba en los dos planteamientos', () => {
    for (const restriccion of ['significancia', 'suma']) {
      const p = {
        ...PF.SIM.defecto,
        restriccion,
        ...PF.PRESETS[restriccion as keyof typeof PF.PRESETS],
      } as any;
      const { f } = PF.resolver(p);
      expect(marcador(PF.calcular(p), 'F observado').x[0]).toBeCloseTo(f.F, 8);
    }
  });
  it('heterocedasticidad: recta de MCO, auxiliar de White, F de Goldfeld-Quandt y recta de MCP factible', () => {
    for (const semilla of SEMILLAS) {
      const p = { ...HET.SIM.defecto, semilla } as any;
      const { r, gq, wh, mcp } = HET.resolver(p);
      const s = HET.calcular(p);
      sigue(traza(s, 'Recta de MCO'), (x) => r.b[0] + r.b[1] * x);
      sigue(
        traza(s, 'Auxiliar de White: e² = a + bX + cX²'),
        (x) => wh.aux.b[0] + wh.aux.b[1] * x + wh.aux.b[2] * x * x,
        6,
      );
      expect(marcador(s, 'F observado de Goldfeld-Quandt').x[0]).toBeCloseTo(
        Math.min(gq.F, Math.max(4, Math.min(gq.F * 1.2, 30))),
        8,
      );
      const c = HET.calcular({ ...p, enfoque: 'correccion', R: 100 });
      sigue(traza(c, 'Recta de MCP factible'), (x) => mcp.r.b[0] + mcp.r.b[1] * x);
    }
  });
  it('autocorrelación: residuos, pendiente ρ̂, DW observado y crítico, y recta de Cochrane-Orcutt', () => {
    for (const semilla of SEMILLAS) {
      const p = { ...AR.SIM.defecto, semilla } as any;
      const { r, dw, rho, dwCrit, co } = AR.resolver(p);
      const s = AR.calcular(p);
      expect(traza(s, 'Residuo eₜ').y).toEqual(r.residuos);
      sigue(traza(s, `Pendiente ρ̂ = ${fmt(rho, 3)}`), (x) => rho * x);
      expect(marcador(s, 'DW observado').x[0]).toBeCloseTo(dw, 10);
      expect(traza(s, 'DW crítico al 5 %').x[0]).toBeCloseTo(dwCrit, 10);
      const c = AR.calcular({ ...p, enfoque: 'correccion', R: 100 });
      sigue(traza(c, 'Recta de Cochrane-Orcutt'), (x) => co.b[0] + co.b[1] * x);
    }
  });
  it('dicótomas: rectas de cada grupo, intervalos de los coeficientes y F de Chow', () => {
    for (const semilla of SEMILLAS) {
      const p = { ...DUM.SIM.defecto, semilla } as any;
      const { intercepto: ri } = DUM.resolver(p);
      const s = DUM.calcular(p);
      sigue(traza(s, 'Recta del grupo A: β̂₀ + β̂₁X'), (x) => ri.b[0] + ri.b[2] * x);
      sigue(traza(s, 'Recta del grupo B: (β̂₀ + δ̂₀) + β̂₁X'), (x) => ri.b[0] + ri.b[1] + ri.b[2] * x);
      const ic = traza(s, `Estimación con IC al 95 %`);
      expect(ic.y).toEqual(ri.b);
      const t = tInv(0.975, ri.gl);
      ic.error_y.array.forEach((v: number, j: number) => expect(v).toBeCloseTo(t * ri.ee[j], 10));

      const pp: Params = { ...p, enfoque: 'pendiente' };
      const { completo: rc, ch } = DUM.resolver(pp as any);
      const sp = DUM.calcular(pp as any);
      sigue(
        traza(sp, 'Recta del grupo B: (β̂₀ + δ̂₀) + (β̂₁ + δ̂₁)X'),
        (x) => rc.b[0] + rc.b[1] + (rc.b[2] + rc.b[3]) * x,
      );
      expect(marcador(sp, 'F de Chow observado').x[0]).toBeCloseTo(
        Math.min(ch.F, Math.max(6, Math.min(ch.F * 1.2, 60))),
        8,
      );
    }
  });
  it('probabilidad: curvas logit y probit, MPL, máximo del perfil y efectos marginales', () => {
    for (const semilla of SEMILLAS) {
      const p = { ...PROB.SIM.defecto, semilla } as any;
      const { lin, lo, pr, m } = PROB.resolver(p);
      const s = PROB.calcular(p);
      sigue(traza(s, 'Logit (MV)'), (x) => cdfEnlace('logit', lo.b[0] + lo.b[1] * x));
      sigue(traza(s, 'Probit (MV)'), (x) => cdfEnlace('probit', pr.b[0] + pr.b[1] * x));
      sigue(traza(s, 'MPL (MCO)'), (x) => lin.r.b[0] + lin.r.b[1] * x);
      const mv = marcador(s, 'Estimador de MV');
      expect(mv.x[0]).toBeCloseTo(lo.b[1], 10);
      expect(mv.y[0]).toBeCloseTo(lo.logL, 8);
      const perfil = traza(s, 'ln L concentrada en β₁');
      expect(Math.max(...perfil.y)).toBeLessThanOrEqual(lo.logL + 1e-8);

      const mg = PROB.calcular({ ...p, enfoque: 'marginal' });
      sigue(traza(mg, 'Logit: f(β̂₀ + β̂₁X)·β̂₁'), (x) => efectoMarginal('logit', lo.b, x));
      const tan = mg.fig.data.find((d: any) => String(d.name).startsWith('Tangente')) as any;
      expect((tan.y[1] - tan.y[0]) / (tan.x[1] - tan.x[0])).toBeCloseTo(
        efectoMarginal('logit', lo.b, p.x0),
        8,
      );
      const barras = traza(mg, 'Logit');
      expect(barras.y[0]).toBeCloseTo(efectoMarginal('logit', lo.b, p.x0), 12);
      expect(barras.y[1]).toBeCloseTo(efectoMarginal('logit', lo.b, media(m.x)), 12);
      expect(barras.y[2]).toBeCloseTo(efectoMarginalPromedio('logit', lo.b, m.x), 12);
    }
  });
});
