/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Retos del Modo Desafío de Econometría 1 (Maddala, 1992): tres por simulador, en orden
 * Básico → Intermedio → Avanzado.
 *
 * Los datos son simulados con semilla fija, así que cada `medir` es determinista: llama a los mismos
 * motores con que el simulador dibuja la gráfica y la tabla. Las metas que dependen de la muestra
 * (estimaciones, estadísticos) se eligieron sobre la rejilla real de los deslizadores, y
 * desafio.spec.ts comprueba que la `solucion` las cumple con ±1,5 % y que el estado inicial no.
 */
import { Params } from '../core/tipos';
import { fInv } from '../econometria1/modelos/distribuciones';
import { scrPendiente, potencia, prediccion, eeVerdadero } from '../econometria1/modelos/simple';
import { elasticidad } from '../econometria1/modelos/formas';
import { ecmRidge, resumen, varianzas } from '../econometria1/modelos/multiple';
import { montecarloAR, montecarloH } from '../econometria1/modelos/supuestos';
import { efectoMarginal, efectoMarginalPromedio } from '../econometria1/modelos/cualitativas';
import * as MCO from '../econometria1/simuladores/mco-simple';
import * as INF from '../econometria1/simuladores/inferencia';
import * as FOR from '../econometria1/simuladores/formas-funcionales';
import * as OMI from '../econometria1/simuladores/omitida';
import * as MUL from '../econometria1/simuladores/multicolinealidad';
import * as PF from '../econometria1/simuladores/prueba-f';
import * as HET from '../econometria1/simuladores/heterocedasticidad';
import * as AR from '../econometria1/simuladores/autocorrelacion';
import * as DUM from '../econometria1/simuladores/dummies';
import * as PROB from '../econometria1/simuladores/probabilidad';
import { Reto } from './motor';

const q = (p: Params) => p as any;

/* Medidas reutilizadas. */
const mco = (p: Params) => MCO.resolver(q(p));
const elasEstimada = (p: Params) => {
  const { aj } = FOR.resolver(q(p));
  return elasticidad(FOR.forma(q(p)), aj.r.b[0], aj.r.b[1], Number(p['x0']));
};
const ratioEficienciaH = (p: Params) => {
  const mc = montecarloH(HET.pgd(q(p)), Math.round(Number(p['R'])));
  return resumen(mc.map((r) => r.bMCP)).de ** 2 / resumen(mc.map((r) => r.bMCO)).de ** 2;
};
const ratioEeAR = (p: Params) => {
  const mc = montecarloAR(AR.pgd(q(p)), Math.round(Number(p['R'])));
  return mc.reduce((s, r) => s + r.eeMCO, 0) / mc.length / resumen(mc.map((r) => r.bMCO)).de;
};
const cruceDummies = (p: Params) => {
  const b = DUM.resolver(q(p)).completo.b;
  return -b[1] / b[3];
};

export const RETOS_ECONOMETRIA1: Reto[] = [
  // ------------------------------------------------------------------ MCO simple
  {
    id: 'e1-mco-1',
    materia: 'econometria1',
    sim: 'mco-simple',
    dificultad: 'Básico',
    titulo: 'Gánale a MCO',
    enunciado:
      'Mueve tu pendiente b hasta que la suma de residuos al cuadrado de tu recta iguale la mínima, la de MCO (SCR = 555.7).',
    inicial: {},
    controles: ['bPrueba'],
    objetivos: [
      {
        etiqueta: 'SCR de tu recta',
        meta: 555.7,
        decimales: 1,
        medir: (p) => scrPendiente(mco(p).m, Number(p['bPrueba'])),
      },
    ],
    solucion: { bPrueba: 0.85 },
    explicacion:
      'La SCR de las rectas que pasan por el punto de medias es una parábola en b, y su mínimo está en β̂₁ = Sxy/Sxx. Ninguna otra pendiente deja residuos con menor suma de cuadrados: eso define a MCO.',
    pista: 'Busca el fondo de la parábola del panel B.',
  },
  {
    id: 'e1-mco-2',
    materia: 'econometria1',
    sim: 'mco-simple',
    dificultad: 'Intermedio',
    titulo: 'Mitad explicada',
    enunciado:
      'Con β₁ = 0.8 y σₓ = 15, ajusta el ruido σ para que la regresión explique la mitad de la variación de Y (R² = 0.50).',
    inicial: {},
    controles: ['sigma'],
    objetivos: [{ etiqueta: 'R²', meta: 0.5, decimales: 3, medir: (p) => mco(p).r.r2 }],
    solucion: { sigma: 15 },
    explicacion:
      'En la población R² = β₁²σₓ²/(β₁²σₓ² + σ²), que vale 0.5 con σ = β₁σₓ = 12. En esta muestra X está más dispersa que σₓ = 15 y hace falta un ruido algo mayor, cerca de σ = 15.',
    pista: 'El R² cae cuando el ruido crece frente a la variación sistemática β₁σₓ.',
  },
  {
    id: 'e1-mco-3',
    materia: 'econometria1',
    sim: 'mco-simple',
    dificultad: 'Avanzado',
    titulo: 'Pronóstico más preciso',
    enunciado:
      'En x₀ = 80 el intervalo de confianza de E[Y|x₀] es ancho. Cambia solo la dispersión de X (σₓ) para que su semiancho sea 2.6.',
    inicial: { enfoque: 'prediccion' },
    controles: ['sx'],
    objetivos: [
      {
        etiqueta: 'Semiancho de confianza t·ee(ŷ₀)',
        meta: 2.6,
        decimales: 2,
        medir: (p) => {
          const { m, r } = mco(p);
          const pr = prediccion(m, r, Number(p['x0']), Number(p['nivel']));
          return pr.tc * pr.eeMedia;
        },
      },
    ],
    solucion: { sx: 22 },
    explicacion:
      'Var(ŷ₀) = σ²[1/n + (x₀ − x̄)²/Sxx]: más dispersión de X agranda Sxx y achica el segundo término. Los residuos no cambian al reescalar X, así que solo se mueve ese término.',
    pista: 'Sube σₓ: con X más dispersa la recta queda mejor anclada lejos de la media.',
  },
  // ------------------------------------------------------------------ Inferencia
  {
    id: 'e1-inf-1',
    materia: 'econometria1',
    sim: 'inferencia',
    dificultad: 'Básico',
    titulo: 'Diez veces más preciso',
    enunciado:
      'Con σ = 10 y σₓ = 10, elige el tamaño de muestra n para que la desviación verdadera de β̂₁ sea 0.10.',
    inicial: {},
    controles: ['n'],
    objetivos: [
      {
        etiqueta: 'ee verdadero de β̂₁',
        meta: 0.1,
        decimales: 4,
        medir: (p) => eeVerdadero(INF.pgd(q(p))),
      },
    ],
    solucion: { n: 115 },
    explicacion:
      'La desviación de β̂₁ es σ/√Sxx, y Sxx ≈ nσₓ², así que cae con √n. Con σ/σₓ = 1 hace falta n cercano a 100; con la X de esta muestra, 115.',
    pista: 'Para dividir el error estándar entre √5 hay que multiplicar n por 5.',
  },
  {
    id: 'e1-inf-2',
    materia: 'econometria1',
    sim: 'inferencia',
    dificultad: 'Intermedio',
    titulo: 'Potencia del 80 %',
    enunciado:
      'Se contrasta H₀: β₁ = 0.5 cuando el verdadero es 0.8 (dos colas, α = 0.05). Elige n para que la potencia sea 0.80.',
    inicial: { enfoque: 'prueba' },
    controles: ['n'],
    objetivos: [
      {
        etiqueta: 'Potencia',
        meta: 0.8,
        decimales: 3,
        medir: (p) =>
          potencia(INF.pgd(q(p)), Number(p['b1']), Number(p['b10']), Number(p['alfa']), 'dos'),
      },
    ],
    solucion: { n: 103 },
    explicacion:
      'La potencia es la probabilidad de rechazar H₀ cuando es falsa, y depende de λ = (β₁ − b₁⁰)/ee(β̂₁). Más observaciones achican el ee y suben λ hasta que el 80 % de las muestras cae en la región de rechazo.',
    pista: 'Sube n y mira la curva de potencia en el β₁ verdadero.',
  },
  {
    id: 'e1-inf-3',
    materia: 'econometria1',
    sim: 'inferencia',
    dificultad: 'Avanzado',
    titulo: 'Una cola, menos datos',
    enunciado:
      'Pasa a la alternativa de una cola β₁ > 0.5 y busca el n más chico que aún da potencia 0.80 con el verdadero β₁ = 0.8.',
    inicial: { enfoque: 'prueba', cola: 'derecha' },
    controles: ['n'],
    objetivos: [
      {
        etiqueta: 'Potencia (una cola)',
        meta: 0.8,
        decimales: 3,
        medir: (p) =>
          potencia(INF.pgd(q(p)), Number(p['b1']), Number(p['b10']), Number(p['alfa']), 'derecha'),
      },
    ],
    solucion: { n: 88 },
    explicacion:
      'Con una cola todo α se concentra a la derecha, el valor crítico baja de t₀.₀₂₅ a t₀.₀₅ y la misma potencia se logra con menos datos. Solo es legítimo si la teoría descarta de antemano que β₁ sea menor que 0.5.',
    pista: 'El crítico de una cola es menor: baja n desde el del reto anterior.',
  },
  // ------------------------------------------------------------------ Formas funcionales
  {
    id: 'e1-for-1',
    materia: 'econometria1',
    sim: 'formas-funcionales',
    dificultad: 'Básico',
    titulo: 'Elasticidad constante',
    enunciado:
      'En el modelo log-log, cambia el coeficiente b del proceso para que la elasticidad estimada en x₀ sea 0.80.',
    inicial: {},
    controles: ['b'],
    objetivos: [{ etiqueta: 'Elasticidad estimada', meta: 0.8, decimales: 3, medir: elasEstimada }],
    solucion: { b: 0.82 },
    explicacion:
      'En ln Y = a + b·ln X el coeficiente b es la elasticidad, la misma en todo X. Por eso la estimación b̂ se lee directamente como elasticidad, sin importar x₀.',
    pista: 'En log-log, mueve b hasta cerca de 0.8.',
  },
  {
    id: 'e1-for-2',
    materia: 'econometria1',
    sim: 'formas-funcionales',
    dificultad: 'Intermedio',
    titulo: 'Elasticidad unitaria',
    enunciado:
      'En el modelo log-lin (crecimiento a tasa constante) la elasticidad cambia con X. Mueve el punto x₀ hasta que la elasticidad estimada sea 1.',
    inicial: { forma: 'loglin', ...FOR.PRESETS.loglin },
    controles: ['x0'],
    objetivos: [{ etiqueta: 'Elasticidad estimada', meta: 1, decimales: 3, medir: elasEstimada }],
    solucion: { x0: 13 },
    explicacion:
      'En ln Y = a + b·X el coeficiente b es una semielasticidad: la elasticidad es b·X y crece con X. Con b̂ ≈ 0.077 vale 1 cerca de X = 1/b̂ ≈ 13.',
    pista: 'Elasticidad = b̂·x₀: despeja x₀.',
  },
  {
    id: 'e1-for-3',
    materia: 'econometria1',
    sim: 'formas-funcionales',
    dificultad: 'Avanzado',
    titulo: 'Donde la elasticidad es 0.5',
    enunciado:
      'En el modelo lin-log, mueve el punto de evaluación x₀ hasta que la elasticidad estimada sea 0.50.',
    inicial: { forma: 'linlog', ...FOR.PRESETS.linlog },
    controles: ['x0'],
    objetivos: [{ etiqueta: 'Elasticidad estimada', meta: 0.5, decimales: 3, medir: elasEstimada }],
    solucion: { x0: 3.5 },
    explicacion:
      'En Y = a + b·ln X la elasticidad es b/Y: cae a medida que Y crece con X. Con a ≈ 2 y b ≈ 3, vale 0.5 donde Y = 6, es decir, cerca de X = e^(4/3) ≈ 3.8.',
    pista: 'La elasticidad baja con X: busca un x₀ pequeño.',
  },
  // ------------------------------------------------------------------ Variable omitida
  {
    id: 'e1-omi-1',
    materia: 'econometria1',
    sim: 'omitida',
    dificultad: 'Básico',
    titulo: 'Sesgo de 0.4',
    enunciado:
      'Con β₁ = 1, β₂ = 0.8 y s₁ = s₂ = 2, elige la correlación ρ entre X₁ y X₂ para que la regresión corta apunte a E[β̃₁] = 1.4.',
    inicial: {},
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'E[β̃₁] = β₁ + β₂ρs₂/s₁',
        meta: 1.4,
        decimales: 3,
        medir: (p) => Number(p['b1']) + OMI.resolver(q(p)).sesgo.sesgoPob,
      },
    ],
    solucion: { rho: 0.5 },
    explicacion:
      'El sesgo poblacional por omitir X₂ es β₂·ρ·s₂/s₁. Con β₂ = 0.8 y s₂/s₁ = 1, un sesgo de 0.4 exige ρ = 0.5.',
    pista: 'Divide el sesgo buscado entre β₂.',
  },
  {
    id: 'e1-omi-2',
    materia: 'econometria1',
    sim: 'omitida',
    dificultad: 'Intermedio',
    titulo: 'Sesgo hacia abajo',
    enunciado:
      'Con ρ = 0.6, cambia el efecto de la variable omitida β₂ para que la regresión corta apunte a E[β̃₁] = 0.4, por debajo del verdadero β₁ = 1.',
    inicial: {},
    controles: ['b2'],
    objetivos: [
      {
        etiqueta: 'E[β̃₁] = β₁ + β₂ρs₂/s₁',
        meta: 0.4,
        decimales: 3,
        medir: (p) => Number(p['b1']) + OMI.resolver(q(p)).sesgo.sesgoPob,
      },
    ],
    solucion: { b2: -1 },
    explicacion:
      'El signo del sesgo es el de β₂ por el de ρ: con ρ > 0, una omitida que baja Y empuja β̃₁ hacia abajo. Hace falta β₂·0.6 = −0.6, es decir, β₂ = −1.',
    pista: 'Lleva β₂ a terreno negativo.',
  },
  {
    id: 'e1-omi-3',
    materia: 'econometria1',
    sim: 'omitida',
    dificultad: 'Avanzado',
    titulo: 'El precio de lo irrelevante',
    enunciado:
      'X₂ no afecta a Y (β₂ = 0) pero se incluye igual. Elige ρ para que la varianza de β̂₁ sea 2.7 veces la de la regresión sin X₂ (FIV de la muestra).',
    inicial: { caso: 'irrelevante' },
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'FIV = Var(larga)/Var(corta)',
        meta: 2.7,
        decimales: 3,
        medir: (p) => varianzas(OMI.pgd(q(p))).fiv,
      },
    ],
    solucion: { rho: 0.75 },
    explicacion:
      'Incluir una variable irrelevante no sesga β̂₁, pero multiplica su varianza por 1/(1 − r₁₂²). Ese factor llega a 2.7 cuando r₁₂² ≈ 0.63, lo que en esta muestra ocurre con ρ = 0.75.',
    pista: 'Sube |ρ|: el costo de la irrelevante crece con la correlación.',
  },
  // ------------------------------------------------------------------ Multicolinealidad
  {
    id: 'e1-mul-1',
    materia: 'econometria1',
    sim: 'multicolinealidad',
    dificultad: 'Básico',
    titulo: 'La regla del 10',
    enunciado:
      'La regla práctica habla de multicolinealidad grave cuando el FIV supera 10. Ajusta ρ (y n, que cambia la muestra de X) para que el FIV de la muestra sea 10.',
    inicial: {},
    controles: ['rho', 'n'],
    objetivos: [
      {
        etiqueta: 'FIV de la muestra',
        meta: 10,
        decimales: 2,
        medir: (p) => varianzas(MUL.pgd(q(p))).fiv,
        zona: { eje: 'y', panel: '3' },
      },
    ],
    solucion: { rho: 0.91, n: 40 },
    explicacion:
      'El FIV es 1/(1 − r₁₂²): vale 10 cuando r₁₂² = 0.9, con una correlación cercana a 0.95. Por encima de ese punto la varianza de cada coeficiente se dispara.',
    pista: 'El FIV de 10 corresponde a |r₁₂| ≈ 0.95.',
  },
  {
    id: 'e1-mul-2',
    materia: 'econometria1',
    sim: 'multicolinealidad',
    dificultad: 'Intermedio',
    titulo: 'Más datos contra la colinealidad',
    enunciado:
      'Con ρ = 0.95 la desviación de β̂₁ es grande. Sin tocar ρ, elige el tamaño de muestra n para que sea 0.50.',
    inicial: {},
    controles: ['n'],
    objetivos: [
      {
        etiqueta: 'Desviación de β̂₁',
        meta: 0.5,
        decimales: 3,
        medir: (p) => Math.sqrt(varianzas(MUL.pgd(q(p))).larga),
      },
    ],
    solucion: { n: 182 },
    explicacion:
      'Var(β̂₁) = σ²/[S₁₁(1 − r₁₂²)]: la colinealidad infla la varianza, pero S₁₁ crece con n y la compensa. Maddala insiste en que la multicolinealidad es un problema de información escasa, y más datos la alivian.',
    pista: 'La desviación cae con √n: sube n.',
  },
  {
    id: 'e1-mul-3',
    materia: 'econometria1',
    sim: 'multicolinealidad',
    dificultad: 'Avanzado',
    titulo: 'El mejor k',
    enunciado:
      'En regresión ridge, elige la constante k que minimiza el error cuadrático medio de β̂₁: la razón ECM(ridge)/ECM(MCO) baja hasta 0.028.',
    inicial: { enfoque: 'ridge' },
    controles: ['k'],
    objetivos: [
      {
        etiqueta: 'ECM(ridge)/ECM(MCO)',
        meta: 0.028,
        decimales: 3,
        medir: (p) => {
          const [e0, e1] = ecmRidge(MUL.pgd(q(p)), [0, Number(p['k'])], Math.round(Number(p['R'])));
          return e1.ecm / e0.ecm;
        },
      },
    ],
    solucion: { k: 0.28 },
    explicacion:
      'Ridge cambia sesgo por varianza: con regresores casi colineales la varianza cae mucho más rápido de lo que sube el sesgo². El ECM baja hasta un mínimo, cerca de k = 0.3, y luego vuelve a subir cuando el sesgo pesa más.',
    pista: 'Busca el fondo de la curva de ECM del panel B.',
  },
  // ------------------------------------------------------------------ Prueba F
  {
    id: 'e1-pf-1',
    materia: 'econometria1',
    sim: 'prueba-f',
    dificultad: 'Básico',
    titulo: 'Menos señal, menos F',
    enunciado:
      'Ajusta el ruido σ para que la F de significancia conjunta baje de 8.1 a 5.0, todavía por encima del crítico al 5 % (3.35).',
    inicial: {},
    controles: ['sigma'],
    objetivos: [
      {
        etiqueta: 'F de significancia conjunta',
        meta: 5,
        decimales: 2,
        medir: (p) => PF.resolver(q(p)).f.F,
      },
    ],
    solucion: { sigma: 1.8 },
    explicacion:
      'Con los mismos errores reescalados, F crece cuando σ baja, porque los coeficientes se miden con más precisión. Mientras F supere el crítico, la conclusión de que algún regresor importa se mantiene.',
    pista: 'Sube σ de a poco.',
  },
  {
    id: 'e1-pf-2',
    materia: 'econometria1',
    sim: 'prueba-f',
    dificultad: 'Intermedio',
    titulo: 'Rendimientos crecientes',
    enunciado:
      'En la Cobb-Douglas, sube β₂ para que la prueba de H₀: β₁ + β₂ = 1 dé F = 30: rendimientos crecientes claros.',
    inicial: { restriccion: 'suma', ...PF.PRESETS.suma },
    controles: ['b2'],
    objetivos: [
      {
        etiqueta: 'F de la restricción',
        meta: 30,
        decimales: 2,
        medir: (p) => PF.resolver(q(p)).f.F,
      },
    ],
    solucion: { b2: 1 },
    explicacion:
      'F compara la SCR del modelo con la restricción impuesta con la del no restringido. Cuanto más se aleja β₁ + β₂ de 1, más empeora el ajuste restringido y más crece F.',
    pista: 'Lleva β₁ + β₂ por encima de 1.',
  },
  {
    id: 'e1-pf-3',
    materia: 'econometria1',
    sim: 'prueba-f',
    dificultad: 'Avanzado',
    titulo: 'Conjunta sí, individuales no',
    enunciado:
      'Con β₁ = β₂ = 0.3, ajusta ρ para que la F conjunta rechace con valor p 0.01 aunque las t individuales no rechacen.',
    inicial: {},
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'F / F crítico al 1 %',
        meta: 1,
        decimales: 3,
        medir: (p) => {
          const { f } = PF.resolver(q(p));
          return f.F / fInv(0.99, f.q, f.nr.gl);
        },
      },
    ],
    solucion: { rho: 0.5 },
    explicacion:
      'Con regresores muy correlacionados la muestra informa bien sobre la combinación β₁ + β₂ pero mal sobre cada uno. La elipse conjunta excluye el origen mientras el rectángulo de las t lo incluye.',
    pista: 'Cambia la correlación entre regresores y mira la F frente a su crítico al 1 %.',
  },
  // ------------------------------------------------------------------ Heterocedasticidad
  {
    id: 'e1-het-1',
    materia: 'econometria1',
    sim: 'heterocedasticidad',
    dificultad: 'Básico',
    titulo: 'Abanico detectable',
    enunciado: 'Ajusta el exponente h de la varianza para que la F de Goldfeld-Quandt valga 4.8.',
    inicial: {},
    controles: ['h'],
    objetivos: [
      {
        etiqueta: 'F de Goldfeld-Quandt',
        meta: 4.8,
        decimales: 2,
        medir: (p) => HET.resolver(q(p)).gq.F,
      },
    ],
    solucion: { h: 1.4 },
    explicacion:
      'Goldfeld-Quandt divide la SCR de las X altas entre la de las X bajas: si Var(u) = σ²Xʰ, la razón crece con h. Con h = 0 rondaría 1.',
    pista: 'Baja h desde 2.',
  },
  {
    id: 'e1-het-2',
    materia: 'econometria1',
    sim: 'heterocedasticidad',
    dificultad: 'Intermedio',
    titulo: 'White no rechaza por poco',
    enunciado:
      'Ajusta h para que el estadístico de White baje a nR² = 5.8, apenas debajo de su crítico al 5 % (χ²₂ = 5.99).',
    inicial: {},
    controles: ['h'],
    objetivos: [
      { etiqueta: 'nR² de White', meta: 5.8, decimales: 2, medir: (p) => HET.resolver(q(p)).wh.LM },
    ],
    solucion: { h: 1.5 },
    explicacion:
      'La prueba de White regresa e² sobre X y X², y nR² mide cuánto explica X la dispersión de los residuos. Con h menor el abanico se cierra y la prueba pierde fuerza hasta no rechazar.',
    pista: 'Baja h hasta que el abanico apenas se note.',
  },
  {
    id: 'e1-het-3',
    materia: 'econometria1',
    sim: 'heterocedasticidad',
    dificultad: 'Avanzado',
    titulo: 'MCP a mitad de varianza',
    enunciado:
      'En el Monte Carlo, elige h para que la varianza de β̂₁ por MCP factible sea el 45 % de la de MCO.',
    inicial: { enfoque: 'correccion' },
    controles: ['h'],
    objetivos: [
      { etiqueta: 'Var(MCP)/Var(MCO)', meta: 0.45, decimales: 3, medir: ratioEficienciaH },
    ],
    solucion: { h: 1.8 },
    explicacion:
      'MCP pondera cada observación por 1/σᵢ²: cuanto más desigual la varianza, más gana frente a MCO. Con h = 0 la razón es casi 1 y cae al crecer h.',
    pista: 'Sube h desde 0 y mira el ancho de los dos histogramas.',
  },
  // ------------------------------------------------------------------ Autocorrelación
  {
    id: 'e1-ar-1',
    materia: 'econometria1',
    sim: 'autocorrelacion',
    dificultad: 'Básico',
    titulo: 'DW en 1.5',
    enunciado:
      'Ajusta la autocorrelación ρ de los errores para que el estadístico de Durbin-Watson de la muestra sea 1.50.',
    inicial: {},
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'Durbin-Watson',
        meta: 1.5,
        decimales: 3,
        medir: (p) => AR.resolver(q(p)).dw,
        zona: { eje: 'x', panel: '3' },
      },
    ],
    solucion: { rho: 0.45 },
    explicacion:
      'DW ≈ 2(1 − ρ̂), así que 1.5 corresponde a una autocorrelación de los residuos cercana a 0.25. El ρ de los errores es un poco mayor, porque los residuos de MCO subestiman la autocorrelación en muestras chicas.',
    pista: 'Baja ρ desde 0.7.',
  },
  {
    id: 'e1-ar-2',
    materia: 'econometria1',
    sim: 'autocorrelacion',
    dificultad: 'Intermedio',
    titulo: 'Residuos que alternan',
    enunciado:
      'Con autocorrelación negativa los residuos cambian de signo cada período. Ajusta ρ para que el DW sea 3.',
    inicial: {},
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'Durbin-Watson',
        meta: 3,
        decimales: 3,
        medir: (p) => AR.resolver(q(p)).dw,
        zona: { eje: 'x', panel: '3' },
      },
    ],
    solucion: { rho: -0.5 },
    explicacion:
      'Con ρ < 0 cada residuo tiende a tener el signo contrario al anterior, las diferencias eₜ − eₜ₋₁ son grandes y el DW sube por encima de 2. Un DW de 3 corresponde a ρ̂ ≈ −0.5.',
    pista: 'Lleva ρ a valores negativos.',
  },
  {
    id: 'e1-ar-3',
    materia: 'econometria1',
    sim: 'autocorrelacion',
    dificultad: 'Avanzado',
    titulo: 'El ee que engaña',
    enunciado:
      'En el Monte Carlo, ajusta ρ para que el ee promedio de MCO sea solo el 75 % de la dispersión real de β̂₁.',
    inicial: { enfoque: 'correccion' },
    controles: ['rho'],
    objetivos: [
      {
        etiqueta: 'ee promedio / desviación real (MCO)',
        meta: 0.75,
        decimales: 3,
        medir: ratioEeAR,
      },
    ],
    solucion: { rho: 0.35 },
    explicacion:
      'Con errores y regresor que se mueven lento en el tiempo, la fórmula clásica de la varianza de MCO ignora la covarianza entre errores y subestima la dispersión real. Cuanto mayor es ρ, más optimistas son las pruebas t.',
    pista: 'Con ρ = 0 la razón ronda 1: súbelo.',
  },
  // ------------------------------------------------------------------ Dicótomas
  {
    id: 'e1-dum-1',
    materia: 'econometria1',
    sim: 'dummies',
    dificultad: 'Básico',
    titulo: 'Brecha de 10',
    enunciado:
      'Ajusta el cambio de intercepto δ₀ para que la recta estimada del grupo B quede 10 unidades por encima de la del grupo A.',
    inicial: {},
    controles: ['d0'],
    objetivos: [
      {
        etiqueta: 'δ̂₀ estimado',
        meta: 10,
        decimales: 2,
        medir: (p) => DUM.resolver(q(p)).intercepto.b[1],
      },
    ],
    solucion: { d0: 8.5 },
    explicacion:
      'Con pendiente común, δ̂₀ es la distancia vertical entre las dos rectas paralelas. Estima a δ₀ con un error de muestreo, así que el δ₀ verdadero que lo produce no es exactamente 10.',
    pista: 'Sube δ₀ y mira la brecha entre las rectas.',
  },
  {
    id: 'e1-dum-2',
    materia: 'econometria1',
    sim: 'dummies',
    dificultad: 'Intermedio',
    titulo: 'Rectas que se cruzan',
    enunciado:
      'El grupo B parte 5 unidades arriba. Ajusta el cambio de pendiente δ₁ para que las rectas estimadas se crucen en X = 9.5.',
    inicial: { enfoque: 'pendiente' },
    controles: ['d1'],
    objetivos: [{ etiqueta: 'X del cruce = −δ̂₀/δ̂₁', meta: 9.5, decimales: 2, medir: cruceDummies }],
    solucion: { d1: -0.7 },
    explicacion:
      'Las rectas se cortan donde δ̂₀ + δ̂₁X = 0, es decir, en X = −δ̂₀/δ̂₁. Con δ̂₀ positivo el cruce exige una pendiente menor en B, δ₁ negativo.',
    pista: 'Lleva δ₁ a valores negativos.',
  },
  {
    id: 'e1-dum-3',
    materia: 'econometria1',
    sim: 'dummies',
    dificultad: 'Avanzado',
    titulo: 'Chow en el borde',
    enunciado:
      'Ajusta δ₀ y δ₁ para que la prueba de Chow quede justo en su valor crítico al 5 %: dudosa estabilidad.',
    inicial: { enfoque: 'pendiente' },
    controles: ['d0', 'd1'],
    objetivos: [
      {
        etiqueta: 'F de Chow / F crítico',
        meta: 1,
        decimales: 3,
        medir: (p) => {
          const { ch } = DUM.resolver(q(p));
          return ch.F / fInv(1 - Number(p['alfa']), ch.gl1, ch.gl2);
        },
      },
    ],
    solucion: { d0: 0, d1: 0.1 },
    explicacion:
      'Chow compara la SCR de una sola recta con la suma de las SCR por grupo. Con diferencias chicas entre grupos el ajuste conjunto casi no empeora y la F se acerca al crítico.',
    pista: 'Lleva δ₀ y δ₁ cerca de cero.',
  },
  // ------------------------------------------------------------------ Modelos de probabilidad
  {
    id: 'e1-prob-1',
    materia: 'econometria1',
    sim: 'probabilidad',
    dificultad: 'Básico',
    titulo: 'La recta que resume la S',
    enunciado:
      'Ajusta la pendiente β₁ del proceso logit para que la recta del MPL suba 0.12 de probabilidad por cada unidad de ingreso.',
    inicial: {},
    controles: ['b1'],
    objetivos: [
      {
        etiqueta: 'Pendiente del MPL',
        meta: 0.12,
        decimales: 4,
        medir: (p) => PROB.resolver(q(p)).lin.r.b[1],
      },
    ],
    solucion: { b1: 0.7 },
    explicacion:
      'El MPL aproxima la curva en S con una recta; cerca del centro su pendiente ronda β₁/4, la regla de Amemiya. Cuando la muestra llega a las colas planas, la recta queda menos empinada que eso.',
    pista: 'Baja β₁: la S se vuelve más suave y la recta también.',
  },
  {
    id: 'e1-prob-2',
    materia: 'econometria1',
    sim: 'probabilidad',
    dificultad: 'Intermedio',
    titulo: 'Efecto en la cola',
    enunciado:
      'Mueve el punto de evaluación x₀ hasta que el efecto marginal del logit sea 0.10: un tercio del máximo.',
    inicial: { enfoque: 'marginal' },
    controles: ['x0'],
    objetivos: [
      {
        etiqueta: '∂P/∂X en x₀, logit',
        meta: 0.1,
        decimales: 4,
        medir: (p) => efectoMarginal('logit', PROB.resolver(q(p)).lo.b, Number(p['x0'])),
      },
    ],
    solucion: { x0: 7.5 },
    explicacion:
      'El efecto marginal del logit es F(1 − F)·β₁: máximo, β₁/4, en el centro de la S y cada vez menor hacia las colas. Por eso un mismo aumento del ingreso cambia poco la probabilidad cuando ya es casi 0 o casi 1.',
    pista: 'Aléjate del centro de la curva en S.',
  },
  {
    id: 'e1-prob-3',
    materia: 'econometria1',
    sim: 'probabilidad',
    dificultad: 'Avanzado',
    titulo: 'Efecto promedio de 0.1',
    enunciado:
      'Ajusta la pendiente β₁ del proceso para que el efecto marginal promedio del logit estimado sea 0.10.',
    inicial: { enfoque: 'marginal' },
    controles: ['b1'],
    objetivos: [
      {
        etiqueta: 'Efecto marginal promedio, logit',
        meta: 0.1,
        decimales: 4,
        medir: (p) => {
          const { lo, m } = PROB.resolver(q(p));
          return efectoMarginalPromedio('logit', lo.b, m.x);
        },
      },
    ],
    solucion: { b1: 1.45 },
    explicacion:
      'El efecto marginal promedio resume en un número cuánto sube la probabilidad por unidad de X en la muestra, y suele parecerse a la pendiente del MPL. No es β̂₁, porque cada observación aporta f(β̂₀ + β̂₁xᵢ)·β̂₁.',
    pista: 'El efecto crece con β₁ mientras la S no se vuelva un escalón.',
  },
];
