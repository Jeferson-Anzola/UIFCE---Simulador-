/**
 * Macro 3 · Ramsey con progreso técnico exógeno (Sala-i-Martin, cap. 3.4; Aghion y Howitt, 2009, 1.3).
 * Todo en unidades de trabajo eficiente; en la senda de crecimiento equilibrado las variables por
 * persona crecen a x.
 */
import { Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { DELTAS_RAMSEY, PLANTEAMIENTOS_RAMSEY, calcularRamsey, choquesRamsey } from './_ramsey';
import { alCambiarRamsey, gruposRamsey } from './ramsey';

const SIM_ID = 'm3-ramsey-tecnologia';
// δ + ρ + θx = 0.05 + 0.03 + 2·0.01 = 0.1 ⇒ k̂* = 25, ŷ* = 5, ĉ* = 5 − (x + n + δ)·25 = 3.25, s* = 0.35.
const DEF = {
  escenario: 'transicion' as string,
  A: 1,
  alpha: 0.5,
  delta: 0.05,
  n: 0.01,
  x: 0.01,
  rho: 0.03,
  theta: 2,
  k0rel: 0.5,
  choque: 'ninguno' as string,
  dA: 0,
  drho: 0,
  dx: 0,
};

export const CHOQUES = choquesRamsey(true);
const DELTAS = DELTAS_RAMSEY.filter((d) => d !== 'dn');

export const calcular = (p: Params): Simulacion =>
  calcularRamsey(p, {
    simId: SIM_ID,
    tecnologia: true,
    referencia:
      'cap. 3.4 (progreso técnico exógeno y unidades de eficiencia, condición de transversalidad ρ − n > (1 − θ)x); Aghion y Howitt (2009), sección 1.3.',
  });

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 820,
  planteamientos: PLANTEAMIENTOS_RAMSEY,
  grupos: gruposRamsey(
    [
      { id: 'dA', etiqueta: 'ΔA', tipo: 'slider', min: -0.4, max: 0.6, paso: 0.05 },
      { id: 'drho', etiqueta: 'Δρ', tipo: 'slider', min: -0.02, max: 0.05, paso: 0.005 },
      { id: 'dx', etiqueta: 'Δx', tipo: 'slider', min: -0.01, max: 0.03, paso: 0.005 },
    ],
    true,
    CHOQUES,
  ),
  calcular,
  alCambiar: alCambiarRamsey(CHOQUES, DELTAS),
};
