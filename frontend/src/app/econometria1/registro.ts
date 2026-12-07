import { SimuladorDef } from '../core/tipos';

/** Simuladores de Econometría 1. Se cargan bajo demanda (un chunk por simulador). */
export const CARGADORES_ECONOMETRIA1: Record<string, () => Promise<SimuladorDef>> = {
  'mco-simple': () => import('./simuladores/mco-simple').then((m) => m.SIM),
  inferencia: () => import('./simuladores/inferencia').then((m) => m.SIM),
  'formas-funcionales': () => import('./simuladores/formas-funcionales').then((m) => m.SIM),
  omitida: () => import('./simuladores/omitida').then((m) => m.SIM),
  multicolinealidad: () => import('./simuladores/multicolinealidad').then((m) => m.SIM),
  'prueba-f': () => import('./simuladores/prueba-f').then((m) => m.SIM),
  heterocedasticidad: () => import('./simuladores/heterocedasticidad').then((m) => m.SIM),
  autocorrelacion: () => import('./simuladores/autocorrelacion').then((m) => m.SIM),
  dummies: () => import('./simuladores/dummies').then((m) => m.SIM),
  probabilidad: () => import('./simuladores/probabilidad').then((m) => m.SIM),
};
