/**
 * Econometría 1 · Pruebas de interfaz y casos límite: catálogo, contrato de cada simulador, barrido de los
 * deslizadores (mínimo, centro, máximo, vacíos y absurdos) en cada planteamiento, choques con curva
 * fantasma, fichas de teoría y renderizado real de los componentes Angular.
 */
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ECONOMETRIA1, MATERIAS } from '../core/catalogo';
import { CARGADORES, TEORIAS } from '../core/registro';
import { Control, Params, SimuladorDef, Simulacion } from '../core/tipos';
import { ControlPanel } from '../shared/control-panel';
import { TeoriaModal } from '../shared/teoria-modal';
import { CARGADORES_ECONOMETRIA1 } from './registro';
import { teoria } from './teoria';

const SIMS = Object.keys(CARGADORES_ECONOMETRIA1);
const controles = (d: SimuladorDef): Control[] => d.grupos.flatMap((g) => g.controles);
const json = (r: Simulacion) => JSON.stringify(r);
const esError = (r: Simulacion) => JSON.stringify(r.panel).includes('"nivel":"error"');
function trazasLimpias(r: Simulacion): boolean {
  return r.fig.data.every((t) =>
    ['x', 'y'].every(
      (k) =>
        !Array.isArray(t[k]) ||
        t[k].every((v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v))),
    ),
  );
}
/** Todas las combinaciones de planteamientos del simulador. */
function combinaciones(d: SimuladorDef): Params[] {
  const pl = d.planteamientos;
  if (!pl) return [{ ...d.defecto }];
  return pl.opciones.map((o) => {
    const nuevo = { ...d.defecto, [pl.param]: o.valor };
    return { ...nuevo, ...(d.alCambiar?.(d.defecto, nuevo) ?? {}) };
  });
}

describe('catálogo de Econometría 1', () => {
  it('Econometría 1 es la última materia, con 10 modelos en 4 pilares', () => {
    expect(MATERIAS.map((m) => m.id).at(-1)).toBe('econometria1');
    expect(ECONOMETRIA1.simuladores.map((s) => s.id).sort()).toEqual(
      [
        'mco-simple',
        'inferencia',
        'formas-funcionales',
        'omitida',
        'multicolinealidad',
        'prueba-f',
        'heterocedasticidad',
        'autocorrelacion',
        'dummies',
        'probabilidad',
      ].sort(),
    );
    expect(new Set(ECONOMETRIA1.simuladores.map((s) => s.pilar)).size).toBe(4);
    expect(CARGADORES['econometria1']).toBe(CARGADORES_ECONOMETRIA1);
    for (const s of ECONOMETRIA1.simuladores)
      expect(s.listo, s.id).toBe(s.id in CARGADORES_ECONOMETRIA1);
  });
  it('la teoría de Econometría 1 se carga desde el registro común', async () => {
    const fn = await TEORIAS['econometria1']();
    expect(fn('mco-simple', {})?.titulo).toContain('Mínimos cuadrados');
    expect(fn('inexistente', {})).toBeNull();
  });
  it('los títulos de las fichas cambian con el planteamiento', async () => {
    for (const sim of SIMS) {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      const titulos = combinaciones(d).map((p) => teoria(sim, p)!.titulo);
      expect(new Set(titulos).size, sim).toBe(titulos.length);
    }
  });
});

for (const sim of SIMS) {
  describe(`Econometría 1 · ${sim}`, () => {
    it('cada control tiene valor por defecto dentro de su rango', async () => {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      const ids = controles(d).map((c) => c.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const c of controles(d)) {
        expect(d.defecto, c.id).toHaveProperty(c.id);
        if (c.tipo === 'slider') {
          const v = d.defecto[c.id] as number;
          expect(v, c.id).toBeGreaterThanOrEqual(c.min!);
          expect(v, c.id).toBeLessThanOrEqual(c.max!);
        } else expect(c.opciones!.map((o) => o.valor)).toContain(d.defecto[c.id]);
      }
    });

    it('cada planteamiento por defecto: gráfica limpia, con marcadores y ejes acotados', async () => {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      for (const p of combinaciones(d)) {
        const r = d.calcular(p);
        expect(esError(r), JSON.stringify(p)).toBe(false);
        expect(trazasLimpias(r)).toBe(true);
        expect(json(r)).not.toMatch(/NaN|undefined|Infinity|\[object/);
        expect(r.fig.data.some((t) => t.mode?.includes('markers'))).toBe(true);
        expect(r.fig.layout.xaxis.range).toHaveLength(2);
        expect(r.fig.layout.yaxis.range).toHaveLength(2);
      }
    });

    it('barrido: cada deslizador en mínimo, centro y máximo (y vacío o absurdo) nunca rompe la página', async () => {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      for (const base of combinaciones(d)) {
        for (const c of controles(d).filter((x) => x.tipo === 'slider')) {
          for (const v of [c.min!, (c.min! + c.max!) / 2, c.max!, NaN, -1e9, 1e9]) {
            const r = d.calcular({ ...base, [c.id]: v });
            expect(trazasLimpias(r), `${c.id} = ${v}`).toBe(true);
            if (esError(r)) expect(r.fig.data.length).toBe(0);
            else expect(json(r), `${c.id} = ${v}`).not.toMatch(/NaN|undefined|Infinity/);
          }
        }
      }
    });

    it('los botones de choque dejan la posición inicial como curva fantasma', async () => {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      const boton = controles(d).find((c) => c.id === 'choque');
      if (!boton) return;
      for (const o of boton.opciones!.filter((x) => x.valor !== 'ninguno')) {
        const nuevo = { ...d.defecto, choque: o.valor };
        const p = { ...nuevo, ...(d.alCambiar?.(d.defecto, nuevo) ?? {}) };
        const r = d.calcular(p);
        expect(esError(r), o.valor).toBe(false);
        expect(
          r.fig.data.some((t) => String(t.name).endsWith('(inicial)')),
          o.valor,
        ).toBe(true);
      }
    });

    it('ficha de teoría por planteamiento: conceptos, fórmulas, fuente y ejercicio que carga en la gráfica', async () => {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      const ids = new Set([
        ...controles(d).map((c) => c.id),
        ...(d.planteamientos ? [d.planteamientos.param] : []),
      ]);
      for (const p of combinaciones(d)) {
        const t = teoria(sim, p)!;
        expect(t, sim).not.toBeNull();
        expect(t.conceptos.length).toBeGreaterThanOrEqual(2);
        expect(t.formulas.length).toBeGreaterThanOrEqual(1);
        expect(t.fuente!.length).toBeGreaterThan(20);
        expect(t.autor).toBe('Maddala (1992)');
        const texto = [
          t.titulo,
          ...t.conceptos,
          t.ejemplo.enunciado,
          t.ejemplo.resultado,
          t.ejemplo.prueba,
        ].join(' ');
        expect(texto).not.toMatch(/NaN|undefined|Infinity|\[object/);
        for (const k of Object.keys(t.ejemplo.parametros))
          expect(ids.has(k) || k in d.defecto, k).toBe(true);
        expect(esError(d.calcular({ ...p, ...t.ejemplo.parametros }))).toBe(false);
      }
    });
  });
}

describe('componentes Angular con Econometría 1', () => {
  for (const sim of SIMS) {
    it(`${sim}: el panel dibuja los controles y el modal de teoría se renderiza`, async () => {
      const d = await CARGADORES_ECONOMETRIA1[sim]();
      TestBed.configureTestingModule({ imports: [ControlPanel, TeoriaModal] });
      HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
        this.setAttribute('open', '');
      };
      HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
        this.removeAttribute('open');
      };
      const fx = TestBed.createComponent(ControlPanel);
      fx.componentRef.setInput('grupos', d.grupos);
      fx.componentRef.setInput('params', { ...d.defecto });
      fx.detectChanges();
      expect((fx.nativeElement.innerHTML as string).length).toBeGreaterThan(100);
      const modal = TestBed.createComponent(TeoriaModal);
      modal.componentRef.setInput('teoria', teoria(sim, { ...d.defecto }));
      modal.componentRef.setInput('abierto', true);
      modal.detectChanges();
      expect(modal.nativeElement.textContent).toContain('Idea clave');
      TestBed.resetTestingModule();
    });
  }
});
