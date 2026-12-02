import { Bloque, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  MORADO,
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
  ParamsAK,
  estadoEstacionario,
  gammaAK,
  productoMedio,
  tasaCapital,
  trayectoria,
} from '../modelos/ak';
import { Panel, curvaP, ejeX, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { pct, refSala } from './_comun';

const SIM_ID = 'm3-ak';
// AK: s·A = 0.2·0.5 = 0.10 frente a δ + n = 0.06 ⇒ γ = 4 % para siempre. País 2: s = 0.15 ⇒ γ = 1.5 %.
const DEF = {
  tecnologia: 'ak' as string,
  A: 0.5,
  s: 0.2,
  delta: 0.05,
  n: 0.01,
  B: 1,
  alpha: 0.5,
  s2: 0.15,
  /** Capital inicial del país 2 relativo al país 1 (k₀¹ = 1). */
  k02: 0.25,
  T: 60,
};
type P = typeof DEF;

export const pais = (p: P, cual: 1 | 2): ParamsAK => ({
  A: p.A,
  s: cual === 1 ? p.s : p.s2,
  delta: p.delta,
  n: p.n,
  B: p.tecnologia === 'sobelow' ? p.B : 0,
  alpha: p.alpha,
});

export function calcular(p: P): Simulacion {
  const p1 = pais(p, 1);
  const p2 = pais(p, 2);
  let ks1: number | null;
  let ks2: number | null;
  try {
    ks1 = estadoEstacionario(p1);
    ks2 = estadoEstacionario(p2);
    if (!(p.k02 > 0) || !Number.isFinite(p.k02))
      throw new ErrorParametro('El capital inicial del país 2 debe ser positivo.');
    if (!(p.T > 0) || !Number.isFinite(p.T))
      throw new ErrorParametro('El horizonte T debe ser positivo.');
    // Con crecimiento exponencial, γ·T muy grande desborda el producto: se avisa en vez de dibujar infinitos.
    if (Math.max(Math.abs(gammaAK(p1)), Math.abs(gammaAK(p2))) * p.T > 300)
      throw new ErrorParametro(
        'La tasa de crecimiento es tan alta que el producto se desborda en el horizonte: baja A, s o T.',
      );
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
  const sob = p.tecnologia === 'sobelow';
  const t1 = trayectoria(p1, 1, p.T);
  const t2 = trayectoria(p2, p.k02, p.T);
  const g1 = gammaAK(p1);
  const g2 = gammaAK(p2);
  const rep = p.delta + p.n;

  const kmax = Math.max(4, ...(ks1 ? [ks1 * 1.6] : []), ...(ks2 ? [ks2 * 1.6] : []));
  const ks = linspace(kmax / 400, kmax, 200);
  const ytop = Math.max(p.s, p.s2) * (sob ? productoMedio(p1, 0.3) : p.A) * 1.25;
  const yMax = Math.max(ytop, rep * 1.6, 0.02);
  const DIA: Panel = {
    id: '',
    titulo: sob
      ? 'A · Curva de ahorro s·(A + B·k^(α−1)) frente a δ + n'
      : 'A · Curva de ahorro s·A frente a δ + n',
    tituloX: 'Capital por trabajador k',
    tituloY: 'Tasa (por período)',
    rangoX: [0, kmax],
    rangoY: [0, yMax],
    dominio: { x: [0, 0.46], y: [0, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const lns = [...t1, ...t2].map((q) => q.lnY);
  const lo = Math.min(...lns);
  const hi = Math.max(...lns);
  const LN: Panel = {
    id: '2',
    titulo: 'B · ln y(t): país 1 frente a país 2',
    tituloX: '',
    tituloY: 'ln (Y/L)',
    rangoX: [0, p.T],
    rangoY: [lo - 0.1 * (hi - lo + 0.1), hi + 0.1 * (hi - lo + 0.1)],
    dominio: { x: [0.56, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const gs = [...t1, ...t2].map((q) => q.gy);
  const glo = Math.min(...gs, 0);
  const ghi = Math.max(...gs, 0.01);
  const TAS: Panel = {
    id: '3',
    titulo: 'C · Tasa de crecimiento γ_y(t)',
    tituloX: 'Tiempo t',
    tituloY: 'γ_y',
    rangoX: [0, p.T],
    rangoY: [glo - 0.1 * (ghi - glo), ghi + 0.1 * (ghi - glo)],
    dominio: { x: [0.56, 1], y: [0, 0.44] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  LN.enlaceX = ejeX(TAS);
  const fig = figuraPaneles(SIM_ID, [DIA, LN, TAS], 1150);
  fig.layout.xaxis2.showticklabels = false;

  const curvaAh = (q: ParamsAK) =>
    ks.map((k) => {
      const v = q.s * productoMedio(q, k);
      return v <= yMax * 1.5 ? v : null;
    });
  curvaP(fig, DIA, ks, curvaAh(p1), 'Curva de ahorro del país 1', VERDE, 'final', 'país 1');
  if (p.s2 !== p.s)
    curvaP(fig, DIA, ks, curvaAh(p2), 'Curva de ahorro del país 2', MORADO, 'final', 'país 2');
  curvaP(fig, DIA, [0, kmax], [rep, rep], 'Curva de depreciación δ + n', ROJO, 'final', 'δ + n');
  if (sob)
    curvaP(
      fig,
      DIA,
      [0, kmax],
      [p.s * p.A, p.s * p.A],
      'Asíntota s·A (país 1)',
      VERDE,
      'intermedio',
    );
  // Tasa de crecimiento en el punto de partida de cada país (distancia vertical).
  const barra = (k: number, q: ParamsAK, color: string, nombre: string) => {
    const v = q.s * productoMedio(q, k);
    if (k > kmax || v > yMax * 1.5) return;
    fig.data.push({
      type: 'scatter',
      x: [k, k],
      y: [rep, v],
      xaxis: 'x',
      yaxis: 'y',
      mode: 'lines+markers',
      name: `${nombre}: γ_k(k₀) = ${fmt(tasaCapital(q, k), 4)}`,
      line: { color, width: 4 },
      marker: { size: 6, color },
      hovertemplate: `${nombre}: γ_k = ${fmt(tasaCapital(q, k), 4)}<extra></extra>`,
    });
  };
  barra(1, p1, AZUL, 'País 1');
  barra(p.k02, p2, MORADO, 'País 2');
  if (ks1 && ks1 <= kmax)
    equilibrioP(fig, DIA, ks1, rep, 'Estado estacionario del país 1', 'k*₁', DORADO, {
      lecturas: false,
      decX: 3,
      decY: 4,
    });
  if (ks2 && ks2 <= kmax && p.s2 !== p.s)
    equilibrioP(fig, DIA, ks2, rep, 'Estado estacionario del país 2', 'k*₂', MORADO, {
      lecturas: false,
      decX: 3,
      decY: 4,
    });

  const ts = t1.map((q) => q.t);
  curvaP(
    fig,
    LN,
    ts,
    t1.map((q) => q.lnY),
    'ln y del país 1',
    AZUL,
    'final',
    'país 1',
  );
  curvaP(
    fig,
    LN,
    ts,
    t2.map((q) => q.lnY),
    'ln y del país 2',
    MORADO,
    'final',
    'país 2',
  );
  curvaP(
    fig,
    TAS,
    ts,
    t1.map((q) => q.gy),
    'γ_y del país 1',
    AZUL,
    'final',
    'país 1',
  );
  curvaP(
    fig,
    TAS,
    ts,
    t2.map((q) => q.gy),
    'γ_y del país 2',
    MORADO,
    'final',
    'país 2',
  );
  curvaP(
    fig,
    TAS,
    [0, p.T],
    [g1, g1],
    'Largo plazo s·A − (δ + n) del país 1',
    DORADO,
    'intermedio',
  );

  const brecha0 = t1[0].lnY - t2[0].lnY;
  const brechaT = t1[t1.length - 1].lnY - t2[t2.length - 1].lnY;
  const lecturas: Bloque[] = [];
  if (!sob) {
    lecturas.push(
      texto(
        `AK: la curva de ahorro es horizontal (el producto medio del capital no cae), así que la tasa de crecimiento es la misma con cualquier k: no hay transición. ` +
          (g1 > 0
            ? `El país 1 crece a ${pct(g1)} para siempre.`
            : `Con s·A ≤ δ + n la economía se contrae a ${pct(g1)}.`),
        'pequeno texto-suave',
      ),
      texto(
        p.s2 === p.s
          ? `Con la misma tasa de ahorro los dos países crecen igual: la brecha de ln y se mantiene en ${fmt(brecha0, 3)} (no hay convergencia absoluta ni condicional).`
          : `Con distinto ahorro la brecha pasa de ${fmt(brecha0, 3)} a ${fmt(brechaT, 3)} en ${fmt(p.T, 0)} períodos: el AK predice divergencia.`,
        'pequeno texto-suave',
      ),
    );
  } else {
    lecturas.push(
      texto(
        g1 > 0
          ? `Sobelow: la curva de ahorro baja pero se acerca a s·A = ${fmt(p.s * p.A, 3)} > δ + n = ${fmt(rep, 3)}; el crecimiento nunca se detiene y tiende a ${pct(g1)}.`
          : `Sobelow con s·A ≤ δ + n: la curva corta a δ + n en k* = ${fmt(ks1 ?? NaN, 3)} y la economía se comporta como Solow.`,
        'pequeno texto-suave',
      ),
      texto(
        `Hay transición: el país pobre (k₀ = ${fmt(p.k02, 2)}) arranca con γ_y = ${pct(t2[0].gy)} frente a ${pct(t1[0].gy)} del rico. ` +
          `La brecha de ln y pasa de ${fmt(brecha0, 3)} a ${fmt(brechaT, 3)}.`,
        'pequeno texto-suave',
      ),
    );
  }
  return {
    fig,
    panel: [
      resultados([
        lectura(
          'Tasas de crecimiento',
          tabla(
            [
              ['Tasa de ahorro s', p.s, p.s2],
              ['Capital inicial k₀', 1, p.k02],
              ['γ_y inicial', t1[0].gy, t2[0].gy],
              [`γ_y en t = ${fmt(p.T, 0)}`, t1[t1.length - 1].gy, t2[t2.length - 1].gy],
              ['Largo plazo s·A − (δ + n)', g1, g2],
            ],
            ['', 'País 1', 'País 2'],
          ),
        ),
        lectura(
          'Lectura',
          ...lecturas,
          refSala(
            'cap. 2.1 (tecnología AK) y 2.4 (función de producción «Sobelow»); Aghion y Howitt (2009), secciones 2.1–2.2 (Harrod-Domar).',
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
    param: 'tecnologia',
    opciones: [
      {
        valor: 'ak',
        titulo: 'AK puro: y = A·k',
        resumen:
          'Rendimientos constantes del capital: crecimiento sin transición y divergencia entre países.',
      },
      {
        valor: 'sobelow',
        titulo: '«Sobelow»: y = A·k + B·kᵅ',
        resumen:
          'Rendimientos decrecientes que no se agotan: hay transición y convergencia condicional, pero el crecimiento de largo plazo es endógeno.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Tecnología',
      controles: [
        {
          id: 'A',
          etiqueta: 'Productividad del capital A',
          tipo: 'slider',
          min: 0.1,
          max: 1,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Parte neoclásica B·kᵅ',
      visibleSi: (p) => p['tecnologia'] === 'sobelow',
      controles: [
        {
          id: 'B',
          etiqueta: 'Peso de la parte neoclásica B',
          tipo: 'slider',
          min: 0,
          max: 3,
          paso: 0.05,
        },
        {
          id: 'alpha',
          etiqueta: 'Participación del capital α',
          tipo: 'slider',
          min: 0.1,
          max: 0.9,
          paso: 0.05,
        },
      ],
    },
    {
      titulo: 'Ahorro y depreciación',
      controles: [
        {
          id: 's',
          etiqueta: 'Tasa de ahorro del país 1, s',
          tipo: 'slider',
          min: 0.02,
          max: 0.6,
          paso: 0.01,
        },
        { id: 'delta', etiqueta: 'Depreciación δ', tipo: 'slider', min: 0, max: 0.15, paso: 0.005 },
        {
          id: 'n',
          etiqueta: 'Crecimiento de la población n',
          tipo: 'slider',
          min: 0,
          max: 0.05,
          paso: 0.005,
        },
      ],
    },
    {
      titulo: 'País 2 (comparación)',
      controles: [
        {
          id: 's2',
          etiqueta: 'Tasa de ahorro del país 2',
          tipo: 'slider',
          min: 0.02,
          max: 0.6,
          paso: 0.01,
        },
        {
          id: 'k02',
          etiqueta: 'Capital inicial del país 2 (país 1: k₀ = 1)',
          tipo: 'slider',
          min: 0.05,
          max: 3,
          paso: 0.05,
        },
        { id: 'T', etiqueta: 'Horizonte T', tipo: 'slider', min: 10, max: 150, paso: 5 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
