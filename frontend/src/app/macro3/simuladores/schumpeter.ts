/**
 * Macro 3 · Modelo schumpeteriano de escaleras de calidad (Aghion y Howitt, 2009, cap. 4).
 * Panel A: arbitraje de la investigación; panel B: senda aleatoria de ln A; panel C: crecimiento y
 * competencia (χ).
 */
import { Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  SUAVE,
  MORADO,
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
  ParamsSchumpeter,
  ResSchumpeter,
  beneficioMarginal,
  resolver,
  simular,
} from '../modelos/schumpeter';
import { Panel, curvaP, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { pct, refAH } from './_comun';

const SIM_ID = 'm3-schumpeter';
/** Sectores que se promedian en el planteamiento «muchos» (aproxima el continuo de A&H 4.3). */
export const SECTORES = 200;
// π = (1 − α)·α^((1+α)/(1−α)) = 0.0625, n = (σλπL)² = 0.0244, μ = λ·√n = 0.078 y g = μ(γ − 1) = 1.95 %.
const DEF = {
  sectores: 'uno' as string,
  alpha: 0.5,
  sigma: 0.5,
  lambda: 0.5,
  L: 10,
  gamma: 1.25,
  chi: 3,
  semilla: 1,
  T: 100,
};
type P = typeof DEF;

export const params = (p: P): ParamsSchumpeter => ({
  alpha: p.alpha,
  sigma: p.sigma,
  lambda: p.lambda,
  L: p.L,
  gamma: p.gamma,
  chi: p.chi,
});

export function calcular(p: P): Simulacion {
  const q = params(p);
  let r: ResSchumpeter;
  try {
    r = resolver(q);
    if (!(p.T >= 1 && p.T <= 1000))
      throw new ErrorParametro('El horizonte debe estar entre 1 y 1000 períodos.');
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const muchos = p.sectores === 'muchos';
  const T = Math.round(p.T);

  // ---------------- Panel A: arbitraje en n
  const nmax = r.n * 3;
  const ns = linspace(nmax / 200, nmax, 120);
  const ARB: Panel = {
    id: '',
    titulo: 'A · Arbitraje de la investigación: beneficio marginal = costo',
    tituloX: 'Investigación ajustada por productividad n = R/A*',
    tituloY: 'Beneficio marginal de investigar',
    rangoX: [0, nmax],
    rangoY: [0, 3],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };

  // ---------------- Panel B: ln A(t)
  const sim = simular(q, T, p.semilla, muchos ? SECTORES : 1, muchos ? 3 : 0);
  const ts = Array.from({ length: T + 1 }, (_, t) => t);
  const esperado = ts.map((t) => t * Math.log(1 + r.g));
  const todos = [...sim.lnA, ...esperado, ...sim.individuales.flat()];
  const hi = Math.max(...todos, 0.1);
  const LN: Panel = {
    id: '2',
    titulo: muchos
      ? `B · ln A(t): promedio de ${SECTORES} sectores y tres sectores sueltos`
      : 'B · ln A(t) de un sector: saltos al azar',
    tituloX: 'Período t',
    tituloY: 'ln A',
    rangoX: [0, T],
    rangoY: [-0.05 * hi, hi * 1.08],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };

  // ---------------- Panel C: g según χ
  const chiMax = Math.max(4, (1.5 / q.alpha) * 1.05, q.chi * 1.1);
  const chis = linspace(1.01, chiMax, 120);
  const gChi = chis.map((chi) => {
    try {
      return resolver({ ...q, chi }).g;
    } catch (e) {
      if (e instanceof ErrorParametro) return null;
      throw e;
    }
  });
  const gv = gChi.filter((v): v is number => v !== null);
  const COM: Panel = {
    id: '3',
    titulo: 'C · Competencia y crecimiento: g según χ',
    tituloX: 'Costo de la franja competitiva χ (menos competencia →)',
    tituloY: 'g = μ(γ − 1)',
    rangoX: [1, chiMax],
    rangoY: [0, Math.max(...gv, r.g, 0.01) * 1.15],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [ARB, LN, COM], 1150);

  curvaP(
    fig,
    ARB,
    ns,
    ns.map((n) => {
      const v = beneficioMarginal(q, n);
      return v <= 6 ? v : null;
    }),
    'Beneficio marginal σλn^(σ−1)·π·L',
    VERDE,
    'final',
    'beneficio',
  );
  curvaP(
    fig,
    ARB,
    [0, nmax],
    [1, 1],
    'Costo marginal (1 unidad de bien final)',
    ROJO,
    'final',
    'costo',
  );
  equilibrioP(fig, ARB, r.n, 1, 'Investigación de equilibrio', 'n*', DORADO, { decX: 4, decY: 2 });

  curvaP(fig, LN, ts, esperado, 'Crecimiento esperado t·ln(1 + g)', NARANJA, 'final', 'esperado');
  const colores = [SUAVE, MORADO, VERDE];
  sim.individuales.forEach((s, i) =>
    curvaP(fig, LN, ts, s, `Sector ${i + 1}`, colores[i % colores.length], 'inicial'),
  );
  fig.data.push({
    type: 'scatter',
    x: ts,
    y: sim.lnA,
    xaxis: 'x2',
    yaxis: 'y2',
    mode: 'lines',
    line: { color: AZUL, width: 3, shape: muchos ? 'linear' : 'hv' },
    name: muchos ? 'ln A promedio' : 'ln A del sector',
  });

  curvaP(fig, COM, chis, gChi, 'g según χ', AZUL, 'final', 'g');
  curvaP(
    fig,
    COM,
    [1 / q.alpha, 1 / q.alpha],
    [0, COM.rangoY[1]],
    'Umbral drástico χ = 1/α',
    SUAVE,
    'inicial',
  );
  equilibrioP(fig, COM, q.chi, r.g, 'Economía actual', 'χ', DORADO, { decX: 2, decY: 4 });

  const frecuencia = sim.innovaciones / (T * (muchos ? SECTORES : 1));
  const gObs = T > 0 ? sim.lnA[T] / T : 0;
  return {
    fig,
    panel: [
      resultados([
        lectura(
          'Equilibrio',
          tabla([
            ['Beneficio por unidad de trabajo efectivo π', r.pi],
            ['Investigación n*', r.n],
            ['Probabilidad de innovar μ', r.mu],
            ['Crecimiento esperado g = μ(γ − 1)', r.g],
            ['Precio del monopolista', r.precio],
          ]),
          tabla([
            ['Frecuencia simulada de innovaciones', frecuencia],
            ['Crecimiento simulado ln A(T)/T', gObs],
          ]),
        ),
        lectura(
          'Lectura',
          texto(
            r.drastica
              ? `Innovación drástica (χ = ${fmt(q.chi, 2)} ≥ 1/α = ${fmt(1 / q.alpha, 2)}): la franja competitiva no limita al monopolista, que cobra 1/α. Más competencia no cambia nada hasta cruzar el umbral.`
              : `Innovación no drástica (χ = ${fmt(q.chi, 2)} < 1/α): la franja obliga a cobrar χ. Más competencia (χ menor) reduce las rentas del innovador, la investigación y el crecimiento: efecto Schumpeter.`,
            'pequeno texto-suave',
          ),
          texto(
            muchos
              ? `Con muchos sectores los saltos se promedian: ln A crece casi en línea recta a ${pct(Math.log(1 + r.g))} por período, aunque cada sector avanza a saltos.`
              : `Un sector crece a saltos: cada período innova con probabilidad μ = ${fmt(r.mu, 3)} y su productividad se multiplica por γ = ${fmt(q.gamma, 2)}. Cambia la semilla para ver otra historia.`,
            'pequeno texto-suave',
          ),
          texto(
            'Destrucción creativa: cada innovación reemplaza al monopolista anterior, cuyas rentas desaparecen. Por eso la tasa de interés no aparece en el arbitraje de este modelo de un período: el innovador solo cobra mientras dura su ventaja.',
            'pequeno texto-suave',
          ),
          refAH(
            'cap. 4 (modelo schumpeteriano básico, 4.1–4.3: arbitraje, competencia y muchos sectores); Sala-i-Martin (2000), cap. 9.10 (escaleras de calidad).',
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
    param: 'sectores',
    opciones: [
      {
        valor: 'uno',
        titulo: 'Un sector: innovaciones al azar',
        resumen:
          'Cada período se innova con probabilidad μ; la productividad sube a saltos de tamaño γ.',
      },
      {
        valor: 'muchos',
        titulo: 'Muchos sectores: crecimiento promedio',
        resumen: `Promedio de ${SECTORES} sectores independientes: la ley de los grandes números suaviza los saltos.`,
      },
    ],
  },
  grupos: [
    {
      titulo: 'Innovación',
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
      titulo: 'Producción y competencia',
      controles: [
        {
          id: 'alpha',
          etiqueta: 'Elasticidad del intermedio α',
          tipo: 'slider',
          min: 0.2,
          max: 0.8,
          paso: 0.05,
        },
        { id: 'L', etiqueta: 'Población L', tipo: 'slider', min: 1, max: 20, paso: 1 },
        {
          id: 'chi',
          etiqueta: 'Costo de la franja competitiva χ (protección de la propiedad)',
          tipo: 'slider',
          min: 1.05,
          max: 4,
          paso: 0.05,
        },
      ],
    },
    {
      titulo: 'Simulación',
      controles: [
        { id: 'semilla', etiqueta: 'Semilla del azar', tipo: 'slider', min: 1, max: 50, paso: 1 },
        { id: 'T', etiqueta: 'Períodos T', tipo: 'slider', min: 20, max: 200, paso: 10 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
