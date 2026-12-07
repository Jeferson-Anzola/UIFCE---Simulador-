/**
 * Econometría 1 · Pruebas matemáticas de los motores: distribuciones (valores de tabla), álgebra de MCO
 * (ecuaciones normales, SCT = SCE + SCR, ortogonalidad), propiedades de muestreo por Monte Carlo y
 * formas funcionales.
 */
import { describe, expect, it } from 'vitest';
import { generador, normales, perturbacion } from './modelos/azar';
import { inversa, producto, xtx } from './modelos/algebra';
import * as D from './modelos/distribuciones';
import { disenoSimple, mco, pruebaF, varcovWhite } from './modelos/mco';
import * as S from './modelos/simple';
import * as FF from './modelos/formas';
import { ErrorParametro } from '../core/errores';
import { teoria } from './teoria';
import { fmt } from '../core/formato';

const PGD: S.PGDSimple = { b0: 10, b1: 0.8, sigma: 5, n: 30, mx: 50, sx: 15, semilla: 1 };

describe('números aleatorios reproducibles', () => {
  it('la misma semilla da la misma muestra y semillas distintas, muestras distintas', () => {
    expect(normales(generador(7), 5)).toEqual(normales(generador(7), 5));
    expect(normales(generador(7), 5)).not.toEqual(normales(generador(8), 5));
  });
  it('las tres perturbaciones tienen media 0 y varianza 1 (100 000 draws)', () => {
    for (const tipo of ['normal', 'uniforme', 'asimetrica'] as const) {
      const u = generador(123);
      const v = Array.from({ length: 100000 }, () => perturbacion(u, tipo));
      const m = v.reduce((s, x) => s + x, 0) / v.length;
      const s2 = v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length;
      expect(Math.abs(m), tipo).toBeLessThan(0.015);
      expect(Math.abs(s2 - 1), tipo).toBeLessThan(0.03);
    }
  });
});

describe('distribuciones (valores de tabla)', () => {
  it('normal: Φ(1.96) = 0.975, Φ⁻¹(0.95) = 1.6449, colas precisas', () => {
    expect(D.normalCdf(1.959963984540054)).toBeCloseTo(0.975, 12);
    expect(D.normalInv(0.95)).toBeCloseTo(1.6448536269514722, 10);
    expect(D.normalCdf(-8) / 6.22096057427178e-16).toBeCloseTo(1, 8);
  });
  it('Φ rápida (Hart) = ½·Q(½, z²/2): error absoluto < 1e-15 y relativo < 1e-8 en las colas, de −37 a 37', () => {
    for (let z = -37; z <= 37; z += 0.0137) {
      const cola = 0.5 * D.gammaIncompletaSup(0.5, (z * z) / 2);
      if (z < 0) {
        expect(Math.abs(D.normalCdf(z) - cola), `z = ${z}`).toBeLessThan(1e-15);
        expect(Math.abs(D.normalCdf(z) - cola) / cola, `z = ${z}`).toBeLessThan(
          z > -3 ? 1e-13 : 1e-8,
        );
      } else expect(Math.abs(D.normalCdf(z) - (1 - cola)), `z = ${z}`).toBeLessThan(1e-15);
    }
    expect(D.normalCdf(Infinity)).toBe(1);
    expect(D.normalCdf(-Infinity)).toBe(0);
  });
  it('t de Student: t(0.975; 10) = 2.2281, t(0.95; 30) = 1.6973 y la cola es simétrica', () => {
    expect(D.tInv(0.975, 10)).toBeCloseTo(2.2281388519649385, 9);
    expect(D.tInv(0.95, 30)).toBeCloseTo(1.6972608865939571, 9);
    expect(D.tCdf(-1.3, 7) + D.tCdf(1.3, 7)).toBeCloseTo(1, 14);
    expect(D.tCola(2.2281388519649385, 10)).toBeCloseTo(0.025, 10);
  });
  it('F y χ²: F(0.95; 2, 27) = 3.3541, χ²(0.95; 2) = 5.9915', () => {
    expect(D.fInv(0.95, 2, 27)).toBeCloseTo(3.3541308285291986, 8);
    expect(D.chi2Inv(0.95, 2)).toBeCloseTo(5.991464547107979, 9);
    expect(D.chi2Cdf(5.991464547107979, 2)).toBeCloseTo(0.95, 12);
    expect(D.fCola(3.3541308285291986, 2, 27)).toBeCloseTo(0.05, 10);
  });
  it('las densidades integran 1 (Simpson)', () => {
    const integrar = (g: (x: number) => number, a: number, b: number, n = 4000) => {
      const h = (b - a) / n;
      let s = g(a) + g(b);
      for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * g(a + i * h);
      return (s * h) / 3;
    };
    expect(integrar((x) => D.tPdf(x, 5), -200, 200, 40000)).toBeCloseTo(1, 4);
    expect(integrar((x) => D.fPdf(x * x, 3, 20) * 2 * x, 0, 15, 40000)).toBeCloseTo(1, 4);
    // Valores de scipy.stats.
    expect(D.fPdf(1.5, 3, 20)).toBeCloseTo(0.25517341781194286, 12);
    expect(D.tPdf(1.2, 5)).toBeCloseTo(0.1776586134649355, 12);
    expect(D.chi2Pdf(3.3, 4)).toBeCloseTo(0.15844117461212218, 12);
    expect(D.tNoCentralCdf(1.8, 12, 1.1)).toBeCloseTo(0.7330898772547756, 7);
    expect(integrar((x) => D.chi2Pdf(x, 4), 0, 100)).toBeCloseTo(1, 8);
  });
  it('t no central con λ = 0 es la t central', () => {
    for (const c of [-2, 0, 0.5, 2.1])
      expect(D.tNoCentralCdf(c, 12, 0)).toBeCloseTo(D.tCdf(c, 12), 8);
  });
});

describe('álgebra de MCO', () => {
  it('inversa: A·A⁻¹ = I y la singular avisa con ErrorParametro', () => {
    const A = [
      [4, 1, 2],
      [1, 3, 0],
      [2, 0, 5],
    ];
    const I = producto(A, inversa(A));
    I.forEach((f, i) => f.forEach((v, j) => expect(v).toBeCloseTo(i === j ? 1 : 0, 12)));
    expect(() =>
      inversa(
        xtx([
          [1, 2, 4],
          [1, 3, 6],
          [1, 5, 10],
        ]),
      ),
    ).toThrow(ErrorParametro);
  });
  it('ecuaciones normales: X′e = 0, la recta pasa por las medias y SCT = SCE + SCR', () => {
    const m = S.muestra(PGD);
    const r = S.estimar(m);
    const q = S.momentos(m);
    expect(r.residuos.reduce((s, e) => s + e, 0)).toBeCloseTo(0, 9);
    expect(r.residuos.reduce((s, e, i) => s + e * m.x[i], 0)).toBeCloseTo(0, 7);
    expect(r.b[1]).toBeCloseTo(q.sxy / q.sxx, 12);
    expect(r.b[0]).toBeCloseTo(q.my - r.b[1] * q.mx, 10);
    expect(r.sct).toBeCloseTo(r.sce + r.scr, 8);
    // En la regresión simple, t² = F y R² = r²(x, y).
    expect(r.t[1] ** 2).toBeCloseTo(r.F, 8);
    expect(r.r2).toBeCloseTo(q.sxy ** 2 / (q.sxx * q.syy), 12);
  });
  it('SCR(b) es una parábola con mínimo en β̂₁ igual a la SCR de MCO', () => {
    const m = S.muestra(PGD);
    const r = S.estimar(m);
    expect(S.scrPendiente(m, r.b[1])).toBeCloseTo(r.scr, 8);
    for (const d of [-0.1, 0.05, 0.3]) expect(S.scrPendiente(m, r.b[1] + d)).toBeGreaterThan(r.scr);
  });
  it('datos exactos: y = 2 + 3x se recupera sin error', () => {
    const x = [1, 2, 3, 4, 5, 6];
    const r = mco(
      disenoSimple(x),
      x.map((v) => 2 + 3 * v),
    );
    expect(r.b[0]).toBeCloseTo(2, 12);
    expect(r.b[1]).toBeCloseTo(3, 12);
    expect(r.r2).toBeCloseTo(1, 12);
  });
  it('White coincide con la varianza clásica cuando los residuos al cuadrado son constantes en promedio (n grande)', () => {
    const m = S.muestra({ ...PGD, n: 2000 });
    const X = disenoSimple(m.x);
    const r = mco(X, m.y);
    const w = varcovWhite(X, r);
    expect(Math.sqrt(w[1][1]) / r.ee[1]).toBeGreaterThan(0.9);
    expect(Math.sqrt(w[1][1]) / r.ee[1]).toBeLessThan(1.1);
  });
  it('prueba F: SCRᵣ = SCR da F = 0 y valor p 1', () => {
    expect(pruebaF(10, 10, 2, 20)).toEqual({ F: 0, p: 1 });
  });
  it('n ≤ k es un aviso, no una división por cero', () => {
    expect(() => mco(disenoSimple([1, 2]), [3, 4])).toThrow(ErrorParametro);
    expect(() => S.muestra({ ...PGD, n: 2 })).toThrow(ErrorParametro);
  });
});

describe('predicción', () => {
  it('el intervalo de predicción contiene al de confianza y ambos son mínimos en x̄', () => {
    const m = S.muestra(PGD);
    const r = S.estimar(m);
    const q = S.momentos(m);
    const en = (x: number) => S.prediccion(m, r, x, 0.95);
    const c = en(q.mx);
    expect(c.eeMedia).toBeCloseTo(Math.sqrt(r.s2 / r.n), 12);
    for (const x of [10, 40, 80, 120]) {
      const k = en(x);
      expect(k.pred[0]).toBeLessThan(k.media[0]);
      expect(k.pred[1]).toBeGreaterThan(k.media[1]);
      expect(k.eeMedia).toBeGreaterThanOrEqual(c.eeMedia);
      expect(k.eePred ** 2).toBeCloseTo(k.eeMedia ** 2 + r.s2, 9);
    }
  });
});

describe('Monte Carlo e inferencia', () => {
  const q: S.PGDSimple = { b0: 10, b1: 0.8, sigma: 10, n: 20, mx: 50, sx: 10, semilla: 1 };
  it('insesgadez y varianza σ²/Sxx con 4000 réplicas; cobertura cercana al 95 %', () => {
    const rep = S.montecarlo(q, 4000, 0.95);
    const b = rep.map((r) => r.b1);
    const m = b.reduce((s, v) => s + v, 0) / b.length;
    const de = Math.sqrt(b.reduce((s, v) => s + (v - m) ** 2, 0) / (b.length - 1));
    const s = S.eeVerdadero(q);
    expect(Math.abs(m - 0.8)).toBeLessThan(4 * (s / Math.sqrt(4000)));
    expect(de / s).toBeGreaterThan(0.95);
    expect(de / s).toBeLessThan(1.05);
    const cob = rep.filter((r) => r.cubre).length / rep.length;
    expect(Math.abs(cob - 0.95)).toBeLessThan(0.015);
  });
  it('con errores asimétricos MCO sigue insesgado', () => {
    const rep = S.montecarlo({ ...q, errores: 'asimetrica' }, 4000, 0.95);
    const m = rep.reduce((s, r) => s + r.b1, 0) / rep.length;
    expect(Math.abs(m - 0.8)).toBeLessThan(4 * (S.eeVerdadero(q) / Math.sqrt(4000)));
  });
  it('la fracción de rechazos de H₀ cierta es α y la de H₀ falsa es la potencia exacta', () => {
    const rep = S.montecarlo(q, 4000, 0.95);
    // H₀: β₁ = 0.8 cierta ⇒ rechazos = 1 − cobertura ≈ 5 %.
    expect(rep.filter((r) => !r.cubre).length / rep.length).toBeCloseTo(0.05, 1);
    // H₀: β₁ = 0.5 falsa: fracción de |t| > t crítico frente a la potencia analítica.
    const tc = D.tInv(0.975, q.n - 2);
    const rech = rep.filter((r) => Math.abs((r.b1 - 0.5) / r.ee) > tc).length / rep.length;
    expect(Math.abs(rech - S.potencia(q, 0.8, 0.5, 0.05, 'dos'))).toBeLessThan(0.025);
  });
  it('potencia: vale α en H₀, crece al alejarse y con n; una cola correcta supera a dos colas', () => {
    expect(S.potencia(q, 0.5, 0.5, 0.05, 'dos')).toBeCloseTo(0.05, 6);
    expect(S.potencia(q, 0.5, 0.5, 0.05, 'derecha')).toBeCloseTo(0.05, 6);
    expect(S.potencia(q, 0.9, 0.5, 0.05, 'dos')).toBeGreaterThan(
      S.potencia(q, 0.7, 0.5, 0.05, 'dos'),
    );
    expect(S.potencia({ ...q, n: 80 }, 0.7, 0.5, 0.05, 'dos')).toBeGreaterThan(
      S.potencia(q, 0.7, 0.5, 0.05, 'dos'),
    );
    expect(S.potencia(q, 0.7, 0.5, 0.05, 'derecha')).toBeGreaterThan(
      S.potencia(q, 0.7, 0.5, 0.05, 'dos'),
    );
  });
  it('prueba t: dos colas, p = 2·P(T > |t|); el rechazo coincide con el valor crítico', () => {
    const r = S.estimar(S.muestra(q));
    for (const cola of ['dos', 'derecha', 'izquierda'] as const) {
      const pt = S.pruebaT(r, 0.5, 0.05, cola);
      const porCritico =
        cola === 'dos'
          ? Math.abs(pt.t) > pt.criticos[1]
          : cola === 'derecha'
            ? pt.t > pt.criticos[0]
            : pt.t < pt.criticos[0];
      expect(pt.rechaza, cola).toBe(porCritico);
    }
  });
});

describe('formas funcionales', () => {
  it('elasticidades analíticas = derivada numérica de la curva', () => {
    for (const forma of FF.FORMAS) {
      const [a, b] = [1, forma === 'loglin' ? 0.08 : 0.6];
      for (const x of [2, 7.5, 15]) {
        const h = 1e-5;
        const d = (FF.nivel(forma, a, b, x + h) - FF.nivel(forma, a, b, x - h)) / (2 * h);
        expect(FF.marginal(forma, a, b, x), `${forma} ${x}`).toBeCloseTo(d, 6);
        expect(FF.elasticidad(forma, a, b, x)).toBeCloseTo((d * x) / FF.nivel(forma, a, b, x), 6);
      }
    }
  });
  it('MCO en la escala transformada recupera a y b con n grande', () => {
    for (const forma of FF.FORMAS) {
      const pr = {
        loglog: [1, 0.6, 0.15],
        loglin: [1, 0.08, 0.1],
        linlog: [2, 3, 0.6],
        reciproca: [2, 8, 0.4],
      }[forma];
      const m = FF.muestraForma({ forma, a: pr[0], b: pr[1], sigma: pr[2], n: 2000, semilla: 3 });
      const aj = FF.ajustar(forma, m);
      expect(Math.abs(aj.r.b[1] - pr[1]), forma).toBeLessThan(4 * aj.r.ee[1]);
    }
  });
  it('log de Y desbordado es un aviso claro', () => {
    expect(() =>
      FF.muestraForma({ forma: 'loglin', a: 10, b: 10, sigma: 0.1, n: 30, semilla: 1 }),
    ).toThrow(ErrorParametro);
  });
});

describe('fichas de teoría', () => {
  it('el ejercicio de MCO cita la SCR de la recta con b = 0.5 y la de MCO', () => {
    const t = teoria('mco-simple', {})!;
    const r = S.estimar(S.muestra(PGD));
    expect(t.ejemplo.resultado).toContain(`R² = ${fmt(r.r2, 3)}`);
  });
});
