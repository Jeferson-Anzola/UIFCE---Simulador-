/**
 * Macro 3 · Crecimiento en economía abierta: el modelo AK de Acemoglu y Ventura (2002) en la versión de
 * Aghion y Howitt (2009), sección 2.5. Panel A: productividad del capital según los términos de
 * intercambio; panel B: tasas de crecimiento; panel C: ln K de los dos países.
 */
import { Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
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
  ParamsVentura,
  constanteB,
  enEstado,
  estadoEstacionario,
  productividadAbierta,
  trayectoria,
  validar,
} from '../modelos/ventura';
import { Panel, curvaP, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { pct, refAH } from './_comun';

const SIM_ID = 'm3-ventura';
// B = 0.25, k_R* = (0.3/0.2)² = 2.25 y g* = B·√(s·s_f) − δ = 2.12 % para los dos países.
const DEF = {
  terminos: 'endogenos' as string,
  alpha: 0.5,
  s: 0.3,
  sf: 0.2,
  delta: 0.04,
  kR0: 1,
  T: 100,
};
type P = typeof DEF;

export const params = (p: P): ParamsVentura => ({
  alpha: p.alpha,
  s: p.s,
  sf: p.sf,
  delta: p.delta,
});

/** Sendas con términos de intercambio fijos en pf₀ = k_R(0)^α: dos economías AK que divergen. */
export function sendaFija(q: ParamsVentura, kR0: number, T: number, puntos = 201) {
  const e = enEstado(q, kR0);
  return Array.from({ length: puntos }, (_, i) => {
    const t = (i * T) / (puntos - 1);
    return {
      ...e,
      t,
      lnK: Math.log(kR0) + e.g * t,
      lnKf: e.gf * t,
      kR: kR0 * Math.exp((e.g - e.gf) * t),
    };
  });
}

export function calcular(p: P): Simulacion {
  const q = params(p);
  let ss: ReturnType<typeof estadoEstacionario>;
  try {
    validar(q);
    if (!(p.kR0 > 0 && p.kR0 <= 100))
      throw new ErrorParametro('El capital relativo inicial debe estar entre 0 y 100.');
    if (!(p.T >= 1 && p.T <= 1000))
      throw new ErrorParametro('El horizonte debe estar entre 1 y 1000 períodos.');
    ss = estadoEstacionario(q);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const fijos = p.terminos === 'fijos';
  const senda = fijos ? sendaFija(q, p.kR0, p.T) : trayectoria(q, p.kR0, p.T);
  const ts = senda.map((x) => x.t);
  const ini = senda[0];
  const fin = senda[senda.length - 1];

  // ---------------- Panel A: A(pf) y A_f(pf)
  const pfs = [ini.pf, fin.pf, ss.pf];
  const pmax = Math.max(...pfs) * 2;
  const pmin = Math.min(...pfs) / 2;
  const ps = linspace(pmin, pmax, 160);
  const A = ps.map((pf) => productividadAbierta(q.alpha, pf));
  // El extranjero ve el precio relativo inverso: A_f(pf) = A(1/pf).
  const Af = ps.map((pf) => productividadAbierta(q.alpha, 1 / pf));
  const amax = Math.max(...[ini.A, ini.Af, ss.A, ss.Af]) * 1.8;
  const PRO: Panel = {
    id: '',
    titulo: 'A · Productividad del capital según los términos de intercambio',
    tituloX: 'Precio relativo del intermedio extranjero p_f',
    tituloY: 'Producto por unidad de capital Y/K',
    rangoX: [pmin, pmax],
    rangoY: [0, amax],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const gs = senda.flatMap((x) => [x.g, x.gf]);
  const glo = Math.min(...gs, 0);
  const ghi = Math.max(...gs, 0.01);
  const TAS: Panel = {
    id: '2',
    titulo: 'B · Tasas de crecimiento del capital',
    tituloX: 'Tiempo t',
    tituloY: 'g',
    rangoX: [0, p.T],
    rangoY: [glo - 0.1 * (ghi - glo), ghi + 0.1 * (ghi - glo)],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const lns = senda.flatMap((x) => [x.lnK, x.lnKf]);
  const llo = Math.min(...lns);
  const lhi = Math.max(...lns);
  const LN: Panel = {
    id: '3',
    titulo: 'C · ln K de los dos países',
    tituloX: 'Tiempo t',
    tituloY: 'ln K',
    rangoX: [0, p.T],
    rangoY: [llo - 0.1 * (lhi - llo + 0.1), lhi + 0.1 * (lhi - llo + 0.1)],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [PRO, TAS, LN], 1150);

  const recorta = (v: number) => (v <= amax * 1.5 ? v : null);
  curvaP(
    fig,
    PRO,
    ps,
    A.map(recorta),
    'Doméstico: A(p_f) = B·p_f^(−(1−α)/(2α))',
    AZUL,
    'final',
    'A',
  );
  curvaP(fig, PRO, ps, Af.map(recorta), 'Extranjero: A_f(p_f)', VERDE, 'final', 'A_f');
  if (!fijos) {
    equilibrioP(fig, PRO, ini.pf, ini.A, 'Doméstico en t = 0', 'A₀', ROJO, { decX: 3, decY: 4 });
    equilibrioP(fig, PRO, ss.pf, ss.A, 'Doméstico a largo plazo', 'A*', DORADO, {
      decX: 3,
      decY: 4,
      simbolo: 'star',
    });
    equilibrioP(fig, PRO, ss.pf, ss.Af, 'Extranjero a largo plazo', 'A_f*', DORADO, {
      decX: 3,
      decY: 4,
      simbolo: 'star',
      lecturas: false,
    });
  } else
    equilibrioP(fig, PRO, ini.pf, ini.A, 'Términos de intercambio fijos', 'p_f₀', DORADO, {
      decX: 3,
      decY: 4,
      simbolo: 'star',
    });

  curvaP(
    fig,
    TAS,
    ts,
    senda.map((x) => x.g),
    'Doméstico g',
    AZUL,
    'final',
    'g',
  );
  curvaP(
    fig,
    TAS,
    ts,
    senda.map((x) => x.gf),
    'Extranjero g_f',
    VERDE,
    'final',
    'g_f',
  );
  if (!fijos)
    curvaP(
      fig,
      TAS,
      [0, p.T],
      [ss.gMundial, ss.gMundial],
      'Crecimiento mundial g*',
      DORADO,
      'final',
      'g*',
    );

  curvaP(
    fig,
    LN,
    ts,
    senda.map((x) => x.lnK),
    'Doméstico ln K',
    AZUL,
    'final',
    'ln K',
  );
  curvaP(
    fig,
    LN,
    ts,
    senda.map((x) => x.lnKf),
    'Extranjero ln K_f',
    VERDE,
    'final',
    'ln K_f',
  );

  const lecturas = fijos
    ? [
        texto(
          `Con p_f fijo cada país es una economía AK: el doméstico crece a ${pct(ini.g)} y el extranjero a ${pct(ini.gf)} para siempre. Las sendas de ln K divergen sin límite.`,
          'pequeno texto-suave',
        ),
        texto(
          'Este es el mundo que el modelo descarta: si los precios no reaccionan, los países que más ahorran se alejan indefinidamente de los demás.',
          'pequeno texto-suave',
        ),
      ]
    : [
        texto(
          `El país que más ahorra acumula más capital y produce más de su intermedio, cuyo precio relativo cae (p_f = k_R^α sube). Sus términos de intercambio empeoran y el rendimiento de su capital baja: la tecnología es AK en cada país, pero el comercio crea rendimientos decrecientes a escala nacional.`,
          'pequeno texto-suave',
        ),
        texto(
          `Resultado: ambos países crecen a largo plazo a g* = B·√(s·s_f) − δ = ${pct(ss.gMundial)} y el capital relativo converge a k_R* = (s/s_f)^(1/(1−α)) = ${fmt(ss.kR, 3)}. Las diferencias de ahorro dan diferencias de nivel, no de crecimiento. Vida media de la brecha: ${fmt(ss.vidaMedia, 1)} períodos.`,
          'pequeno texto-suave',
        ),
      ];
  return {
    fig,
    panel: [
      resultados([
        lectura(
          fijos ? 'Términos de intercambio fijos' : 'Equilibrio mundial',
          tabla(
            [
              ['Términos de intercambio p_f', ini.pf, fijos ? ini.pf : ss.pf],
              ['Capital relativo k_R = K/K_f', ini.kR, fijos ? fin.kR : ss.kR],
              ['Crecimiento doméstico g', ini.g, fijos ? fin.g : ss.gMundial],
              ['Crecimiento extranjero g_f', ini.gf, fijos ? fin.gf : ss.gMundial],
            ],
            ['', 'En t = 0', fijos ? `En t = ${fmt(p.T, 0)}` : 'Largo plazo'],
          ),
          tabla([['B = ((1 − α)/2)^((1−α)/α)', constanteB(q.alpha)]]),
        ),
        lectura(
          'Lectura',
          ...lecturas,
          refAH(
            'sección 2.5 (AK en economía abierta: términos de intercambio y convergencia de las tasas de crecimiento; Acemoglu y Ventura, 2002).',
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
    param: 'terminos',
    opciones: [
      {
        valor: 'endogenos',
        titulo: 'Dos países: términos de intercambio de equilibrio',
        resumen:
          'p_f equilibra el comercio y se mueve con el capital relativo: ambos países terminan creciendo igual.',
      },
      {
        valor: 'fijos',
        titulo: 'Términos de intercambio fijos',
        resumen: 'Si p_f no reaccionara, cada país sería AK puro y sus capitales divergirían.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Tecnología: Y = K^α·(X^½·X_f^½)^(1−α)',
      controles: [
        {
          id: 'alpha',
          etiqueta: 'Participación del capital α',
          tipo: 'slider',
          min: 0.2,
          max: 0.8,
          paso: 0.05,
        },
        { id: 'delta', etiqueta: 'Depreciación δ', tipo: 'slider', min: 0, max: 0.1, paso: 0.005 },
      ],
    },
    {
      titulo: 'Ahorro de cada país',
      controles: [
        {
          id: 's',
          etiqueta: 'Ahorro doméstico s',
          tipo: 'slider',
          min: 0.05,
          max: 0.5,
          paso: 0.01,
        },
        {
          id: 'sf',
          etiqueta: 'Ahorro extranjero s_f',
          tipo: 'slider',
          min: 0.05,
          max: 0.5,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Punto de partida y horizonte',
      controles: [
        {
          id: 'kR0',
          etiqueta: 'Capital relativo inicial k_R(0) = K/K_f',
          tipo: 'slider',
          min: 0.2,
          max: 5,
          paso: 0.1,
        },
        { id: 'T', etiqueta: 'Horizonte T', tipo: 'slider', min: 20, max: 200, paso: 10 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
