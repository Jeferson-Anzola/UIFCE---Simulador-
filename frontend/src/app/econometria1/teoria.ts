/**
 * Fichas de teoría de Econometría 1. Los números de cada ejercicio los calcula el propio motor con la
 * misma muestra simulada, así que coinciden con la gráfica al pulsar «Cargar en la gráfica».
 */
import { fmt } from '../core/formato';
import { Params, Teoria } from '../core/tipos';
import { AUTOR_MADDALA } from './simuladores/_comun';
import { SIM as SIM_MCO, resolver as resolverMCO } from './simuladores/mco-simple';
import { SIM as SIM_INF, pgd as pgdInf, resumenMC } from './simuladores/inferencia';
import { SIM as SIM_FOR, PRESETS, resolver as resolverFor } from './simuladores/formas-funcionales';
import { estimar, muestra, potencia, pruebaT, prediccion, scrPendiente } from './modelos/simple';
import { elasticidad } from './modelos/formas';
import { SIM as SIM_OMI, resolver as resolverOmi } from './simuladores/omitida';
import { SIM as SIM_MUL, pgd as pgdMul } from './simuladores/multicolinealidad';
import {
  SIM as SIM_PF,
  PRESETS as PRESETS_PF,
  resolver as resolverPF,
} from './simuladores/prueba-f';
import { ecmRidge, varianzas as varianzasM } from './modelos/multiple';
import { SIM as SIM_HET, resolver as resolverHet } from './simuladores/heterocedasticidad';
import { SIM as SIM_AR, resolver as resolverAR } from './simuladores/autocorrelacion';
import { SIM as SIM_DUM, resolver as resolverDum } from './simuladores/dummies';
import { SIM as SIM_PROB, resolver as resolverProb } from './simuladores/probabilidad';
import { efectoMarginal, efectoMarginalPromedio } from './modelos/cualitativas';

const f = (v: number, d = 2): string => fmt(v, d);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const con = (sim: { defecto: Params }, cambios: Params): any => ({ ...sim.defecto, ...cambios });

const VAR_PGD = [
  { simbolo: 'Y_i', significado: 'Variable dependiente (explicada)', tipo: 'endógena' as const },
  {
    simbolo: 'X_i',
    significado: 'Regresor (fijo en muestras repetidas)',
    tipo: 'exógena' as const,
  },
  { simbolo: 'u_i', significado: 'Perturbación: media 0 y varianza σ²', tipo: 'exógena' as const },
  {
    simbolo: '\\beta_0,\\; \\beta_1',
    significado: 'Parámetros verdaderos (desconocidos en la práctica)',
    tipo: 'parámetro' as const,
  },
];

// ------------------------------------------------------------------ MCO
function mcoSimple(p: Params): Teoria {
  if (p['enfoque'] === 'prediccion') {
    const parametros = con(SIM_MCO, { enfoque: 'prediccion', x0: 80, nivel: 0.95 });
    const { m, r } = resolverMCO(parametros);
    const pr = prediccion(m, r, 80, 0.95);
    return {
      titulo: 'Regresión simple · Predicción e intervalos',
      definicion:
        'Con la recta estimada se pronostica Y en un valor x₀. Hay dos preguntas distintas: dónde está el promedio E[Y|x₀] (intervalo de confianza) y dónde caerá una observación nueva Y₀ (intervalo de predicción, más ancho).',
      conceptos: [
        'Var(ŷ₀) = σ²[1/n + (x₀ − x̄)²/Sxx]: el pronóstico de la media es más preciso cerca de x̄ y empeora al extrapolar.',
        'El error de predicción Y₀ − ŷ₀ suma la varianza del error nuevo: Var = σ²[1 + 1/n + (x₀ − x̄)²/Sxx]. Aunque n crezca, el intervalo de predicción no baja de ±t·σ.',
        'Las bandas son hipérbolas alrededor de la recta: por eso se dibujan curvas y no rectas paralelas.',
      ],
      formulas: [
        '\\hat y_0 \\pm t_{\\alpha/2}\\,\\hat\\sigma\\sqrt{\\dfrac{1}{n} + \\dfrac{(x_0-\\bar x)^2}{S_{xx}}}',
        'y_0 \\in \\hat y_0 \\pm t_{\\alpha/2}\\,\\hat\\sigma\\sqrt{1 + \\dfrac{1}{n} + \\dfrac{(x_0-\\bar x)^2}{S_{xx}}}',
      ],
      variables: [
        { simbolo: 'x_0', significado: 'Valor del regresor donde se pronostica', tipo: 'exógena' },
        { simbolo: '\\hat y_0', significado: 'Pronóstico puntual β̂₀ + β̂₁x₀', tipo: 'endógena' },
        {
          simbolo: '\\hat\\sigma',
          significado: 'Error estándar de la regresión √(SCR/(n − 2))',
          tipo: 'endógena',
        },
        {
          simbolo: 't_{\\alpha/2}',
          significado: 'Valor crítico de la t con n − 2 g.l.',
          tipo: 'parámetro',
        },
      ],
      choques: [
        'Mover x₀ lejos de x̄ abre las dos bandas.',
        'Subir n angosta la banda de confianza, pero la de predicción se queda en ±t·σ.',
      ],
      equilibrio:
        'Panel A: el punto ŷ₀ y sus dos intervalos. Panel B: los semianchos como función de x₀, con mínimo en x̄.',
      ejemplo: {
        parametros,
        enunciado:
          'Con la muestra por defecto (n = 30, Y = 10 + 0.8·X + u, σ = 5), pronostica el consumo para un ingreso x₀ = 80 al 95 %.',
        resultado: `ŷ₀ = ${f(pr.y0)}; IC de E[Y|80]: [${f(pr.media[0])}, ${f(pr.media[1])}]; intervalo de predicción: [${f(pr.pred[0])}, ${f(pr.pred[1])}].`,
        prueba:
          'Lleva x₀ a x̄ ≈ 50 y verás que el semiancho de confianza es mínimo; sube n a 300 y compara cuánto se angosta cada banda.',
      },
      fuente: 'cap. 3.7, «Prediction with the Simple Regression Model».',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_MCO, { enfoque: 'ajuste', bPrueba: 0.5 });
  const { m, r } = resolverMCO(parametros);
  return {
    titulo: 'Regresión simple · Mínimos cuadrados ordinarios',
    definicion:
      'MCO elige la recta que minimiza la suma de los residuos al cuadrado, SCR = Σ(Yᵢ − β̂₀ − β̂₁Xᵢ)². Bajo los supuestos de Gauss-Markov es el estimador lineal insesgado de mínima varianza (MELI).',
    conceptos: [
      'Las condiciones de primer orden (ecuaciones normales) dan β̂₁ = Sxy/Sxx y β̂₀ = ȳ − β̂₁x̄: la recta pasa siempre por el punto de medias.',
      'SCR(b) es una parábola en la pendiente: cualquier otra recta por (x̄, ȳ) deja más residuos al cuadrado.',
      'Con constante, SCT = SCE + SCR y R² = SCE/SCT mide qué fracción de la variación de Y explica X. Un R² bajo no vuelve sesgado a β̂₁: solo indica mucho ruido.',
    ],
    formulas: [
      '\\min_{\\beta_0,\\beta_1} \\sum_i (y_i - \\beta_0 - \\beta_1 x_i)^2 \\;\\Rightarrow\\; \\hat\\beta_1 = \\dfrac{S_{xy}}{S_{xx}},\\quad \\hat\\beta_0 = \\bar y - \\hat\\beta_1 \\bar x',
      '\\underbrace{\\sum (y_i-\\bar y)^2}_{SCT} = \\underbrace{\\sum (\\hat y_i-\\bar y)^2}_{SCE} + \\underbrace{\\sum e_i^2}_{SCR}, \\qquad R^2 = \\dfrac{SCE}{SCT}',
    ],
    variables: [
      ...VAR_PGD,
      { simbolo: 'e_i', significado: 'Residuo Yᵢ − Ŷᵢ (estimación de uᵢ)', tipo: 'endógena' },
    ],
    choques: [
      'Δσ: más ruido; la nube se dispersa, el R² cae y β̂₁ sigue cerca de β₁.',
      'Δσₓ: más dispersión de X; la pendiente se estima con más precisión (Sxx mayor).',
      'Δsemilla: otra muestra del mismo proceso; β̂ cambia un poco, β no.',
    ],
    equilibrio:
      'Panel B: el mínimo de la parábola es β̂₁. Panel C: la barra SCT es la suma de SCE y SCR; tu recta siempre deja una SCR mayor.',
    ejemplo: {
      parametros,
      enunciado:
        'Con la muestra por defecto (n = 30, Y = 10 + 0.8·X + u, σ = 5), compara la recta de pendiente b = 0.5 con la de MCO.',
      resultado:
        `MCO estima β̂₀ = ${f(r.b[0])} y β̂₁ = ${f(r.b[1], 3)}, con SCR = ${f(r.scr, 1)} y R² = ${f(r.r2, 3)}. ` +
        `La recta con b = 0.5 deja SCR = ${f(scrPendiente(m, 0.5), 1)}.`,
      prueba: `Mueve la pendiente de prueba hasta ${f(r.b[1])}: tu recta se superpone a la de MCO y su barra roja iguala a SCR.`,
    },
    fuente:
      'cap. 3.3–3.6: método de momentos, mínimos cuadrados, inferencia y análisis de varianza de la regresión simple.',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Inferencia
function inferencia(p: Params): Teoria {
  if (p['enfoque'] === 'prueba') {
    const parametros = con(SIM_INF, { enfoque: 'prueba', b10: 0.5, cola: 'dos', alfa: 0.05 });
    const q = pgdInf(parametros);
    const r = estimar(muestra(q));
    const pt = pruebaT(r, 0.5, 0.05, 'dos');
    const pot = potencia(q, 0.8, 0.5, 0.05, 'dos');
    return {
      titulo: 'Inferencia · Prueba t y potencia',
      definicion:
        'Una prueba t compara la distancia entre β̂₁ y el valor de la hipótesis nula con su error estándar. Si esa distancia es improbable bajo H₀ (cae en la región de rechazo), se rechaza H₀ al nivel α.',
      conceptos: [
        'Bajo H₀ y con errores normales, t = (β̂₁ − b₁⁰)/ee(β̂₁) sigue una t de Student con n − 2 grados de libertad.',
        'El valor p es la probabilidad, bajo H₀, de un t al menos tan extremo como el observado: se rechaza si p < α.',
        'Error tipo I: rechazar H₀ cierta (probabilidad α). Error tipo II: no rechazarla siendo falsa. La potencia, 1 − P(tipo II), crece con n, con σₓ y con la distancia entre β₁ y b₁⁰.',
      ],
      formulas: [
        't = \\dfrac{\\hat\\beta_1 - \\beta_1^0}{ee(\\hat\\beta_1)} \\sim t_{n-2}, \\qquad ee(\\hat\\beta_1) = \\dfrac{\\hat\\sigma}{\\sqrt{S_{xx}}}',
        '\\text{Potencia}(\\beta_1) = P\\left(|T^{*}| > t_{\\alpha/2}\\right), \\quad T^{*} \\sim t_{n-2}(\\lambda),\\; \\lambda = \\dfrac{(\\beta_1-\\beta_1^0)\\sqrt{S_{xx}}}{\\sigma}',
      ],
      variables: [
        {
          simbolo: '\\beta_1^0',
          significado: 'Valor de β₁ bajo la hipótesis nula',
          tipo: 'exógena',
        },
        {
          simbolo: '\\alpha',
          significado: 'Nivel de significancia (probabilidad de error tipo I)',
          tipo: 'parámetro',
        },
        { simbolo: 't', significado: 'Estadístico de prueba', tipo: 'endógena' },
        { simbolo: '\\lambda', significado: 'Parámetro de no centralidad', tipo: 'endógena' },
      ],
      choques: [
        'Acercar b₁⁰ a β₁ baja la potencia hasta α.',
        'Una cola en la dirección correcta da más potencia que dos colas.',
      ],
      equilibrio:
        'Panel B: el t observado frente a la región de rechazo sombreada. Panel C: la curva de potencia vale α en b₁⁰ y crece al alejarse.',
      ejemplo: {
        parametros,
        enunciado:
          'Con n = 20, σ = 10 y β₁ = 0.8 verdadero, contrasta H₀: β₁ = 0.5 contra β₁ ≠ 0.5 al 5 %.',
        resultado: `β̂₁ = ${f(r.b[1], 3)} con ee = ${f(r.ee[1], 3)}: t = ${f(pt.t)}, valor p = ${f(pt.p, 4)}, ${pt.rechaza ? 'se rechaza' : 'no se rechaza'} H₀. La potencia exacta frente a β₁ = 0.8 es ${f(pot, 3)}.`,
        prueba:
          'Sube n a 80: la curva de potencia se empina y la potencia en β₁ = 0.8 se acerca a 1.',
      },
      fuente:
        'cap. 2.9–2.10 (pruebas de hipótesis y su relación con los intervalos) y 3.5 (inferencia en la regresión simple).',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_INF, { enfoque: 'muestral', R: 600 });
  const mc = resumenMC(parametros);
  return {
    titulo: 'Inferencia · Distribución muestral de β̂₁',
    definicion:
      'β̂₁ es una variable aleatoria: cambia de muestra en muestra porque cambian los errores. Su distribución muestral dice cuánto puede alejarse de β₁ y es la base de los intervalos de confianza y las pruebas.',
    conceptos: [
      'Insesgadez: E[β̂₁] = β₁ si E[u|X] = 0. No hace falta normalidad.',
      'Con X fija y errores homocedásticos, Var(β̂₁) = σ²/Sxx: baja con n y con la dispersión de X, y sube con σ.',
      'Un intervalo al 95 % no tiene 95 % de probabilidad de contener β₁ una vez calculado: el 95 % se refiere a la fracción de muestras cuyo intervalo lo contiene.',
    ],
    formulas: [
      'E[\\hat\\beta_1] = \\beta_1, \\qquad \\mathrm{Var}(\\hat\\beta_1) = \\dfrac{\\sigma^2}{S_{xx}}',
      '\\hat\\beta_1 \\pm t_{\\alpha/2,\\,n-2}\\; ee(\\hat\\beta_1)',
    ],
    variables: [
      {
        simbolo: '\\hat\\beta_1',
        significado: 'Estimador MCO de la pendiente (aleatorio)',
        tipo: 'endógena',
      },
      { simbolo: '\\sigma^2', significado: 'Varianza del error', tipo: 'parámetro' },
      { simbolo: 'S_{xx}', significado: 'Σ(xᵢ − x̄)², dispersión del regresor', tipo: 'exógena' },
      { simbolo: 'R', significado: 'Número de réplicas de Monte Carlo', tipo: 'parámetro' },
    ],
    choques: [
      'Errores uniformes o asimétricos: β̂₁ sigue insesgado; la t es aproximada.',
      'Más n: la campana se estrecha a la tasa 1/√n.',
    ],
    equilibrio:
      'Panel A: el histograma de β̂₁ se superpone a la normal teórica. Panel B: alrededor del 95 % de los intervalos (verdes) cubren β₁.',
    ejemplo: {
      parametros,
      enunciado: 'Con n = 20, σ = 10 y σₓ = 10, simula 1000 muestras con la misma X.',
      resultado: `La media de β̂₁ es ${f(mc.media, 4)} (β₁ = 0.8), su desviación ${f(mc.de, 4)} frente a σ/√Sxx = ${f(mc.eeTeorico, 4)}, y el ${f(mc.cobertura * 100, 1)} % de los intervalos cubre β₁.`,
      prueba:
        'Cambia a errores asimétricos: el promedio sigue en 0.8 y la cobertura apenas cambia.',
    },
    fuente:
      'cap. 2.8 (estimación por intervalos), 3.5 (inferencia en el modelo lineal) y el apéndice del cap. 3 (propiedades de los estimadores MCO).',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Formas funcionales
function formas(p: Params): Teoria {
  const forma = (
    ['loglog', 'loglin', 'linlog', 'reciproca'].includes(String(p['forma'])) ? p['forma'] : 'loglog'
  ) as keyof typeof PRESETS;
  const parametros = con(SIM_FOR, { forma, ...PRESETS[forma], x0: 10 });
  const { aj } = resolverFor(parametros);
  const [a, b] = aj.r.b;
  const e10 = elasticidad(forma, a, b, 10);
  const comun = {
    variables: [
      { simbolo: 'Y', significado: 'Variable dependiente en niveles', tipo: 'endógena' as const },
      { simbolo: 'X', significado: 'Regresor (entre 1 y 20)', tipo: 'exógena' as const },
      {
        simbolo: 'a,\\; b',
        significado: 'Parámetros que estima MCO en la escala transformada',
        tipo: 'parámetro' as const,
      },
      {
        simbolo: '\\varepsilon',
        significado: 'Elasticidad (dY/dX)(X/Y)',
        tipo: 'endógena' as const,
      },
    ],
    choques: [
      'Δb: cambia la curvatura y la elasticidad.',
      'Δσ: más ruido alrededor de la curva; en las formas con ln Y el ruido es proporcional.',
    ],
    equilibrio:
      'Panel B: en la escala transformada la relación es una recta. Panel C: la elasticidad de la forma frente a la de la recta lineal ingenua.',
    fuente:
      'cap. 3.9, «Alternative Functional Forms for Regression Equations», y 5.6 (elección entre lineal y log-lineal).',
    autor: AUTOR_MADDALA,
  };
  const ej = (enunciado: string, prueba: string) => ({
    parametros,
    enunciado,
    resultado: `MCO estima a = ${f(a, 3)} y b = ${f(b, 4)}; la elasticidad en x₀ = 10 es ${f(e10, 3)} y el R² en niveles es ${f(aj.r2Niveles, 3)} frente a ${f(aj.lineal.r2, 3)} de la recta lineal.`,
    prueba,
  });
  if (forma === 'loglin')
    return {
      titulo: 'Formas funcionales · Log-lin (tasa de crecimiento)',
      definicion:
        'ln Y = a + b·X. Con X = tiempo es el modelo de crecimiento exponencial Y = e^a·e^(bX): b es la tasa de crecimiento instantánea.',
      conceptos: [
        'b = d ln Y/dX: cuando X sube una unidad, Y cambia aproximadamente 100·b %. La tasa compuesta exacta es e^b − 1.',
        'La elasticidad b·X crece con X; el efecto marginal b·Y crece con Y.',
        'Y se duplica cada ln 2/b períodos (regla del 70).',
      ],
      formulas: [
        '\\ln Y = a + bX + u \\;\\Rightarrow\\; \\dfrac{dY/Y}{dX} = b, \\qquad \\varepsilon = bX',
      ],
      ...comun,
      ejemplo: ej(
        'Con a = 1, b = 0.08 y σ = 0.1 (60 observaciones), estima la tasa de crecimiento.',
        'Sube b a 0.1: la curva se empina y Y se duplica en ln 2/0.1 ≈ 6.9 unidades de X.',
      ),
    };
  if (forma === 'linlog')
    return {
      titulo: 'Formas funcionales · Lin-log (curva de Engel)',
      definicion:
        'Y = a + b·ln X. Útil para curvas de Engel: el gasto en un bien sube con el ingreso, pero cada vez menos.',
      conceptos: [
        'dY/dX = b/X: el efecto marginal cae con X.',
        'Si X sube 1 %, Y sube b/100 unidades.',
        'La elasticidad b/Y cambia a lo largo de la curva.',
      ],
      formulas: [
        'Y = a + b\\ln X + u \\;\\Rightarrow\\; \\dfrac{dY}{dX} = \\dfrac{b}{X}, \\qquad \\varepsilon = \\dfrac{b}{Y}',
      ],
      ...comun,
      ejemplo: ej(
        'Con a = 2, b = 3 y σ = 0.6, estima la curva y su elasticidad en X = 10.',
        'Lleva x₀ a 20: la elasticidad baja porque Y es mayor.',
      ),
    };
  if (forma === 'reciproca')
    return {
      titulo: 'Formas funcionales · Recíproca (curva de Phillips)',
      definicion:
        'Y = a + b/X. Con b > 0, Y baja hacia la asíntota a cuando X crece, como en la curva de Phillips (inflación salarial frente a desempleo).',
      conceptos: [
        'dY/dX = −b/X²: el efecto se agota cuando X crece.',
        'a es el nivel de Y cuando X → ∞.',
        'Es no lineal en X pero lineal en a y b: MCO de Y sobre 1/X.',
      ],
      formulas: ['Y = a + \\dfrac{b}{X} + u \\;\\Rightarrow\\; \\dfrac{dY}{dX} = -\\dfrac{b}{X^2}'],
      ...comun,
      ejemplo: ej(
        'Con a = 2, b = 8 y σ = 0.4, estima la asíntota y la elasticidad en X = 10.',
        'Pon b negativo: la curva sube hacia la asíntota desde abajo.',
      ),
    };
  return {
    titulo: 'Formas funcionales · Log-log (elasticidad constante)',
    definicion:
      'ln Y = a + b·ln X, es decir, Y = e^a·X^b: la forma de una demanda o una función de producción Cobb-Douglas. b es la elasticidad, la misma en todos los puntos.',
    conceptos: [
      'b = d ln Y/d ln X: si X sube 1 %, Y sube b %.',
      'El modelo es lineal en los parámetros, así que basta MCO de ln Y sobre ln X.',
      'El R² de ln Y no se compara con el de una regresión de Y: la variable dependiente es otra (Maddala, 5.6).',
    ],
    formulas: [
      '\\ln Y = a + b\\ln X + u \\;\\Rightarrow\\; \\varepsilon = \\dfrac{d\\ln Y}{d\\ln X} = b',
    ],
    ...comun,
    ejemplo: ej(
      'Con a = 1, b = 0.6 y σ = 0.15 (60 observaciones), estima la elasticidad.',
      'Mueve x₀: la elasticidad de la forma log-log no cambia, la de la recta lineal sí.',
    ),
  };
}

// ------------------------------------------------------------------ Variable omitida
const VAR_MULT = [
  {
    simbolo: 'X_1,\\; X_2',
    significado: 'Regresores (fijos en las réplicas), con correlación ρ',
    tipo: 'exógena' as const,
  },
  {
    simbolo: '\\beta_1,\\; \\beta_2',
    significado: 'Efectos parciales verdaderos',
    tipo: 'parámetro' as const,
  },
  { simbolo: 'u', significado: 'Error con media 0 y varianza σ²', tipo: 'exógena' as const },
];

function omitida(p: Params): Teoria {
  if (p['caso'] === 'irrelevante') {
    const parametros = con(SIM_OMI, { caso: 'irrelevante', rho: 0.8 });
    const r = resolverOmi(parametros);
    return {
      titulo: 'Regresión múltiple · Incluir una variable irrelevante',
      definicion:
        'Se agrega X₂ a la regresión aunque su coeficiente verdadero es cero. El estimador de β₁ sigue siendo insesgado, pero pierde precisión.',
      conceptos: [
        'Con β₂ = 0 las dos regresiones son insesgadas: E[β̂₁] = E[β̃₁] = β₁.',
        'La varianza de β̂₁ en la regresión larga es σ²/[S₁₁(1 − r₁₂²)]: el FIV 1/(1 − r₁₂²) es el costo de incluir X₂.',
        'Omitir una variable relevante es más grave (sesgo e inconsistencia) que incluir una irrelevante (solo ineficiencia).',
      ],
      formulas: [
        '\\dfrac{\\mathrm{Var}(\\hat\\beta_1^{\\,larga})}{\\mathrm{Var}(\\tilde\\beta_1^{\\,corta})} = \\dfrac{1}{1 - r_{12}^2}',
      ],
      variables: [
        ...VAR_MULT,
        { simbolo: 'r_{12}', significado: 'Correlación muestral entre X₁ y X₂', tipo: 'endógena' },
      ],
      choques: ['Δρ: con ρ cercano a ±1 el FIV se dispara.', 'ρ = 0: incluir X₂ casi no cuesta.'],
      equilibrio:
        'Panel A: los dos histogramas centrados en β₁; el verde (con X₂) más ancho. Panel B: la razón de varianzas de Monte Carlo sobre la curva del FIV.',
      ejemplo: {
        parametros,
        enunciado: 'Con β₂ = 0 y ρ = 0.8, compara 400 regresiones con y sin X₂.',
        resultado: `Las medias son ${f(r.largo.media, 3)} y ${f(r.corto.media, 3)} (β₁ = 1); las desviaciones, ${f(r.largo.de, 3)} y ${f(r.corto.de, 3)}. El FIV de la muestra es ${f(r.v.fiv, 2)}.`,
        prueba: 'Baja ρ a 0: los dos histogramas casi coinciden.',
      },
      fuente: 'cap. 4.9, «Omission of Relevant Variables and Inclusion of Irrelevant Variables».',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_OMI, { caso: 'omitida' });
  const r = resolverOmi(parametros);
  return {
    titulo: 'Regresión múltiple · Sesgo por variable omitida',
    definicion:
      'Si el verdadero modelo incluye X₂ y se estima Y sobre X₁ solamente, β̃₁ mide el efecto de X₁ más la parte del efecto de X₂ que viaja con X₁. Ejemplo: el retorno de la educación sin controlar la habilidad.',
    conceptos: [
      'E[β̃₁] = β₁ + β₂·δ̂, con δ̂ la pendiente de la regresión auxiliar de X₂ sobre X₁.',
      'El signo del sesgo es el signo de β₂ por el de la correlación: positivo si los dos son positivos.',
      'El sesgo no desaparece con n grande (inconsistencia). Solo se anula si β₂ = 0 o si X₁ y X₂ no están correlacionadas.',
    ],
    formulas: [
      'E[\\tilde\\beta_1] = \\beta_1 + \\beta_2\\,\\hat\\delta, \\qquad \\hat\\delta = \\dfrac{S_{12}}{S_{11}}',
      '\\text{sesgo poblacional} = \\beta_2\\,\\rho\\,\\dfrac{s_2}{s_1}',
    ],
    variables: [
      ...VAR_MULT,
      {
        simbolo: '\\hat\\delta',
        significado: 'Pendiente de X₂ sobre X₁ (regresión auxiliar)',
        tipo: 'endógena',
      },
    ],
    choques: [
      'Δβ₂: el sesgo crece proporcionalmente.',
      'Δρ: cambia de signo con la correlación.',
      'Δn: el sesgo no se reduce; solo la dispersión.',
    ],
    equilibrio:
      'Panel A: el histograma rojo (sin X₂) está corrido respecto de β₁; el verde no. Panel B: el sesgo de Monte Carlo sobre la recta β₂ρs₂/s₁.',
    ejemplo: {
      parametros,
      enunciado:
        'Con β₁ = 1, β₂ = 0.8 y ρ = 0.6 (s₁ = s₂ = 2), estima con y sin X₂ en 400 muestras.',
      resultado: `Sin X₂ el promedio es ${f(r.corto.media, 3)}: sesgo de ${f(r.corto.media - 1, 3)}, cerca de β₂·δ̂ = ${f(r.sesgo.sesgo, 3)} (poblacional ${f(r.sesgo.sesgoPob, 2)}). Con X₂ el promedio es ${f(r.largo.media, 3)}.`,
      prueba:
        'Sube n a 300: el histograma rojo se angosta pero sigue corrido. Pon ρ = 0 y el sesgo desaparece.',
    },
    fuente: 'cap. 4.9, «Omission of Relevant Variables and Inclusion of Irrelevant Variables».',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Multicolinealidad
function multicolinealidad(p: Params): Teoria {
  if (p['enfoque'] === 'ridge') {
    const parametros = con(SIM_MUL, { enfoque: 'ridge', k: 0.1 });
    const q = pgdMul(parametros);
    const [e0, e1] = ecmRidge(q, [0, 0.1], parametros.R);
    return {
      titulo: 'Multicolinealidad · Regresión ridge',
      definicion:
        'Ridge suma una constante k a la diagonal de la matriz de correlaciones de los regresores: b* = (R + kI)⁻¹r. Los coeficientes se encogen hacia cero y se vuelven más estables.',
      conceptos: [
        'Ridge es sesgado para k > 0, pero su varianza cae; el error cuadrático medio (sesgo² + varianza) puede ser menor que el de MCO.',
        'La traza ridge muestra cómo cambian los coeficientes con k; con regresores colineales se estabiliza rápido.',
        'El k que minimiza el ECM depende de los β verdaderos: en la práctica no se conoce (Maddala es escéptico de las reglas automáticas).',
      ],
      formulas: [
        'b^{*}(k) = (R_{xx} + kI)^{-1} r_{xy}, \\qquad ECM = \\text{sesgo}^2 + \\mathrm{Var}',
      ],
      variables: [
        { simbolo: 'k', significado: 'Constante ridge (k = 0 es MCO)', tipo: 'parámetro' },
        {
          simbolo: 'R_{xx}',
          significado: 'Matriz de correlaciones de los regresores',
          tipo: 'exógena',
        },
        {
          simbolo: 'r_{xy}',
          significado: 'Correlaciones de los regresores con Y',
          tipo: 'endógena',
        },
        { simbolo: 'ECM', significado: 'Error cuadrático medio de β̂₁', tipo: 'endógena' },
      ],
      choques: ['Δk: más sesgo y menos varianza.', 'Δρ: con menos colinealidad ridge gana menos.'],
      equilibrio: 'Panel B: el ECM tiene forma de U cuando ridge ayuda; su mínimo está en k > 0.',
      ejemplo: {
        parametros,
        enunciado: 'Con ρ = 0.95, n = 30 y σ = 4, compara MCO y ridge con k = 0.1.',
        resultado: `ECM de β̂₁: ${f(e0.ecm, 4)} con MCO y ${f(e1.ecm, 4)} con ridge (sesgo² ${f(e1.sesgo2, 4)}, varianza ${f(e1.varianza, 4)}).`,
        prueba: 'Baja ρ a 0.3: el ECM de ridge deja de mejorar a MCO.',
      },
      fuente: 'cap. 7.5, «Solutions to the Multicollinearity Problem: Ridge Regression».',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_MUL, { enfoque: 'colinealidad' });
  const q = pgdMul(parametros);
  const v = varianzasM(q);
  return {
    titulo: 'Multicolinealidad · Síntomas y medidas',
    definicion:
      'Hay multicolinealidad cuando los regresores están muy correlacionados entre sí. MCO sigue siendo insesgado y MELI, pero la muestra trae poca información para separar los efectos, y las varianzas se inflan.',
    conceptos: [
      'Var(β̂₁) = σ²/[S₁₁(1 − r₁₂²)]: el factor de inflación de varianza FIV = 1/(1 − r₁₂²) mide cuánto se agranda.',
      'Síntoma típico: R² y F conjunta altos con t individuales bajas, y coeficientes que cambian mucho de muestra en muestra.',
      'La covarianza de β̂₁ y β̂₂ es negativa si r₁₂ > 0: la elipse de confianza se alarga en diagonal.',
    ],
    formulas: [
      '\\mathrm{Var}(\\hat\\beta_1) = \\dfrac{\\sigma^2}{S_{11}(1-r_{12}^2)}, \\qquad FIV = \\dfrac{1}{1-r_{12}^2}',
      '(b-\\hat\\beta)^{\\prime}\\,\\hat V^{-1}(b-\\hat\\beta) \\le 2\\,F_{\\alpha}(2,\\,n-3)',
    ],
    variables: [
      ...VAR_MULT,
      { simbolo: 'FIV', significado: 'Factor de inflación de varianza', tipo: 'endógena' },
    ],
    choques: [
      'Δρ → ±1: la elipse se vuelve una línea; FIV → ∞.',
      'Δn: más datos reducen la varianza sin cambiar el FIV.',
    ],
    equilibrio:
      'Panel B: la nube de Monte Carlo y la elipse de la muestra son alargadas; el origen puede quedar dentro del rectángulo de los intervalos individuales y fuera de la elipse.',
    ejemplo: {
      parametros,
      enunciado:
        'Con β₁ = β₂ = 1, ρ = 0.95, n = 30 y σ = 4, estima la regresión y mira las t y la F.',
      resultado: `r₁₂ = ${f(v.r12, 3)} y FIV = ${f(v.fiv, 2)}: la desviación de β̂₁ es ${f(Math.sqrt(v.larga), 3)} frente a ${f(Math.sqrt(v.corta), 3)} si X₂ no estuviera correlacionada.`,
      prueba: 'Lleva ρ a 0: la elipse se vuelve casi un círculo y las t suben.',
    },
    fuente: 'cap. 7.1–7.4 (multicolinealidad, ejemplos y medidas) y 4.8 (regiones de confianza).',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Prueba F
function pruebaFTeoria(p: Params): Teoria {
  const suma = p['restriccion'] === 'suma';
  const parametros = con(SIM_PF, {
    restriccion: suma ? 'suma' : 'significancia',
    ...PRESETS_PF[suma ? 'suma' : 'significancia'],
  });
  const { f: pr } = resolverPF(parametros);
  const comun = {
    variables: [
      {
        simbolo: 'SCR_R',
        significado: 'Suma de residuos al cuadrado con H₀ impuesta',
        tipo: 'endógena' as const,
      },
      {
        simbolo: 'SCR',
        significado: 'Suma de residuos del modelo no restringido',
        tipo: 'endógena' as const,
      },
      { simbolo: 'q', significado: 'Número de restricciones', tipo: 'parámetro' as const },
      {
        simbolo: 'n-k',
        significado: 'Grados de libertad del modelo no restringido',
        tipo: 'parámetro' as const,
      },
    ],
    fuente:
      'cap. 4.8, «Analysis of Variance and Tests of Hypotheses», y 4.11 (pruebas de restricciones).',
    autor: AUTOR_MADDALA,
  };
  const formulaF = 'F = \\dfrac{(SCR_R - SCR)/q}{SCR/(n-k)} \\sim F(q,\\, n-k)';
  if (suma)
    return {
      titulo: 'Prueba F · Rendimientos constantes a escala',
      definicion:
        'En la Cobb-Douglas ln Q = β₀ + β₁ ln K + β₂ ln L + u, los rendimientos constantes son la restricción lineal β₁ + β₂ = 1. Se estima el modelo restringido y se compara su SCR con la del no restringido.',
      conceptos: [
        'Imponer β₂ = 1 − β₁ da ln(Q/L) = β₀ + β₁ ln(K/L) + u: una regresión simple en términos por trabajador.',
        'Una restricción (q = 1): F es el cuadrado del t de β̂₁ + β̂₂ − 1.',
        'Si no se rechaza H₀, la estimación restringida es más precisa.',
      ],
      formulas: [
        formulaF,
        'H_0:\\ \\beta_1 + \\beta_2 = 1 \\;\\Rightarrow\\; \\ln\\frac{Q}{L} = \\beta_0 + \\beta_1 \\ln\\frac{K}{L} + u',
      ],
      ...comun,
      choques: [
        'Δβ₂ con β₁ fijo: la suma se aleja de 1 y F crece.',
        'Δσ: con más ruido la prueba pierde potencia.',
      ],
      equilibrio:
        'Panel B: la recta β₁ + β₂ = 1 corta o no la elipse; panel A: F frente al crítico.',
      ejemplo: {
        parametros,
        enunciado:
          'Con β₁ = 0.3 y β₂ = 0.7 (rendimientos constantes), n = 30 y σ = 0.5, prueba H₀: β₁ + β₂ = 1 al 5 %.',
        resultado: `SCRᵣ = ${f(pr.scrR, 3)} y SCR = ${f(pr.nr.scr, 3)}: F = ${f(pr.F, 3)} con valor p ${f(pr.p, 4)}.`,
        prueba: 'Sube β₂ a 1 (rendimientos crecientes) y la F se dispara.',
      },
    };
  return {
    titulo: 'Prueba F · Significancia conjunta',
    definicion:
      'La prueba F de significancia global contrasta H₀: β₁ = β₂ = 0, es decir, que ningún regresor explica Y. Compara la SCR del modelo con solo constante (la SCT) con la del modelo completo.',
    conceptos: [
      'Con H₀: todas las pendientes = 0, F = [R²/(k − 1)]/[(1 − R²)/(n − k)].',
      'La F conjunta y las t individuales pueden discrepar con regresores correlacionados: cada t pregunta por un coeficiente dado el otro.',
      'Se rechaza H₀ exactamente cuando el punto de H₀ queda fuera de la elipse de confianza conjunta.',
    ],
    formulas: [formulaF, 'F = \\dfrac{R^2/(k-1)}{(1-R^2)/(n-k)}'],
    ...comun,
    choques: [
      'Δρ alto: las t bajan pero la F no.',
      'Δβ₁, β₂ → 0: H₀ cierta, la F rechaza solo el α % de las veces.',
    ],
    equilibrio:
      'Panel B: el origen frente a la elipse verde y al rectángulo morado de los intervalos individuales.',
    ejemplo: {
      parametros,
      enunciado:
        'Con β₁ = β₂ = 0.3, ρ = 0.9, n = 30 y σ = 1.5, prueba la significancia conjunta al 5 %.',
      resultado: `F = ${f(pr.F, 3)} con valor p ${f(pr.p, 4)}; los valores p de las t son ${f(pr.nr.p[1], 3)} y ${f(pr.nr.p[2], 3)}.`,
      prueba:
        'Baja ρ a 0: con la misma información conjunta, las t individuales se vuelven más claras.',
    },
  };
}

// ------------------------------------------------------------------ Heterocedasticidad
function heterocedasticidad(p: Params): Teoria {
  const variables = [
    {
      simbolo: 'X',
      significado: 'Ingreso (fijo en las réplicas), uniforme entre 1 y 20',
      tipo: 'exógena' as const,
    },
    {
      simbolo: 'h',
      significado: 'Exponente de la heterocedasticidad: Var(u) = σ²Xʰ',
      tipo: 'parámetro' as const,
    },
    { simbolo: 'e_i', significado: 'Residuos de MCO', tipo: 'endógena' as const },
  ];
  if (p['enfoque'] === 'correccion') {
    const parametros = con(SIM_HET, { enfoque: 'correccion' });
    const r = resolverHet(parametros);
    return {
      titulo: 'Heterocedasticidad · Errores robustos y MCP',
      definicion:
        'Con heterocedasticidad MCO sigue insesgado, pero deja de ser eficiente y la fórmula clásica de su varianza es incorrecta. Hay dos salidas: corregir el error estándar (White) o reponderar las observaciones (mínimos cuadrados ponderados).',
      conceptos: [
        'El ee de White usa Σxᵢ²eᵢ²: no necesita conocer la forma de la varianza y es consistente.',
        'MCP divide cada observación por σᵢ: las de varianza grande pesan menos. Si Var(u) = σ²Xʰ, el peso es X⁻ʰ.',
        'En la práctica h se estima (MCP factible) con la regresión de ln e² sobre ln X.',
      ],
      formulas: [
        '\\widehat{\\mathrm{Var}}_{W}(\\hat\\beta_1) = \\dfrac{\\sum (x_i-\\bar x)^2 e_i^2}{\\left[\\sum (x_i-\\bar x)^2\\right]^2}',
        '\\hat\\beta_{MCP} = \\arg\\min \\sum w_i (y_i - b_0 - b_1 x_i)^2, \\qquad w_i = x_i^{-h}',
      ],
      variables: [
        ...variables,
        { simbolo: 'w_i', significado: 'Peso de cada observación en MCP', tipo: 'endógena' },
      ],
      choques: [
        'Δh = 0: los tres métodos coinciden.',
        'Δh alto: MCP se vuelve mucho más preciso que MCO y el ee clásico falla.',
      ],
      equilibrio:
        'Panel A: el histograma de MCP es más angosto que el de MCO. Panel C: cobertura de los intervalos con ee clásico, de White y de MCP.',
      ejemplo: {
        parametros,
        enunciado:
          'Con β₁ = 2, σ = 1, h = 2 y n = 60, compara MCO, su ee de White y MCP factible en la muestra.',
        resultado: `MCO: β̂₁ = ${f(r.r.b[1], 3)} con ee clásico ${f(r.r.ee[1], 3)} y de White ${f(r.eeWhite[1], 3)}. MCP factible (ĥ = ${f(r.mcp.h, 2)}): β̂₁ = ${f(r.mcp.r.b[1], 3)} con ee ${f(r.mcp.r.ee[1], 3)}.`,
        prueba: 'Pon h = 0: los ee clásico y de White casi coinciden y MCP no gana nada.',
      },
      fuente:
        'cap. 5.3–5.4, consecuencias de la heterocedasticidad y soluciones (MCP y errores de White).',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_HET, { enfoque: 'deteccion' });
  const r = resolverHet(parametros);
  return {
    titulo: 'Heterocedasticidad · Detección',
    definicion:
      'Hay heterocedasticidad cuando la varianza del error cambia entre observaciones. Ejemplo clásico: el gasto de las familias de ingreso alto varía mucho más que el de las de ingreso bajo.',
    conceptos: [
      'Goldfeld-Quandt ordena por X, quita las observaciones centrales y compara las SCR de los extremos con una F.',
      'White regresa e² sobre X y X²: nR² se distribuye χ² con 2 grados de libertad bajo homocedasticidad.',
      'El gráfico de los residuos (o de e²) contra X es la primera señal: un abanico que se abre.',
    ],
    formulas: [
      '\\mathrm{Var}(u_i) = \\sigma^2 x_i^{h}',
      'GQ = \\dfrac{SCR_2/(n_2-2)}{SCR_1/(n_1-2)} \\sim F, \\qquad LM_W = nR^2_{aux} \\sim \\chi^2_2',
    ],
    variables,
    choques: [
      'Δh: el abanico se abre más y las dos pruebas rechazan con más fuerza.',
      'Δn: más potencia para detectar la misma h.',
    ],
    equilibrio:
      'Panel A: las bandas ±2σ(X) se abren con X. Panel B: e² crece con X. Panel C: la F de Goldfeld-Quandt frente a su región de rechazo.',
    ejemplo: {
      parametros,
      enunciado: 'Con β₁ = 2, σ = 1, h = 2 y n = 60, aplica Goldfeld-Quandt y White.',
      resultado: `Goldfeld-Quandt: F(${r.gq.gl2}, ${r.gq.gl1}) = ${f(r.gq.F, 2)} (valor p ${f(r.gq.p, 4)}). White: nR² = ${f(r.wh.LM, 2)} (valor p ${f(r.wh.p, 4)}).`,
      prueba: 'Baja h a 0: las dos pruebas dejan de rechazar (salvo el α % de las veces).',
    },
    fuente: 'cap. 5.1–5.2, «Heteroskedasticity»: introducción y detección.',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Autocorrelación
function autocorrelacion(p: Params): Teoria {
  const variables = [
    {
      simbolo: '\\rho',
      significado: 'Coeficiente de autocorrelación del error AR(1)',
      tipo: 'parámetro' as const,
    },
    {
      simbolo: '\\varepsilon_t',
      significado: 'Innovación independiente N(0, σ²)',
      tipo: 'exógena' as const,
    },
    { simbolo: 'e_t', significado: 'Residuos de MCO', tipo: 'endógena' as const },
  ];
  if (p['enfoque'] === 'correccion') {
    const parametros = con(SIM_AR, { enfoque: 'correccion' });
    const r = resolverAR(parametros);
    return {
      titulo: 'Autocorrelación · Consecuencias y Cochrane-Orcutt',
      definicion:
        'Con errores AR(1) MCO sigue insesgado pero no es eficiente, y su error estándar clásico suele subestimar la dispersión real cuando ρ > 0 y X tiene tendencia. Cochrane-Orcutt estima ρ y transforma la ecuación para eliminar la autocorrelación.',
      conceptos: [
        'Cuasi-diferenciar: yₜ − ρyₜ₋₁ = β₀(1 − ρ) + β₁(xₜ − ρxₜ₋₁) + εₜ tiene error sin autocorrelación.',
        'Como ρ se desconoce, se estima con los residuos y se itera hasta que ρ̂ no cambie (MCG factible).',
        'Con ρ positivo el ee clásico de MCO es demasiado pequeño: las pruebas t rechazan de más.',
      ],
      formulas: [
        'y_t^{*} = y_t - \\hat\\rho\\, y_{t-1}, \\qquad x_t^{*} = x_t - \\hat\\rho\\, x_{t-1}',
        '\\hat\\rho = \\dfrac{\\sum e_t e_{t-1}}{\\sum e_{t-1}^2}',
      ],
      variables,
      choques: [
        'Δρ → 0: MCO y Cochrane-Orcutt coinciden.',
        'Δρ alto: el ee de MCO falla cada vez más.',
      ],
      equilibrio:
        'Panel A: el histograma de Cochrane-Orcutt es más angosto. Panel C: la barra «ee MCO» queda por debajo de la dispersión real de MCO.',
      ejemplo: {
        parametros,
        enunciado: 'Con β₁ = 1, σ = 1, ρ = 0.7 y T = 50, estima por MCO y por Cochrane-Orcutt.',
        resultado: `MCO: β̂₁ = ${f(r.r.b[1], 3)} (ee ${f(r.r.ee[1], 3)}). Cochrane-Orcutt: ρ̂ = ${f(r.co.rho, 3)} en ${r.co.iter} iteraciones y β̂₁ = ${f(r.co.b[1], 3)} (ee ${f(r.co.ee[1], 3)}).`,
        prueba: 'Pon ρ = 0: Cochrane-Orcutt estima ρ̂ cercano a 0 y repite a MCO.',
      },
      fuente:
        'cap. 6.4 (estimación con errores autocorrelacionados) y 6.5 (efecto de los errores AR(1) sobre MCO).',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_AR, { enfoque: 'deteccion' });
  const r = resolverAR(parametros);
  return {
    titulo: 'Autocorrelación · Durbin-Watson y prueba LM',
    definicion:
      'En series de tiempo el error de un período suele arrastrar parte del anterior: uₜ = ρuₜ₋₁ + εₜ. Con ρ > 0 los residuos forman rachas del mismo signo.',
    conceptos: [
      'El estadístico de Durbin-Watson es DW ≈ 2(1 − ρ̂): cerca de 2 sin autocorrelación, cerca de 0 con ρ alto.',
      'Su distribución depende de X; las tablas dan cotas dL y dU. Aquí se simula exacta para la X de la muestra.',
      'La prueba LM de Breusch-Godfrey regresa eₜ sobre xₜ y eₜ₋₁: nR² ~ χ²₁. Sirve también con variable dependiente rezagada.',
    ],
    formulas: [
      'DW = \\dfrac{\\sum_{t=2}^{T}(e_t - e_{t-1})^2}{\\sum_{t=1}^{T} e_t^2} \\approx 2(1-\\hat\\rho)',
      'LM = nR^2_{aux} \\sim \\chi^2_1',
    ],
    variables,
    choques: [
      'Δρ > 0: el DW cae hacia 0.',
      'Δρ < 0: el DW sube hacia 4.',
      'ΔT: la distribución bajo H₀ se concentra en 2.',
    ],
    equilibrio:
      'Panel B: la pendiente de eₜ sobre eₜ₋₁ es ρ̂. Panel C: el DW observado frente a la distribución bajo H₀ y su crítico.',
    ejemplo: {
      parametros,
      enunciado: 'Con ρ = 0.7 y T = 50, calcula el DW y la LM de Breusch-Godfrey.',
      resultado: `ρ̂ = ${f(r.rho, 3)} y DW = ${f(r.dw, 3)}, por debajo del crítico al 5 % (${f(r.dwCrit, 3)}). LM = ${f(r.bg.LM, 2)} con valor p ${f(r.bg.p, 4)}.`,
      prueba: 'Pon ρ = 0: el DW vuelve cerca de 2 y las dos pruebas dejan de rechazar.',
    },
    fuente: 'cap. 6.1–6.2 y 6.6 (prueba de Durbin-Watson) y 6.8 (prueba LM).',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Variables dicótomas
function dummies(p: Params): Teoria {
  const variables = [
    {
      simbolo: 'D',
      significado: 'Dicótoma: 1 en el grupo B, 0 en el grupo A',
      tipo: 'exógena' as const,
    },
    {
      simbolo: '\\delta_0',
      significado: 'Diferencia de intercepto de B respecto de A',
      tipo: 'parámetro' as const,
    },
    {
      simbolo: '\\delta_1',
      significado: 'Diferencia de pendiente de B respecto de A',
      tipo: 'parámetro' as const,
    },
  ];
  if (p['enfoque'] === 'pendiente') {
    const parametros = con(SIM_DUM, { enfoque: 'pendiente' });
    const r = resolverDum(parametros);
    return {
      titulo: 'Variables dicótomas · Cambio de pendiente y prueba de Chow',
      definicion:
        'Con el término D·X cada grupo tiene su propia pendiente. La prueba de Chow pregunta si una sola recta basta para los dos grupos (estabilidad de los coeficientes).',
      conceptos: [
        'Grupo A: Y = β₀ + β₁X; grupo B: Y = (β₀ + δ₀) + (β₁ + δ₁)X.',
        'El modelo con D y D·X da las mismas rectas que estimar cada grupo por separado.',
        'Chow compara la SCR agrupada con SCR_A + SCR_B; equivale a la F de H₀: δ₀ = δ₁ = 0.',
      ],
      formulas: [
        'Y = \\beta_0 + \\delta_0 D + \\beta_1 X + \\delta_1 D\\,X + u',
        'F = \\dfrac{\\left[SCR_P - (SCR_A + SCR_B)\\right]/k}{(SCR_A + SCR_B)/(n-2k)} \\sim F(k,\\, n-2k)',
      ],
      variables,
      choques: [
        'Δδ₁: las rectas dejan de ser paralelas y la F de Chow crece.',
        'δ₀ = δ₁ = 0: la F rechaza solo el α % de las veces.',
      ],
      equilibrio:
        'Panel A: dos rectas con pendientes distintas frente a la agrupada. Panel B: la F de Chow frente a su región de rechazo.',
      ejemplo: {
        parametros,
        enunciado:
          'Con β₀ = 10, δ₀ = 5, β₁ = 1.5, δ₁ = 0.5, σ = 4 y n = 60, estima el modelo y aplica la prueba de Chow.',
        resultado: `δ̂₀ = ${f(r.completo.b[1], 2)} y δ̂₁ = ${f(r.completo.b[3], 3)}. Chow: F(2, ${r.ch.gl2}) = ${f(r.ch.F, 2)}, valor p ${f(r.ch.p, 4)}.`,
        prueba: 'Pon δ₀ = 0 y δ₁ = 0: las dos rectas se juntan y la F cae.',
      },
      fuente: 'cap. 8.3 (cambios de pendiente), 8.5 y 4.11 (pruebas de estabilidad).',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_DUM, { enfoque: 'intercepto' });
  const r = resolverDum(parametros);
  return {
    titulo: 'Variables dicótomas · Cambio de intercepto',
    definicion:
      'Una variable dicótoma (dummy) vale 1 si la observación pertenece a un grupo y 0 si no. Incluida como regresor, desplaza la recta en paralelo: δ₀ es la diferencia promedio entre grupos a igual X.',
    conceptos: [
      'Con dos grupos basta una dicótoma; el grupo con D = 0 es la base de comparación.',
      'Incluir una dicótoma por grupo y además el intercepto es la trampa de las dicótomas: multicolinealidad perfecta.',
      'Si se omite D, la recta agrupada mezcla los grupos y la diferencia queda en los residuos (o sesga β₁ si X difiere entre grupos).',
    ],
    formulas: [
      'Y = \\beta_0 + \\delta_0 D + \\beta_1 X + u',
      'E[Y\\mid X, D=1] - E[Y\\mid X, D=0] = \\delta_0',
    ],
    variables,
    choques: [
      'Δδ₀: la brecha entre las rectas cambia; con δ₀ = 0 se juntan.',
      'Δσ: con más ruido δ̂₀ es menos preciso.',
    ],
    equilibrio: 'Panel A: dos rectas paralelas separadas por δ̂₀. Panel C: la SCR cae al agregar D.',
    ejemplo: {
      parametros,
      enunciado:
        'Con β₀ = 10, δ₀ = 5, β₁ = 1.5, σ = 4 y n = 60 (mitad en cada grupo), estima el modelo con D.',
      resultado: `δ̂₀ = ${f(r.intercepto.b[1], 2)} (ee ${f(r.intercepto.ee[1], 2)}) y β̂₁ = ${f(r.intercepto.b[2], 3)}. La SCR baja de ${f(r.agrupado.scr, 1)} sin D a ${f(r.intercepto.scr, 1)} con D.`,
      prueba: 'Pon δ₀ = 0: δ̂₀ deja de ser significativo.',
    },
    fuente: 'cap. 8.1–8.2, «Dummy Variables for Changes in the Intercept Term».',
    autor: AUTOR_MADDALA,
  };
}

// ------------------------------------------------------------------ Modelos de probabilidad
function probabilidad(p: Params): Teoria {
  const variables = [
    {
      simbolo: 'Y',
      significado: 'Variable binaria: 1 si compra vivienda, 0 si no',
      tipo: 'endógena' as const,
    },
    { simbolo: 'X', significado: 'Ingreso, uniforme entre 0 y 10', tipo: 'exógena' as const },
    {
      simbolo: 'F',
      significado: 'Función de distribución: logística (logit) o normal (probit)',
      tipo: 'parámetro' as const,
    },
  ];
  if (p['enfoque'] === 'marginal') {
    const parametros = con(SIM_PROB, { enfoque: 'marginal' });
    const r = resolverProb(parametros);
    const xbar = r.m.x.reduce((s, v) => s + v, 0) / r.m.x.length;
    return {
      titulo: 'Modelos de probabilidad · Efectos marginales',
      definicion:
        'En logit y probit el coeficiente β₁ no es el cambio de la probabilidad ante un cambio de X: ese efecto depende de dónde se evalúe, porque la curva en S es más empinada en el centro.',
      conceptos: [
        '∂P/∂X = f(β₀ + β₁X)·β₁, con f la densidad: logística F(1 − F) o normal φ.',
        'El efecto es máximo donde P = 0.5 (f(0) = 0.25 en logit, ≈ 0.4 en probit) y casi nulo en las colas.',
        'Se resume en la media de X o como efecto marginal promedio en la muestra; en el MPL es constante.',
      ],
      formulas: [
        '\\dfrac{\\partial P}{\\partial X} = f(\\beta_0 + \\beta_1 X)\\,\\beta_1',
        'EMP = \\dfrac{1}{n}\\sum_{i} f(\\hat\\beta_0 + \\hat\\beta_1 x_i)\\,\\hat\\beta_1',
      ],
      variables,
      choques: [
        'Δx₀ hacia el centro de la S: el efecto crece.',
        'Δx₀ hacia las colas: el efecto tiende a 0.',
      ],
      equilibrio:
        'Panel A: la tangente en x₀ tiene pendiente igual al efecto marginal. Panel B: el efecto como campana a lo largo de X.',
      ejemplo: {
        parametros,
        enunciado:
          'Con β₀ = −4, β₁ = 0.8 (logit) y n = 200, calcula el efecto marginal en X = 5 y el promedio.',
        resultado: `Logit: ${f(efectoMarginal('logit', r.lo.b, 5), 4)} en X = 5, ${f(efectoMarginal('logit', r.lo.b, xbar), 4)} en la media y ${f(efectoMarginalPromedio('logit', r.lo.b, r.m.x), 4)} en promedio; la pendiente del MPL es ${f(r.lin.r.b[1], 4)}.`,
        prueba: 'Mueve x₀ a 0 o a 10: el efecto marginal cae a una fracción del central.',
      },
      fuente: 'cap. 8.9, «The Probit and Logit Models», y 8.10 (ejemplo ilustrativo).',
      autor: AUTOR_MADDALA,
    };
  }
  const parametros = con(SIM_PROB, { enfoque: 'comparar' });
  const r = resolverProb(parametros);
  return {
    titulo: 'Modelos de probabilidad · MPL, logit y probit',
    definicion:
      'Cuando Y solo vale 0 o 1, su esperanza es una probabilidad. El modelo lineal de probabilidad la estima con una recta; logit y probit la acotan entre 0 y 1 con una función de distribución y se estiman por máxima verosimilitud.',
    conceptos: [
      'MPL: P = β₀ + β₁X por MCO. Es fácil de leer, pero predice probabilidades fuera de [0, 1] y su error es heterocedástico.',
      'Logit usa la logística y probit la normal; dan curvas casi iguales, con coeficientes en escalas distintas.',
      'Regla de Amemiya: β̂(logit) ≈ 1.6·β̂(probit) y β̂(MPL) ≈ 0.25·β̂(logit).',
    ],
    formulas: [
      'P(Y=1\\mid X) = F(\\beta_0 + \\beta_1 X), \\qquad F_{logit}(z) = \\dfrac{1}{1+e^{-z}}',
      '\\ln L = \\sum_i \\left[y_i \\ln F_i + (1-y_i)\\ln(1-F_i)\\right]',
    ],
    variables,
    choques: [
      'Δβ₁ grande: la S se vuelve casi un escalón y el MPL se sale más de [0, 1].',
      'Δβ₁ → 0: las tres estimaciones se aplanan.',
    ],
    equilibrio:
      'Panel A: la recta del MPL cruza 0 y 1; las curvas logit y probit casi se superponen. Panel C: el máximo de ln L es el estimador.',
    ejemplo: {
      parametros,
      enunciado: 'Con β₀ = −4, β₁ = 0.8 (logit verdadero) y n = 200, estima MPL, logit y probit.',
      resultado: `Pendientes: MPL ${f(r.lin.r.b[1], 4)}, logit ${f(r.lo.b[1], 3)} y probit ${f(r.pr.b[1], 3)} (cociente logit/probit ${f(r.lo.b[1] / r.pr.b[1], 2)}). El MPL da ${r.lin.fuera} probabilidades fuera de [0, 1].`,
      prueba: 'Cambia la F verdadera a normal: logit y probit siguen casi iguales.',
    },
    fuente:
      'cap. 8.7–8.8 (variable dependiente dicótoma y MPL) y 8.9, «The Probit and Logit Models».',
    autor: AUTOR_MADDALA,
  };
}

export function teoria(sim: string, p: Params): Teoria | null {
  switch (sim) {
    case 'heterocedasticidad':
      return heterocedasticidad(p);
    case 'autocorrelacion':
      return autocorrelacion(p);
    case 'dummies':
      return dummies(p);
    case 'probabilidad':
      return probabilidad(p);
    case 'omitida':
      return omitida(p);
    case 'multicolinealidad':
      return multicolinealidad(p);
    case 'prueba-f':
      return pruebaFTeoria(p);
    case 'mco-simple':
      return mcoSimple(p);
    case 'inferencia':
      return inferencia(p);
    case 'formas-funcionales':
      return formas(p);
    default:
      return null;
  }
}
