import { Bloque, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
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
  ParamsFrankel,
  ParamsRomer,
  ResRomer,
  capitalEnF,
  capitalEstacionario,
  caso,
  resolverRomer,
  retornosSociales,
  tasaCapitalF,
} from '../modelos/romer86';
import { Panel, curvaP, ejeX, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { pct, refSala } from './_comun';

const SIM_ID = 'm3-romer86';
// Frankel: s·A = 0.1, δ = 0.05, α + η = 1 ⇒ g = 5 %. Romer: A·L^{1−α} = 0.15 ⇒ γ = 1 % (mercado) y 5.5 % (planificador).
const DEF = {
  enfoque: 'romer' as string,
  A: 0.15,
  alpha: 0.4,
  // Frankel
  Af: 0.5,
  eta: 0.6,
  s: 0.2,
  delta: 0.02,
  deltaF: 0.05,
  K0: 1,
  // Romer
  L: 1,
  rho: 0.02,
  theta: 2,
  sigma: 0,
};
type P = typeof DEF;
const T = 60;

export const frankel = (p: P): ParamsFrankel => ({
  A: p.Af,
  alpha: p.alpha,
  eta: p.eta,
  s: p.s,
  delta: p.deltaF,
});
export const romer = (p: P): ParamsRomer => ({
  A: p.A,
  alpha: p.alpha,
  L: p.L,
  delta: p.delta,
  rho: p.rho,
  theta: p.theta,
  sigma: p.sigma,
});

const LIMITE_LN = 12;

/** Trayectoria de Frankel con los tramos explosivos recortados (null fuera de la vista). */
export function sendaFrankel(
  q: ParamsFrankel,
  K0: number,
  puntos = 121,
): { t: number; lnK: number | null; g: number | null }[] {
  const out: { t: number; lnK: number | null; g: number | null }[] = [];
  for (let i = 0; i < puntos; i++) {
    const t = (T * i) / (puntos - 1);
    const K = capitalEnF(q, K0, t);
    const ok = Number.isFinite(K) && K > 0 && Math.abs(Math.log(K)) <= LIMITE_LN;
    out.push({ t, lnK: ok ? Math.log(K) : null, g: ok ? tasaCapitalF(q, K) : null });
  }
  return out;
}

function calcularFrankel(p: P): Simulacion {
  const q = frankel(p);
  let Ks: number | null;
  try {
    Ks = capitalEstacionario(q);
    if (!(p.K0 > 0) || !Number.isFinite(p.K0)) throw new ErrorParametro('K₀ debe ser positivo.');
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const c = caso(q);
  const KsVis = Ks !== null && Number.isFinite(Ks) && Ks < 1e4 ? Ks : null;
  const kmax = Math.max(4, p.K0 * 2, KsVis ? KsVis * 1.6 : 0);
  const Ks_ = linspace(kmax / 400, kmax, 220);
  const rango = Math.max(q.delta * 3, 0.05);
  const DIA: Panel = {
    id: '',
    titulo: 'A · Tasa de crecimiento: g_K = s·A·K^(α+η−1) − δ',
    tituloX: 'Capital agregado K',
    tituloY: 'Tasa (por período)',
    rangoX: [0, kmax],
    rangoY: [0, rango],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const senda = sendaFrankel(q, p.K0);
  const lns = senda.map((x) => x.lnK).filter((v): v is number => v !== null);
  const lo = Math.min(...lns, 0);
  const hi = Math.max(...lns, 0.5);
  const LN: Panel = {
    id: '2',
    titulo: 'B · ln K(t)',
    tituloX: '',
    tituloY: 'ln K',
    rangoX: [0, T],
    rangoY: [lo - 0.1 * (hi - lo), hi + 0.1 * (hi - lo)],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const gs = senda.map((x) => x.g).filter((v): v is number => v !== null);
  const glo = Math.min(...gs, -0.01);
  const ghi = Math.min(Math.max(...gs, 0.02), 1);
  const TAS: Panel = {
    id: '3',
    titulo: 'C · g_K(t)',
    tituloX: 'Tiempo t',
    tituloY: 'g_K',
    rangoX: [0, T],
    rangoY: [glo - 0.1 * (ghi - glo), ghi + 0.1 * (ghi - glo)],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  LN.enlaceX = ejeX(TAS);
  const fig = figuraPaneles(SIM_ID, [DIA, LN, TAS], 1150);
  fig.layout.xaxis2.showticklabels = false;

  curvaP(
    fig,
    DIA,
    Ks_,
    Ks_.map((K) => {
      const v = q.s * q.A * Math.pow(K, q.alpha + q.eta - 1);
      return v <= rango * 1.5 ? v : null;
    }),
    'Curva de ahorro s·A·K^(α+η−1)',
    VERDE,
    'final',
    `α+η = ${fmt(retornosSociales(q), 2)}`,
  );
  curvaP(fig, DIA, [0, kmax], [q.delta, q.delta], 'Depreciación δ', ROJO, 'final', 'δ');
  if (KsVis)
    equilibrioP(
      fig,
      DIA,
      KsVis,
      q.delta,
      c === 'decrecientes' ? 'K* estable' : 'K* inestable',
      c === 'decrecientes' ? 'K*' : 'K* (inestable)',
      DORADO,
      {
        decX: 3,
        decY: 3,
        simbolo: c === 'decrecientes' ? 'diamond' : 'diamond-open',
        lecturas: false,
      },
    );
  const v0 = q.s * q.A * Math.pow(p.K0, q.alpha + q.eta - 1);
  if (p.K0 <= kmax && v0 <= rango * 1.5)
    fig.data.push({
      type: 'scatter',
      x: [p.K0, p.K0],
      y: [q.delta, v0],
      xaxis: 'x',
      yaxis: 'y',
      mode: 'lines+markers',
      name: `g_K en K₀ = ${fmt(tasaCapitalF(q, p.K0), 4)}`,
      line: { color: MORADO, width: 4 },
      marker: { size: 6, color: MORADO },
    });
  curvaP(
    fig,
    LN,
    senda.map((x) => x.t),
    senda.map((x) => x.lnK),
    'ln K(t)',
    AZUL,
    'final',
    'ln K',
  );
  curvaP(
    fig,
    TAS,
    senda.map((x) => x.t),
    senda.map((x) => x.g),
    'g_K(t)',
    AZUL,
    'final',
    'g_K',
  );

  const explicacion: Record<string, string> = {
    decrecientes: `α + η = ${fmt(retornosSociales(q), 2)} < 1: el aprendizaje no compensa los rendimientos decrecientes. La economía converge a K* = ${fmt(Ks ?? NaN, 3)} y el crecimiento se apaga, como en Solow sin progreso técnico.`,
    constantes: `α + η = 1: la externalidad compensa exactamente los rendimientos decrecientes privados y Y = A·K. La tasa es s·A − δ = ${pct(q.s * q.A - q.delta)} para siempre, como en Harrod-Domar pero con pleno empleo y sustitución de factores.`,
    crecientes: `α + η = ${fmt(retornosSociales(q), 2)} > 1: rendimientos sociales crecientes. Si K₀ > K* la tasa de crecimiento aumenta sin cesar (crecimiento explosivo); si K₀ < K* la economía colapsa.`,
  };
  return {
    fig,
    panel: [
      resultados([
        lectura(
          'Externalidad de Frankel',
          tabla([
            ['Rendimientos sociales α + η', retornosSociales(q)],
            ['Capital estacionario K*', Ks ?? '—'],
            ['g_K inicial', tasaCapitalF(q, p.K0)],
          ]),
        ),
        lectura(
          'Lectura',
          texto(explicacion[c], 'pequeno texto-suave'),
          refSala(
            'cap. 2.2 (Romer 1986 con ahorro constante); Aghion y Howitt (2009), sección 2.2 (Frankel, tres casos).',
          ),
        ),
      ]),
    ],
  };
}

function calcularRomer(p: P): Simulacion {
  const q = romer(p);
  let r: ResRomer;
  let r0: ResRomer;
  try {
    r = resolverRomer(q);
    r0 = resolverRomer({ ...q, sigma: 0 });
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const gmin = Math.min(-0.02, r.gMercado, r0.gMercado) - 0.01;
  const gmax = Math.max(r.gPlan, r.gMercado) + 0.03;
  const rmax = Math.max(q.rho + q.theta * gmax, r.rPlan, r.rMercado) * 1.1;
  const EUL: Panel = {
    id: '',
    titulo: 'A · Euler r = ρ + θγ: rendimiento privado frente a social',
    tituloX: 'Tasa de crecimiento γ',
    tituloY: 'Rendimiento del capital r',
    rangoX: [gmin, gmax],
    rangoY: [Math.min(0, r0.rMercado * 1.1), rmax],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const Ls = linspace(0.1, Math.max(3, q.L * 1.3), 80);
  const gm = (L: number) =>
    ((1 + q.sigma) * q.alpha * q.A * Math.pow(L, 1 - q.alpha) - q.delta - q.rho) / q.theta;
  const gp = (L: number) => (q.A * Math.pow(L, 1 - q.alpha) - q.delta - q.rho) / q.theta;
  const valores = Ls.flatMap((L) => [gm(L), gp(L)]);
  const ESC: Panel = {
    id: '2',
    titulo: 'B · Efecto escala: γ crece con la población L',
    tituloX: 'Población (trabajo) L',
    tituloY: 'γ',
    rangoX: [0, Ls[Ls.length - 1]],
    rangoY: [Math.min(...valores, 0) - 0.01, Math.max(...valores) + 0.01],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const ts = Array.from({ length: 61 }, (_, i) => (T * i) / 60);
  const lnPlan = ts.map((t) => r.gPlan * t);
  const lnMerc = ts.map((t) => r.gMercado * t);
  const lnMerc0 = ts.map((t) => r0.gMercado * t);
  const todos = [...lnPlan, ...lnMerc, ...lnMerc0];
  const TRA: Panel = {
    id: '3',
    titulo: 'C · ln y(t): mercado frente a planificador',
    tituloX: 'Tiempo t',
    tituloY: 'ln y − ln y₀',
    rangoX: [0, T],
    rangoY: [Math.min(...todos) - 0.1, Math.max(...todos) + 0.1],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [EUL, ESC, TRA], 1150);

  const gg = [gmin, gmax];
  curvaP(
    fig,
    EUL,
    gg,
    gg.map((g) => q.rho + q.theta * g),
    'Euler r = ρ + θγ',
    AZUL,
    'final',
    'Euler',
  );
  if (q.sigma > 0)
    curvaP(
      fig,
      EUL,
      gg,
      [r0.rMercado, r0.rMercado],
      'Rendimiento privado sin subsidio α·A·L^(1−α) − δ',
      VERDE,
      'inicial',
      'r privado₀',
    );
  curvaP(
    fig,
    EUL,
    gg,
    [r.rMercado, r.rMercado],
    q.sigma > 0
      ? 'Rendimiento privado con subsidio (1+σ)·α·A·L^(1−α) − δ'
      : 'Rendimiento privado α·A·L^(1−α) − δ',
    VERDE,
    'final',
    'r privado',
  );
  curvaP(
    fig,
    EUL,
    gg,
    [r.rPlan, r.rPlan],
    'Rendimiento social A·L^(1−α) − δ',
    NARANJA,
    'final',
    'r social',
  );
  equilibrioP(fig, EUL, r.gPlan, r.rPlan, 'Planificador', 'γ*', NARANJA, {
    decX: 4,
    decY: 4,
    simbolo: 'star',
  });
  equilibrioP(fig, EUL, r.gMercado, r.rMercado, 'Mercado', 'γ', DORADO, {
    decX: 4,
    decY: 4,
    simbolo: 'diamond',
  });

  curvaP(fig, ESC, Ls, Ls.map(gm), 'γ de mercado según L', DORADO, 'final', 'mercado');
  curvaP(fig, ESC, Ls, Ls.map(gp), 'γ del planificador según L', NARANJA, 'final', 'planificador');
  equilibrioP(fig, ESC, q.L, r.gMercado, 'Economía actual (mercado)', 'L', DORADO, {
    decX: 2,
    decY: 4,
    lecturas: false,
  });

  if (q.sigma > 0) curvaP(fig, TRA, ts, lnMerc0, 'Mercado sin subsidio', VERDE, 'inicial');
  curvaP(
    fig,
    TRA,
    ts,
    lnMerc,
    q.sigma > 0 ? 'Mercado con subsidio' : 'Mercado',
    DORADO,
    'final',
    'mercado',
  );
  curvaP(fig, TRA, ts, lnPlan, 'Planificador', NARANJA, 'final', 'planificador');

  const optimo = Math.abs(q.sigma - r.sigmaOpt) < 1e-9;
  const lecturas: Bloque[] = [
    texto(
      `Cada empresa solo cobra la fracción α del producto marginal social del capital (${fmt(r.Asoc, 4)}): ignora que su inversión aumenta el conocimiento de todas. ` +
        `Por eso el mercado crece a ${pct(r.gMercado)} y el planificador a ${pct(r.gPlan)}.`,
      'pequeno texto-suave',
    ),
    texto(
      optimo
        ? `Con σ = (1 − α)/α = ${fmt(r.sigmaOpt, 3)} el rendimiento privado iguala al social: el mercado replica al planificador.`
        : `Un subsidio a la renta del capital σ = (1 − α)/α = ${fmt(r.sigmaOpt, 3)}, financiado con impuestos de suma fija, internaliza la externalidad.`,
      'pequeno texto-suave',
    ),
    texto(
      'Efecto escala: como el conocimiento depende del capital agregado, un país con más trabajadores crece más rápido. La evidencia no lo apoya (Jones, 1995), lo que motiva los modelos de I+D sin efecto escala.',
      'pequeno texto-suave',
    ),
  ];
  return {
    fig,
    panel: [
      resultados([
        lectura(
          'Mercado frente a planificador',
          tabla(
            [
              ['Rendimiento del capital r', r.rMercado, r.rPlan],
              ['Crecimiento γ', r.gMercado, r.gPlan],
              ['Consumo por unidad de capital c/k', r.cKMercado, r.cKPlan],
              ['Tasa de ahorro bruta', r.sMercado, r.sPlan],
            ],
            ['', 'Mercado', 'Planificador'],
          ),
          tabla([['Subsidio óptimo σ* = (1 − α)/α', r.sigmaOpt]]),
        ),
        lectura(
          'Lectura',
          ...lecturas,
          refSala(
            'cap. 7 (aprendizaje por la práctica y desbordamiento del conocimiento; mercado, planificador y política económica).',
          ),
        ),
      ]),
    ],
  };
}

export function calcular(p: P): Simulacion {
  return p.enfoque === 'frankel' ? calcularFrankel(p) : calcularRomer(p);
}

const esFrankel = (p: Params) => p['enfoque'] === 'frankel';

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 640,
  planteamientos: {
    param: 'enfoque',
    opciones: [
      {
        valor: 'romer',
        titulo: 'Romer (1986): hogares que optimizan',
        resumen:
          'Aprendizaje por la práctica con α + η = 1: crecimiento endógeno, mercado ineficiente y efecto escala.',
      },
      {
        valor: 'frankel',
        titulo: 'Frankel (1962): ahorro constante y tres casos',
        resumen:
          'Productividad A = A₀·K^η: según α + η la economía converge, crece a tasa constante o explota.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Capital privado',
      controles: [
        {
          id: 'alpha',
          etiqueta: 'Participación privada del capital α',
          tipo: 'slider',
          min: 0.1,
          max: 0.9,
          paso: 0.05,
        },
      ],
    },
    {
      titulo: 'Externalidad: A = A₀·K^η',
      controles: [
        {
          id: 'eta',
          etiqueta: 'Intensidad de la externalidad η',
          tipo: 'slider',
          min: 0,
          max: 1.2,
          paso: 0.05,
        },
        { id: 'Af', etiqueta: 'Productividad A', tipo: 'slider', min: 0.1, max: 1.5, paso: 0.05 },
      ],
      visibleSi: esFrankel,
    },
    {
      titulo: 'Ahorro y capital inicial',
      visibleSi: esFrankel,
      controles: [
        { id: 's', etiqueta: 'Tasa de ahorro s', tipo: 'slider', min: 0.02, max: 0.6, paso: 0.01 },
        {
          id: 'deltaF',
          etiqueta: 'Depreciación δ',
          tipo: 'slider',
          min: 0,
          max: 0.15,
          paso: 0.005,
        },
        { id: 'K0', etiqueta: 'Capital inicial K₀', tipo: 'slider', min: 0.1, max: 10, paso: 0.1 },
      ],
    },
    {
      titulo: 'Tecnología: y = A·L^(1−α)·k',
      visibleSi: (p) => !esFrankel(p),
      controles: [
        { id: 'A', etiqueta: 'Productividad A', tipo: 'slider', min: 0.05, max: 0.4, paso: 0.005 },
        { id: 'L', etiqueta: 'Población (trabajo) L', tipo: 'slider', min: 0.2, max: 3, paso: 0.1 },
        { id: 'delta', etiqueta: 'Depreciación δ', tipo: 'slider', min: 0, max: 0.1, paso: 0.005 },
      ],
    },
    {
      titulo: 'Preferencias y política',
      visibleSi: (p) => !esFrankel(p),
      controles: [
        {
          id: 'rho',
          etiqueta: 'Tasa de descuento ρ',
          tipo: 'slider',
          min: 0.005,
          max: 0.1,
          paso: 0.005,
        },
        {
          id: 'theta',
          etiqueta: 'Aversión a la desigualdad intertemporal θ',
          tipo: 'slider',
          min: 0.5,
          max: 5,
          paso: 0.1,
        },
        {
          id: 'sigma',
          etiqueta: 'Subsidio a la renta del capital σ',
          tipo: 'slider',
          min: 0,
          max: 3,
          paso: 0.05,
        },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
