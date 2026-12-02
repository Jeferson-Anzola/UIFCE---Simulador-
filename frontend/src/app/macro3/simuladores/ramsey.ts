/**
 * Macro 3 · Modelo de Ramsey-Cass-Koopmans sin progreso técnico (Sala-i-Martin, cap. 3).
 * Diagrama de fases con senda de silla, transición desde k₀ y choques permanentes no anticipados.
 */
import { GrupoControles, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { alCambiarChoques, grupoChoques } from '../../macro2/simuladores/_paneles';
import { DELTAS_RAMSEY, PLANTEAMIENTOS_RAMSEY, calcularRamsey, choquesRamsey } from './_ramsey';

const SIM_ID = 'm3-ramsey';
// f′(k*) = 0.5·k^(−0.5) = δ + ρ = 0.1 ⇒ k* = 25, y* = 5, c* = 5 − (n + δ)·25 = 3.5 y s* = 0.3.
const DEF = {
  escenario: 'transicion' as string,
  A: 1,
  alpha: 0.5,
  delta: 0.05,
  n: 0.01,
  rho: 0.05,
  theta: 2,
  k0rel: 0.5,
  choque: 'ninguno' as string,
  dA: 0,
  drho: 0,
  dn: 0,
};

export const CHOQUES = choquesRamsey(false);
const DELTAS = DELTAS_RAMSEY.filter((d) => d !== 'dx');

export const calcular = (p: Params): Simulacion =>
  calcularRamsey(p, {
    simId: SIM_ID,
    tecnologia: false,
    referencia:
      'cap. 3 (familias que optimizan, regla de oro modificada, diagrama de fases y senda de silla); Aghion y Howitt (2009), sección 1.3.',
  });

/** Al cambiar de escenario o pulsar un choque, deja la pantalla en un estado coherente. */
export function alCambiarRamsey(choques: ReturnType<typeof choquesRamsey>, deltas: string[]) {
  const base = alCambiarChoques(choques, deltas);
  const ceros = Object.fromEntries(deltas.map((d) => [d, 0]));
  return (anterior: Params, nuevo: Params): Params | null => {
    if (nuevo['escenario'] !== anterior['escenario']) {
      if (nuevo['escenario'] === 'transicion') return { ...ceros, choque: 'ninguno' };
      if (deltas.every((d) => !nuevo[d]))
        return { ...ceros, ...choques[1].cambios, choque: choques[1].valor };
      return null;
    }
    const r = base(anterior, nuevo);
    if (nuevo['choque'] !== anterior['choque'] && nuevo['choque'] !== 'ninguno')
      return { ...(r ?? {}), escenario: 'choque' };
    return r;
  };
}

export const gruposRamsey = (
  deltas: GrupoControles['controles'],
  tecnologia: boolean,
  choques = CHOQUES,
): GrupoControles[] => [
  grupoChoques(choques, (p) => p['escenario'] === 'choque'),
  {
    titulo: tecnologia ? 'Tecnología: ŷ = A·k̂ᵅ (unidades eficientes)' : 'Tecnología: y = A·kᵅ',
    controles: [
      { id: 'A', etiqueta: 'Productividad A', tipo: 'slider', min: 0.5, max: 2, paso: 0.05 },
      {
        id: 'alpha',
        etiqueta: 'Participación del capital α',
        tipo: 'slider',
        min: 0.1,
        max: 0.8,
        paso: 0.05,
      },
      { id: 'delta', etiqueta: 'Depreciación δ', tipo: 'slider', min: 0, max: 0.12, paso: 0.005 },
      {
        id: 'n',
        etiqueta: 'Crecimiento de la población n',
        tipo: 'slider',
        min: 0,
        max: 0.04,
        paso: 0.005,
      },
      ...(tecnologia
        ? [
            {
              id: 'x',
              etiqueta: 'Progreso técnico x',
              tipo: 'slider' as const,
              min: 0,
              max: 0.05,
              paso: 0.005,
            },
          ]
        : []),
    ],
  },
  {
    titulo: 'Preferencias de los hogares',
    controles: [
      {
        id: 'rho',
        etiqueta: 'Tasa de descuento ρ',
        tipo: 'slider',
        min: 0.01,
        max: 0.1,
        paso: 0.005,
      },
      {
        id: 'theta',
        etiqueta: 'Aversión a la desigualdad intertemporal θ (1/θ = elasticidad de sustitución)',
        tipo: 'slider',
        min: 0.5,
        max: 5,
        paso: 0.1,
      },
    ],
  },
  {
    titulo: 'Punto de partida',
    visibleSi: (p) => p['escenario'] !== 'choque',
    controles: [
      {
        id: 'k0rel',
        etiqueta: 'Capital inicial k₀/k*',
        tipo: 'slider',
        min: 0.1,
        max: 2,
        paso: 0.05,
      },
    ],
  },
  { titulo: 'Tamaño del choque', visibleSi: (p) => p['escenario'] === 'choque', controles: deltas },
];

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 820,
  planteamientos: PLANTEAMIENTOS_RAMSEY,
  grupos: gruposRamsey(
    [
      { id: 'dA', etiqueta: 'ΔA', tipo: 'slider', min: -0.4, max: 0.6, paso: 0.05 },
      { id: 'drho', etiqueta: 'Δρ', tipo: 'slider', min: -0.03, max: 0.05, paso: 0.005 },
      { id: 'dn', etiqueta: 'Δn', tipo: 'slider', min: -0.01, max: 0.03, paso: 0.005 },
    ],
    false,
  ),
  calcular,
  alCambiar: alCambiarRamsey(CHOQUES, DELTAS),
};
