/**
 * Macro 3 · Pruebas de interfaz y casos límite: catálogo, contrato de cada simulador, barrido de los
 * deslizadores (mínimo, centro, máximo, vacíos y absurdos) en cada planteamiento, choques con curva
 * fantasma, fichas de teoría y renderizado real de los componentes Angular.
 */
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { MACRO3, MATERIAS } from '../core/catalogo';
import { CARGADORES, TEORIAS } from '../core/registro';
import { Control, Params, SimuladorDef, Simulacion } from '../core/tipos';
import { ControlPanel } from '../shared/control-panel';
import { TeoriaModal } from '../shared/teoria-modal';
import { CARGADORES_MACRO3 } from './registro';
import { teoria } from './teoria';

const SIMS = Object.keys(CARGADORES_MACRO3);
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

describe('catálogo de Macro 3', () => {
  it('Macro 3 sigue a Macro 2 (antes de Econometría 1), con los 10 modelos de crecimiento en 4 pilares', () => {
    expect(MATERIAS.map((m) => m.id).indexOf('macro3')).toBe(
      MATERIAS.map((m) => m.id).indexOf('macro2') + 1,
    );
    expect(MACRO3.simuladores.map((s) => s.id).sort()).toEqual(
      [
        'solow',
        'ramsey',
        'ramsey-tecnologia',
        'ak',
        'ak-tecnologia',
        'romer86',
        'romer90',
        'schumpeter',
        'aghion-howitt',
        'ventura',
      ].sort(),
    );
    expect(CARGADORES['macro3']).toBe(CARGADORES_MACRO3);
    // Un simulador está «listo» exactamente cuando tiene cargador.
    for (const s of MACRO3.simuladores) expect(s.listo, s.id).toBe(s.id in CARGADORES_MACRO3);
  });
  it('Solow ya no está en Macro 2', () => {
    const m2 = MATERIAS.find((m) => m.id === 'macro2')!;
    expect(m2.simuladores.map((s) => s.id)).not.toContain('solow');
    expect(CARGADORES['macro2']).not.toHaveProperty('solow');
  });
  it('la teoría de Macro 3 se carga desde el registro común', async () => {
    const fn = await TEORIAS['macro3']();
    expect(fn('solow', {})?.titulo).toContain('Solow');
    expect(fn('inexistente', {})).toBeNull();
  });
});

for (const sim of SIMS) {
  describe(`Macro 3 · ${sim}`, () => {
    it('cada control tiene valor por defecto dentro de su rango', async () => {
      const d = await CARGADORES_MACRO3[sim]();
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
      const d = await CARGADORES_MACRO3[sim]();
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
      const d = await CARGADORES_MACRO3[sim]();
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
      const d = await CARGADORES_MACRO3[sim]();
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
      const d = await CARGADORES_MACRO3[sim]();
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
        expect(t.autor).toMatch(/Sala-i-Martin|Aghion y Howitt/);
        const texto = [
          t.titulo,
          ...t.conceptos,
          t.ejemplo.enunciado,
          t.ejemplo.resultado,
          t.ejemplo.prueba,
        ].join(' ');
        expect(texto).not.toMatch(/NaN|undefined|Infinity|\[object/);
        for (const k of Object.keys(t.ejemplo.parametros)) expect(ids.has(k), k).toBe(true);
        expect(esError(d.calcular({ ...p, ...t.ejemplo.parametros }))).toBe(false);
      }
    });
  });
}

describe('componentes Angular con Macro 3', () => {
  for (const sim of SIMS) {
    it(`${sim}: el panel dibuja los controles y el modal de teoría se renderiza`, async () => {
      const d = await CARGADORES_MACRO3[sim]();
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
