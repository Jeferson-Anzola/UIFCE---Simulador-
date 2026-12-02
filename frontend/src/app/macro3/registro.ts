import { SimuladorDef } from '../core/tipos';

/** Simuladores de Macro 3 (crecimiento económico). Se cargan bajo demanda (un chunk por simulador). */
export const CARGADORES_MACRO3: Record<string, () => Promise<SimuladorDef>> = {
  solow: () => import('./simuladores/solow').then((m) => m.SIM),
  ak: () => import('./simuladores/ak').then((m) => m.SIM),
  'ak-tecnologia': () => import('./simuladores/ak-tecnologia').then((m) => m.SIM),
  romer86: () => import('./simuladores/romer86').then((m) => m.SIM),
  ramsey: () => import('./simuladores/ramsey').then((m) => m.SIM),
  'ramsey-tecnologia': () => import('./simuladores/ramsey-tecnologia').then((m) => m.SIM),
  romer90: () => import('./simuladores/romer90').then((m) => m.SIM),
  schumpeter: () => import('./simuladores/schumpeter').then((m) => m.SIM),
  'aghion-howitt': () => import('./simuladores/aghion-howitt').then((m) => m.SIM),
  ventura: () => import('./simuladores/ventura').then((m) => m.SIM),
};
