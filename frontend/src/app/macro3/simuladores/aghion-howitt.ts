/**
 * Macro 3 · Acumulación de capital e innovación (Aghion y Howitt, 2009, sección 5.4).
 * Panel A: curvas RR (investigación) y KK (capital) en (κ, g); panel B: κ_t; panel C: crecimiento de la
 * productividad y del producto por trabajador. Transición desde κ₀ o choque permanente.
 */
import { Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  NARANJA,
  ROJO,
  VERDE,
  aviso,
  figuraVacia,
  lectura,
  resultados,
  tabla,
  texto,
} from '../../core/tema';
import {
  ParamsAH,
  ResAH,
  curvaKK,
  curvaRR,
  estadoEstacionario,
  transicion,
} from '../modelos/aghionHowitt';
import {
  Choque,
  Panel,
  cadena,
  cambio,
  curvaP,
  equilibrioP,
  figuraPaneles,
  flecha,
  grupoChoques,
} from '../../macro2/simuladores/_paneles';
import { PLANTEAMIENTOS_RAMSEY } from './_ramsey';
import { alCambiarRamsey } from './ramsey';
import { pct, refAH } from './_comun';

const SIM_ID = 'm3-aghion-howitt';
// κ* ≈ 7.77 y g* ≈ 2.18 %: RR y KK se cortan donde s·κ^(α−1) − δ = μ(κ)·(γ − 1).
const DEF = {
  escenario: 'transicion' as string,
  alpha: 0.5,
  sigma: 0.5,
  lambda: 0.5,
  gamma: 1.25,
  s: 0.2,
  delta: 0.05,
  k0rel: 0.5,
  choque: 'ninguno' as string,
  ds: 0,
  dlambda: 0,
  dgamma: 0,
  ddelta: 0,
};
export const DELTAS_AH = ['ds', 'dlambda', 'dgamma', 'ddelta'];
export const CHOQUES_AH: Choque[] = [
  { valor: 'ninguno', etiqueta: 'Sin choque', cambios: {} },
  { valor: 'ahorro', etiqueta: '+ Ahorro (Δs = +0.1)', cambios: { ds: 0.1 } },
  {
    valor: 'investigacion',
    etiqueta: '+ Productividad de la I+D (Δλ = +0.2)',
    cambios: { dlambda: 0.2 },
  },
  { valor: 'tamano', etiqueta: 'Innovaciones mayores (Δγ = +0.1)', cambios: { dgamma: 0.1 } },
];
export const T_AH = 100;

const num = (p: Params, k: string): number => (p[k] as number | undefined) ?? 0;

export function escenariosAH(p: Params): [ParamsAH, ParamsAH] {
  const b: ParamsAH = {
    alpha: num(p, 'alpha'),
    sigma: num(p, 'sigma'),
    lambda: num(p, 'lambda'),
    gamma: num(p, 'gamma'),
    s: num(p, 's'),
    delta: num(p, 'delta'),
  };
  if (p['escenario'] !== 'choque') return [b, { ...b }];
  return [
    b,
    {
      ...b,
      s: b.s + num(p, 'ds'),
      lambda: b.lambda + num(p, 'dlambda'),
      gamma: b.gamma + num(p, 'dgamma'),
      delta: b.delta + num(p, 'ddelta'),
    },
  ];
}

export function calcular(p: Params): Simulacion {
  const [qb, qn] = escenariosAH(p);
  const choque = p['escenario'] === 'choque' && DELTAS_AH.some((d) => num(p, d) !== 0);
  let r0: ResAH;
  let r1: ResAH;
  try {
    r0 = estadoEstacionario(qb);
    r1 = estadoEstacionario(qn);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const k0rel = num(p, 'k0rel');
  if (p['escenario'] !== 'choque' && !(k0rel > 0 && k0rel <= 100)) {
    const m = 'El capital inicial κ₀/κ* debe estar entre 0 y 100.';
    return { fig: figuraVacia(m), panel: [aviso(m, 'error')] };
  }
  const k0 = p['escenario'] === 'choque' ? r0.kappa : k0rel * r1.kappa;
  const senda = transicion(qn, k0, T_AH);
  const ts = senda.map((x) => x.t);

  // ---------------- Panel A: RR y KK
  const kmax = Math.max(r0.kappa, r1.kappa, k0) * 2.2;
  const ks = linspace(kmax / 300, kmax, 200);
  const gTope = Math.max(r0.g, r1.g, 0.01) * 2.5;
  const DIA: Panel = {
    id: '',
    titulo: 'A · Curvas RR (investigación) y KK (capital)',
    tituloX: 'Capital por trabajador efectivo κ = K/A',
    tituloY: 'Crecimiento de la productividad g',
    rangoX: [0, kmax],
    rangoY: [0, gTope],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const recorta = (v: number) => (v >= -0.2 * gTope && v <= gTope * 1.5 ? v : null);

  const kv = senda.map((x) => x.kappa);
  const KAP: Panel = {
    id: '2',
    titulo: 'B · κ_t: capital por trabajador efectivo',
    tituloX: 'Período t',
    tituloY: 'κ',
    rangoX: [0, T_AH],
    rangoY: [0, Math.max(...kv, r1.kappa, r0.kappa) * 1.15],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const tasas = senda.flatMap((x) => [x.g, x.gY]);
  const tlo = Math.min(...tasas, 0);
  const thi = Math.max(...tasas, r1.g * 1.5);
  const TAS: Panel = {
    id: '3',
    titulo: 'C · Crecimiento de la productividad g_t y del producto por trabajador',
    tituloX: 'Período t',
    tituloY: 'Tasa por período',
    rangoX: [0, T_AH],
    rangoY: [tlo - 0.1 * (thi - tlo), thi + 0.1 * (thi - tlo)],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [DIA, KAP, TAS], 1150);

  if (choque) {
    curvaP(
      fig,
      DIA,
      ks,
      ks.map((k) => recorta(curvaRR(qb, k))),
      'RR',
      VERDE,
      'inicial',
    );
    curvaP(
      fig,
      DIA,
      ks,
      ks.map((k) => recorta(curvaKK(qb, k))),
      'KK',
      AZUL,
      'inicial',
    );
  }
  curvaP(
    fig,
    DIA,
    ks,
    ks.map((k) => recorta(curvaRR(qn, k))),
    'RR: g = μ(κ)·(γ − 1)',
    VERDE,
    'final',
    'RR',
  );
  curvaP(
    fig,
    DIA,
    ks,
    ks.map((k) => recorta(curvaKK(qn, k))),
    'KK: g = s·κ^(α−1) − δ',
    AZUL,
    'final',
    'KK',
  );
  if (choque)
    equilibrioP(fig, DIA, r0.kappa, r0.g, 'Estado estacionario inicial', 'E₀', ROJO, {
      decX: 3,
      decY: 4,
      lecturas: false,
    });
  equilibrioP(fig, DIA, r1.kappa, r1.g, 'Estado estacionario', choque ? 'E₁' : 'E*', DORADO, {
    decX: 3,
    decY: 4,
    simbolo: 'star',
  });
  // Recorrido de la transición sobre la curva RR (g_t = RR(κ_t)).
  const paso = Math.max(1, Math.floor(senda.length / 8));
  for (let i = 0; i + paso < senda.length && i < paso * 6; i += paso)
    flecha(
      fig,
      DIA,
      [senda[i].kappa, senda[i].g],
      [senda[i + paso].kappa, senda[i + paso].g],
      NARANJA,
    );

  curvaP(fig, KAP, ts, kv, 'κ_t', NARANJA, 'final', 'κ');
  curvaP(
    fig,
    KAP,
    [0, T_AH],
    [r1.kappa, r1.kappa],
    'κ* (estado estacionario)',
    DORADO,
    'final',
    'κ*',
  );
  if (choque) curvaP(fig, KAP, [0, T_AH], [r0.kappa, r0.kappa], 'κ* inicial', ROJO, 'inicial');

  curvaP(
    fig,
    TAS,
    ts,
    senda.map((x) => x.g),
    'Productividad g_t',
    VERDE,
    'final',
    'g',
  );
  curvaP(
    fig,
    TAS,
    ts,
    senda.map((x) => x.gY),
    'Producto por trabajador',
    AZUL,
    'final',
    'g_Y',
  );
  curvaP(fig, TAS, [0, T_AH], [r1.g, r1.g], 'g* de largo plazo', DORADO, 'final', 'g*');
  if (choque) curvaP(fig, TAS, [0, T_AH], [r0.g, r0.g], 'g* inicial', ROJO, 'inicial');

  const lect = choque
    ? [
        cadena(
          `Cambia ${DELTAS_AH.filter((d) => num(p, d) !== 0)
            .map((d) => ({ ds: 's', dlambda: 'λ', dgamma: 'γ', ddelta: 'δ' })[d])
            .join(', ')}.`,
          qn.s !== qb.s || qn.delta !== qb.delta
            ? 'Se mueve KK: cambia el capital por trabajador efectivo que se puede sostener; con más κ el insumo intermedio es más barato y la innovación más rentable.'
            : 'Se mueve RR: cambia la rentabilidad de investigar para cada κ.',
          `g*: ${cambio(r0.g, r1.g, 4)} y κ*: ${cambio(r0.kappa, r1.kappa, 3)}.`,
        ),
      ]
    : [];
  return {
    fig,
    panel: [
      resultados([
        lectura(
          'Estado estacionario',
          tabla(
            choque
              ? [
                  ['κ*', r0.kappa, r1.kappa],
                  ['Probabilidad de innovar μ', r0.mu, r1.mu],
                  ['Crecimiento g*', r0.g, r1.g],
                ]
              : [
                  ['κ*', r1.kappa],
                  ['Probabilidad de innovar μ', r1.mu],
                  ['Crecimiento g*', r1.g],
                  ['κ₀', k0],
                ],
            choque ? ['', 'Antes', 'Después'] : undefined,
          ),
        ),
        lectura(
          'Lectura',
          ...lect,
          texto(
            'A diferencia de Solow, aquí el ahorro sí afecta el crecimiento de largo plazo: más capital por trabajador efectivo abarata el intermedio, sube el beneficio del innovador y con él la investigación. La curva RR crece con κ y la KK cae; su corte da κ* y g*.',
            'pequeno texto-suave',
          ),
          texto(
            `Hoy la productividad crece a ${pct(r1.g)} por período a largo plazo. En la transición g_t sigue a κ_t por la curva RR (flechas naranjas).`,
            'pequeno texto-suave',
          ),
          refAH(
            'sección 5.4 («Capital accumulation and innovation»: curvas KK y RR, efecto del ahorro en el crecimiento); cap. 4 para el bloque schumpeteriano.',
          ),
        ),
      ]),
    ],
  };
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'escenario',
    opciones: [
      {
        valor: 'transicion',
        titulo: 'Transición desde κ₀',
        resumen:
          'La economía parte con poco (o mucho) capital por trabajador efectivo y converge a κ*.',
      },
      {
        valor: 'choque',
        titulo: PLANTEAMIENTOS_RAMSEY.opciones[1].titulo,
        resumen:
          'Desde el estado estacionario cambian el ahorro, la I+D o el tamaño de las innovaciones.',
      },
    ],
  },
  grupos: [
    grupoChoques(CHOQUES_AH, (p) => p['escenario'] === 'choque'),
    {
      titulo: 'Capital: K_{t+1} = (1 − δ)K_t + s·Y_t',
      controles: [
        {
          id: 'alpha',
          etiqueta: 'Participación del capital α',
          tipo: 'slider',
          min: 0.2,
          max: 0.8,
          paso: 0.05,
        },
        { id: 's', etiqueta: 'Tasa de ahorro s', tipo: 'slider', min: 0.05, max: 0.5, paso: 0.01 },
        { id: 'delta', etiqueta: 'Depreciación δ', tipo: 'slider', min: 0, max: 0.15, paso: 0.005 },
      ],
    },
    {
      titulo: 'Innovación: μ = λ·n^σ',
      controles: [
        {
          id: 'lambda',
          etiqueta: 'Productividad de la investigación λ',
          tipo: 'slider',
          min: 0.1,
          max: 1,
          paso: 0.05,
        },
        {
          id: 'sigma',
          etiqueta: 'Elasticidad de μ a la investigación σ',
          tipo: 'slider',
          min: 0.2,
          max: 0.8,
          paso: 0.05,
        },
        {
          id: 'gamma',
          etiqueta: 'Tamaño de las innovaciones γ',
          tipo: 'slider',
          min: 1.05,
          max: 2,
          paso: 0.05,
        },
      ],
    },
    {
      titulo: 'Punto de partida',
      visibleSi: (p) => p['escenario'] !== 'choque',
      controles: [
        {
          id: 'k0rel',
          etiqueta: 'Capital inicial κ₀/κ*',
          tipo: 'slider',
          min: 0.1,
          max: 3,
          paso: 0.05,
        },
      ],
    },
    {
      titulo: 'Tamaño del choque',
      visibleSi: (p) => p['escenario'] === 'choque',
      controles: [
        { id: 'ds', etiqueta: 'Δs', tipo: 'slider', min: -0.1, max: 0.2, paso: 0.01 },
        { id: 'dlambda', etiqueta: 'Δλ', tipo: 'slider', min: -0.3, max: 0.5, paso: 0.05 },
        { id: 'dgamma', etiqueta: 'Δγ', tipo: 'slider', min: -0.2, max: 0.5, paso: 0.05 },
        { id: 'ddelta', etiqueta: 'Δδ', tipo: 'slider', min: -0.04, max: 0.06, paso: 0.005 },
      ],
    },
  ],
  calcular,
  alCambiar: alCambiarRamsey(CHOQUES_AH, DELTAS_AH),
};
