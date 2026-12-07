import { Bloque, Params, Simulacion, SimuladorDef } from '../../core/tipos';
import { ErrorParametro } from '../../core/errores';
import { fmt } from '../../core/formato';
import { linspace } from '../../core/numerico';
import {
  AZUL,
  DORADO,
  MORADO,
  ROJO,
  SUAVE,
  VERDE,
  aviso,
  figuraVacia,
  lectura,
  resultados,
  tabla,
  texto,
} from '../../core/tema';
import { Panel, curvaP, equilibrioP, figuraPaneles } from '../../macro2/simuladores/_paneles';
import { disenoSimple, mco } from '../modelos/mco';
import { histograma } from '../modelos/simple';
import { resumen } from '../modelos/multiple';
import {
  PGDAR,
  breuschGodfrey,
  cochraneOrcutt,
  cuantil,
  durbinWatson,
  dwNula,
  montecarloAR,
  muestraAR,
  rhoResiduos,
} from '../modelos/supuestos';
import {
  barras,
  discontinua,
  entero,
  histogramaP,
  nube,
  num,
  rango,
  refMaddala,
  valorP,
} from './_comun';

const SIM_ID = 'e1-autocorrelacion';
const DEF = {
  enfoque: 'deteccion' as string,
  b0: 2,
  b1: 1,
  sigma: 1,
  rho: 0.7,
  n: 50,
  semilla: 1,
  R: 300,
  alfa: 0.05,
};
type P = typeof DEF;

export const pgd = (p: P): PGDAR => ({
  b0: p.b0,
  b1: p.b1,
  sigma: p.sigma,
  rho: p.rho,
  n: entero(p.n),
  semilla: entero(p.semilla),
});

/** Con `conNula = false` (planteamiento de corrección) no simula la distribución del DW bajo H₀. */
export function resolver(p: P, conNula = true) {
  const q = pgd(p);
  const m = muestraAR(q);
  const r = mco(disenoSimple(m.x), m.y);
  const dw = durbinWatson(r.residuos);
  const nula = conNula ? dwNula(m.x, q.semilla) : [dw];
  // Valor p de una cola (autocorrelación positiva): fracción de DW bajo H₀ menores o iguales al observado.
  const pDW = (nula.filter((v) => v <= dw).length + 1) / (nula.length + 1);
  return {
    q,
    m,
    r,
    dw,
    rho: rhoResiduos(r.residuos),
    nula,
    pDW,
    dwCrit: cuantil(nula, p.alfa),
    bg: breuschGodfrey(m.x, r.residuos),
    co: cochraneOrcutt(m.x, m.y),
  };
}

function deteccion(p: P): Simulacion {
  const { q, m, r, dw, rho, nula, pDW, dwCrit, bg } = resolver(p);
  const ts = m.x.map((_, t) => t + 1);
  const e = r.residuos;
  const A: Panel = {
    id: '',
    titulo: 'A · Residuos de MCO en el tiempo',
    tituloX: 'Período t',
    tituloY: 'eₜ',
    rangoX: [0, q.n + 1],
    rangoY: rango([...e, ...m.u], 0.08),
    dominio: { x: [0, 0.6], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.72, 1] },
  };
  const B: Panel = {
    id: '2',
    titulo: 'B · eₜ frente a eₜ₋₁',
    tituloX: 'eₜ₋₁',
    tituloY: 'eₜ',
    rangoX: rango(e, 0.08),
    rangoY: rango(e, 0.08),
    dominio: { x: [0.68, 1], y: [0.56, 1] },
    movil: { x: [0, 1], y: [0.37, 0.64] },
  };
  const h = histograma(nula, 0, 4, 40);
  const C: Panel = {
    id: '3',
    titulo: `C · Distribución del DW sin autocorrelación (exacta para esta X, ${nula.length} simulaciones)`,
    tituloX: 'DW',
    tituloY: 'Densidad',
    rangoX: [0, 4],
    rangoY: [0, Math.max(...h.densidad) * 1.2],
    dominio: { x: [0, 1], y: [0, 0.4] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1300);

  discontinua(fig, () => curvaP(fig, A, ts, m.u, 'Error verdadero uₜ', SUAVE), 'dot');
  fig.data.push({
    type: 'scatter',
    x: ts,
    y: e,
    xaxis: 'x',
    yaxis: 'y',
    mode: 'lines+markers',
    name: 'Residuo eₜ',
    line: { color: AZUL, width: 2 },
    marker: { size: 5, color: AZUL },
    hovertemplate: 't = %{x}: e = %{y:.3f}<extra></extra>',
  });
  curvaP(fig, A, [0, q.n + 1], [0, 0], 'e = 0', SUAVE);

  nube(fig, B, e.slice(0, -1), e.slice(1), 'Pares (eₜ₋₁, eₜ)', MORADO);
  const [bl, bh] = B.rangoX;
  curvaP(
    fig,
    B,
    [bl, bh],
    [rho * bl, rho * bh],
    `Pendiente ρ̂ = ${fmt(rho, 3)}`,
    DORADO,
    'final',
    'ρ̂',
  );

  histogramaP(fig, C, h.centros, h.densidad, h.ancho, 'DW simulado bajo H₀', VERDE);
  (fig.layout.shapes ??= []).push({
    type: 'rect',
    xref: 'x3',
    yref: 'y3 domain',
    x0: 0,
    x1: dwCrit,
    y0: 0,
    y1: 1,
    fillcolor: 'rgba(255, 122, 133, 0.15)',
    line: { width: 0 },
    layer: 'below',
  });
  discontinua(
    fig,
    () =>
      curvaP(
        fig,
        C,
        [dwCrit, dwCrit],
        C.rangoY,
        `DW crítico al ${fmt(p.alfa * 100, 0)} %`,
        ROJO,
        'final',
        'crítico',
      ),
    'dash',
  );
  equilibrioP(
    fig,
    C,
    Math.min(Math.max(dw, 0), 4),
    0,
    'DW observado',
    'DW',
    pDW < p.alfa ? ROJO : DORADO,
    { decX: 3, lecturas: false, posicion: 'top right' },
  );

  const panel: Bloque[] = [
    lectura(
      'Pruebas de autocorrelación',
      tabla(
        [
          ['ρ̂ de los residuos', num(rho, 3), '', ''],
          [
            'Durbin-Watson ≈ 2(1 − ρ̂)',
            num(dw, 3),
            valorP(pDW),
            pDW < p.alfa ? 'Rechaza' : 'No rechaza',
          ],
          [
            'Breusch-Godfrey (LM, χ²₁)',
            num(bg.LM, 3),
            valorP(bg.p),
            bg.p < p.alfa ? 'Rechaza' : 'No rechaza',
          ],
        ],
        ['', 'Estadístico', 'valor p', `H₀: ρ = 0 (α = ${fmt(p.alfa, 2)})`],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        q.rho > 0
          ? `Con ρ = ${fmt(q.rho, 2)} los errores tienen inercia: un residuo positivo suele seguir a otro positivo y la serie cruza el cero pocas veces. Eso baja el DW por debajo de 2.`
          : q.rho < 0
            ? `Con ρ = ${fmt(q.rho, 2)} los residuos alternan de signo y el DW sube por encima de 2.`
            : 'Con ρ = 0 los residuos no tienen patrón y el DW ronda 2.',
        'pequeno texto-suave',
      ),
      texto(
        `Las tablas de Durbin-Watson dan cotas dL y dU porque la distribución depende de X; aquí se simula exacta para esta X: el crítico al ${fmt(p.alfa * 100, 0)} % es ${fmt(dwCrit, 3)}. La LM de Breusch-Godfrey sirve también con variable dependiente rezagada.`,
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 6.1–6.2 y 6.6 (prueba de Durbin-Watson) y 6.8 (prueba LM de Breusch-Godfrey).',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

function correccion(p: P): Simulacion {
  const { q, m, r, co } = resolver(p, false);
  const mc = montecarloAR(q, entero(p.R));
  const sM = resumen(mc.map((x) => x.bMCO));
  const sC = resumen(mc.map((x) => x.bCO));
  const eeM = mc.reduce((s, x) => s + x.eeMCO, 0) / mc.length;
  const eeC = mc.reduce((s, x) => s + x.eeCO, 0) / mc.length;
  const [lo, hi] = rango([...mc.map((x) => x.bMCO), ...mc.map((x) => x.bCO)], 0.04);
  const hM = histograma(
    mc.map((x) => x.bMCO),
    lo,
    hi,
    40,
  );
  const hC = histograma(
    mc.map((x) => x.bCO),
    lo,
    hi,
    40,
  );

  const A: Panel = {
    id: '',
    titulo: `A · β̂₁ en ${mc.length} muestras: MCO frente a Cochrane-Orcutt`,
    tituloX: 'β̂₁',
    tituloY: 'Densidad',
    rangoX: [lo, hi],
    rangoY: [0, Math.max(...hM.densidad, ...hC.densidad) * 1.15],
    dominio: { x: [0, 0.52], y: [0.5, 1] },
    movil: { x: [0, 1], y: [0.7, 1] },
  };
  const C: Panel = {
    id: '3',
    titulo: 'C · Dispersión real de β̂₁ frente al ee que se reporta',
    tituloX: '',
    tituloY: 'Desviación',
    rangoX: [0.4, 4.6],
    rangoY: [0, Math.max(sM.de, sC.de, eeM, eeC) * 1.25],
    dominio: { x: [0, 0.52], y: [0, 0.38] },
    movil: { x: [0, 1], y: [0.37, 0.6] },
  };
  const B: Panel = {
    id: '2',
    titulo: 'B · Muestra: recta de MCO y de Cochrane-Orcutt',
    tituloX: 'X',
    tituloY: 'Y',
    rangoX: rango(m.x, 0.05),
    rangoY: rango(m.y, 0.05),
    dominio: { x: [0.6, 1], y: [0, 1] },
    movil: { x: [0, 1], y: [0, 0.27] },
  };
  const fig = figuraPaneles(SIM_ID, [A, B, C], 1250);
  histogramaP(fig, A, hM.centros, hM.densidad, hM.ancho, 'β̂₁ de MCO', ROJO);
  histogramaP(fig, A, hC.centros, hC.densidad, hC.ancho, 'β̂₁ de Cochrane-Orcutt', VERDE);
  fig.layout.barmode = 'overlay';
  equilibrioP(fig, A, q.b1, 0, 'Verdadero β₁', 'β₁', DORADO, {
    decX: 3,
    lecturas: false,
    posicion: 'top right',
  });

  barras(
    fig,
    C,
    ['Real MCO', 'ee MCO', 'Real C-O', 'ee C-O'],
    [sM.de, eeM, sC.de, eeC],
    [ROJO, 'rgba(255, 122, 133, 0.5)', VERDE, 'rgba(61, 214, 181, 0.5)'],
    'Desviación real y ee promedio',
  );

  nube(fig, B, m.x, m.y, 'Observaciones', AZUL);
  const xs = linspace(B.rangoX[0], B.rangoX[1], 2);
  curvaP(
    fig,
    B,
    xs,
    xs.map((x) => r.b[0] + r.b[1] * x),
    'Recta de MCO',
    ROJO,
    'final',
    'MCO',
  );
  curvaP(
    fig,
    B,
    xs,
    xs.map((x) => co.b[0] + co.b[1] * x),
    'Recta de Cochrane-Orcutt',
    VERDE,
    'final',
    'C-O',
  );

  const panel: Bloque[] = [
    lectura(
      'Esta muestra',
      tabla(
        [
          ['MCO', num(r.b[1], 4), num(r.ee[1], 4), '—'],
          [
            `Cochrane-Orcutt (${co.iter} iteraciones)`,
            num(co.b[1], 4),
            num(co.ee[1], 4),
            num(co.rho, 3),
          ],
        ],
        ['', 'β̂₁', 'ee', 'ρ̂'],
      ),
    ),
    lectura(
      'Monte Carlo',
      tabla(
        [
          ['Media de β̂₁', num(sM.media, 4), num(sC.media, 4)],
          ['Desviación real', num(sM.de, 4), num(sC.de, 4)],
          ['ee promedio reportado', num(eeM, 4), num(eeC, 4)],
        ],
        ['', 'MCO', 'Cochrane-Orcutt'],
      ),
    ),
    lectura(
      'Lectura',
      texto(
        `Con errores AR(1), MCO sigue insesgado (media ${fmt(sM.media, 3)}) pero no es eficiente, y su ee clásico ${eeM < sM.de ? 'subestima' : 'sobrestima'} la dispersión real (${fmt(eeM, 3)} frente a ${fmt(sM.de, 3)}): las pruebas t ${eeM < sM.de ? 'rechazan de más' : 'son conservadoras'}.`,
        'pequeno texto-suave',
      ),
      texto(
        'Cochrane-Orcutt estima ρ con los residuos, cuasi-diferencia la ecuación (yₜ − ρ̂yₜ₋₁ sobre xₜ − ρ̂xₜ₋₁) y repite hasta converger: es MCG factible y su ee es más honesto.',
        'pequeno texto-suave',
      ),
      refMaddala(
        'cap. 6.4 (estimación con errores autocorrelacionados) y 6.5 (efecto de los errores AR(1) sobre MCO).',
      ),
    ),
  ];
  return { fig, panel: [resultados(panel)] };
}

export function calcular(p: P): Simulacion {
  try {
    if (!(p.alfa > 0 && p.alfa < 0.5)) throw new ErrorParametro('α debe estar entre 0 y 0.5.');
    if (!(p.R >= 50 && p.R <= 2000))
      throw new ErrorParametro('El número de réplicas debe estar entre 50 y 2 000.');
    return p.enfoque === 'correccion' ? correccion(p) : deteccion(p);
  } catch (e) {
    if (e instanceof ErrorParametro)
      return { fig: figuraVacia(e.message), panel: [aviso(e.message, 'error')] };
    throw e;
  }
}

export const SIM: SimuladorDef = {
  defecto: { ...DEF },
  alto: 660,
  planteamientos: {
    param: 'enfoque',
    opciones: [
      {
        valor: 'deteccion',
        titulo: 'Detección: Durbin-Watson y LM',
        resumen:
          'Residuos con inercia en el tiempo, gráfico eₜ contra eₜ₋₁, DW con su distribución exacta y prueba de Breusch-Godfrey.',
      },
      {
        valor: 'correccion',
        titulo: 'Consecuencias y Cochrane-Orcutt',
        resumen:
          'En Monte Carlo: el ee de MCO no refleja la dispersión real; Cochrane-Orcutt estima ρ y cuasi-diferencia.',
      },
    ],
  },
  grupos: [
    {
      titulo: 'Proceso: Yₜ = β₀ + β₁Xₜ + uₜ, uₜ = ρuₜ₋₁ + εₜ',
      controles: [
        {
          id: 'rho',
          etiqueta: 'Autocorrelación ρ',
          tipo: 'slider',
          min: -0.95,
          max: 0.95,
          paso: 0.05,
        },
        {
          id: 'b1',
          etiqueta: 'Pendiente verdadera β₁',
          tipo: 'slider',
          min: -2,
          max: 3,
          paso: 0.1,
        },
        {
          id: 'sigma',
          etiqueta: 'Desviación de la innovación σ',
          tipo: 'slider',
          min: 0.1,
          max: 5,
          paso: 0.1,
        },
      ],
    },
    {
      titulo: 'Muestra',
      controles: [
        { id: 'n', etiqueta: 'Número de períodos T', tipo: 'slider', min: 15, max: 300, paso: 1 },
        { id: 'semilla', etiqueta: 'Semilla', tipo: 'slider', min: 1, max: 100, paso: 1 },
        {
          id: 'alfa',
          etiqueta: 'Significancia α',
          tipo: 'slider',
          min: 0.01,
          max: 0.2,
          paso: 0.01,
        },
      ],
    },
    {
      titulo: 'Monte Carlo',
      visibleSi: (p) => p['enfoque'] === 'correccion',
      controles: [
        { id: 'R', etiqueta: 'Número de réplicas R', tipo: 'slider', min: 100, max: 600, paso: 50 },
      ],
    },
  ],
  calcular: (p: Params) => calcular(p as unknown as P),
};
