/**
 * Fichas de teoría de Macro 3 (crecimiento económico). Los números de cada ejercicio los calcula el
 * propio motor, así que coinciden con la gráfica al pulsar «Cargar en la gráfica».
 */
import { fmt } from '../core/formato';
import { Params, Teoria } from '../core/tipos';
import { estadoEstacionario } from './modelos/solow';
import { gammaAK, trayectoria as trayectoriaAK } from './modelos/ak';
import { resolver as resolverAK } from './modelos/akOptimo';
import { capitalEstacionario, resolverRomer } from './modelos/romer86';
import { SIM as SIM_SOLOW, escenarios as escSolow } from './simuladores/solow';
import { SIM as SIM_AK, pais } from './simuladores/ak';
import { SIM as SIM_AKT, escenarios as escAKT } from './simuladores/ak-tecnologia';
import { SIM as SIM_R86, frankel, romer } from './simuladores/romer86';
import { estadoEstacionario as ssRamsey, transicion as trRamsey } from './modelos/ramsey';
import { SIM as SIM_RAM } from './simuladores/ramsey';
import { SIM as SIM_RAMT } from './simuladores/ramsey-tecnologia';
import { escenariosRamsey } from './simuladores/_ramsey';
import { resolver as resolverR90 } from './modelos/romer90';
import { resolver as resolverSch } from './modelos/schumpeter';
import { estadoEstacionario as ssAH, transicion as trAH } from './modelos/aghionHowitt';
import { enEstado as enEstadoV, estadoEstacionario as ssV } from './modelos/ventura';
import { SIM as SIM_R90, params as paramsR90 } from './simuladores/romer90';
import { SIM as SIM_SCH, params as paramsSch } from './simuladores/schumpeter';
import { SIM as SIM_AH, T_AH, escenariosAH } from './simuladores/aghion-howitt';
import { SIM as SIM_VEN, params as paramsV } from './simuladores/ventura';
import { AUTOR_AH, AUTOR_SALA } from './simuladores/_comun';

const f = (v: number, d = 2): string => fmt(v, d);
const pc = (v: number, d = 2): string => `${(v * 100).toFixed(d)} %`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const con = (sim: { defecto: Params }, cambios: Params): any => ({ ...sim.defecto, ...cambios });

// ------------------------------------------------------------------ Solow-Swan
function solow(): Teoria {
  const parametros = con(SIM_SOLOW, { choque: 'ahorro', ds: 0.15, dn: 0, dA: 0 });
  const [b, n] = escSolow(parametros);
  const r0 = estadoEstacionario(b);
  const r1 = estadoEstacionario(n);
  return {
    titulo: 'Modelo de crecimiento de Solow-Swan',
    definicion:
      'La economía ahorra una fracción constante s de su producto y la invierte en capital. Como cada unidad adicional de capital rinde menos que la anterior, ' +
      'la acumulación se frena por sí sola: el capital por trabajador efectivo converge a un estado estacionario k* y, a largo plazo, solo el progreso técnico g hace crecer el producto por trabajador.',
    conceptos: [
      'Diagrama de Sala-i-Martin: la tasa de crecimiento γₖ es la distancia vertical entre la curva de ahorro s·A·k^(α−1) (decreciente) y la recta n + g + δ. Cuanto más lejos de k* por debajo, más rápido se crece: convergencia condicional.',
      'Más ahorro eleva k* e y* (efecto de nivel), pero no la tasa de crecimiento de largo plazo. Durante la transición la economía crece más que g.',
      'Regla de oro: el consumo de estado estacionario es máximo cuando f′(k) = n + g + δ, es decir, con s = α en Cobb-Douglas. Ahorrar por encima de α es ineficiente dinámicamente.',
    ],
    formulas: [
      '\\dot k = s\\,A k^{\\alpha} - (n + g + \\delta)\\,k, \\qquad \\gamma_k = s\\,A\\,k^{\\alpha-1} - (n+g+\\delta)',
      'k^{*} = \\left(\\dfrac{sA}{n + g + \\delta}\\right)^{\\frac{1}{1-\\alpha}}, \\qquad \\beta = (1-\\alpha)(n+g+\\delta)',
    ],
    variables: [
      {
        simbolo: 'k,\\; y',
        significado: 'Capital y producto por trabajador efectivo',
        tipo: 'endógena',
      },
      {
        simbolo: '\\gamma_k',
        significado: 'Tasa de crecimiento del capital por trabajador efectivo',
        tipo: 'endógena',
      },
      { simbolo: 's', significado: 'Tasa de ahorro (constante)', tipo: 'exógena' },
      {
        simbolo: 'n,\\; g',
        significado: 'Crecimiento de la población y del progreso técnico',
        tipo: 'exógena',
      },
      {
        simbolo: 'A',
        significado: 'Nivel de la productividad total de los factores',
        tipo: 'exógena',
      },
      {
        simbolo: '\\alpha,\\; \\delta',
        significado: 'Participación del capital y depreciación',
        tipo: 'parámetro',
      },
      { simbolo: '\\beta', significado: 'Velocidad de convergencia', tipo: 'endógena' },
    ],
    choques: [
      'Δs: la curva de ahorro sube; k* e y* aumentan y durante la transición el crecimiento supera a g.',
      'Δn: la recta n + g + δ sube; k* cae (hay que equipar a más trabajadores nuevos).',
      'ΔA: la producción y la curva de ahorro suben; efecto de nivel.',
      'k₀/k* < 1: la economía parte por debajo de su estado estacionario y converge desde abajo.',
    ],
    equilibrio:
      'El estado estacionario está donde la inversión s·A·f(k) corta a la reposición (n + g + δ)·k (panel B), o, equivalentemente, donde la curva de ahorro corta la recta n + g + δ (panel C). ' +
      'En el panel D el ln del producto por trabajador se acerca a una recta de pendiente g.',
    ejemplo: {
      parametros,
      enunciado:
        'Con A = 1, α = 0.5, s = 0.3, n = 0.05, g = 0.02 y δ = 0.08 (n + g + δ = 0.15), pulsa «+ Tasa de ahorro» (Δs = +0.15, s = 0.45).',
      resultado:
        `Inicialmente k* = ${f(r0.k)}, y* = ${f(r0.y)} y c* = ${f(r0.c)}. Con s = 0.45: k* = ${f(r1.k)}, y* = ${f(r1.y)} y c* = ${f(r1.c)}. ` +
        `La regla de oro es s = ${f(r1.sOro)} con c = ${f(r1.cOro, 3)}. La mitad de la transición tarda ${f(r1.vidaMedia, 1)} períodos.`,
      prueba:
        'Lleva Δs a +0.2 (s = 0.5): el estado estacionario coincide con la estrella de la regla de oro. En el panel D mira cómo la senda azul se separa de la gris y se vuelve paralela.',
    },
    fuente:
      'cap. 1, «El modelo neoclásico de crecimiento de Solow-Swan» (estado estacionario, regla de oro, transición y convergencia); Aghion y Howitt (2009), sección 1.2.',
    autor: AUTOR_SALA,
  };
}

// ------------------------------------------------------------------ AK con ahorro constante
function ak(p: Params): Teoria {
  if (p['tecnologia'] === 'sobelow') {
    const parametros = con(SIM_AK, { tecnologia: 'sobelow', s2: 0.2, k02: 0.1 });
    const t1 = trayectoriaAK(pais(parametros, 1), 1, parametros.T);
    const t2 = trayectoriaAK(pais(parametros, 2), parametros.k02, parametros.T);
    return {
      titulo: 'Función de producción «Sobelow»: AK + neoclásica',
      definicion:
        'La función y = A·k + B·k^α combina una parte AK con una neoclásica. El producto medio del capital cae con k, pero nunca por debajo de A: los rendimientos son decrecientes sin agotarse (no se cumple la condición de Inada en el infinito).',
      conceptos: [
        'Si s·A > δ + n la curva de ahorro nunca corta a δ + n: el crecimiento es perpetuo y tiende a s·A − (δ + n).',
        'Hay transición: los países pobres crecen más rápido que los ricos con los mismos parámetros (convergencia condicional) y aun así el crecimiento de largo plazo es endógeno.',
        'Si s·A < δ + n la curva corta a δ + n y el modelo se comporta como Solow, con estado estacionario.',
      ],
      formulas: [
        '\\gamma_k = s\\left(A + B k^{\\alpha-1}\\right) - (\\delta + n) \\;\\xrightarrow{k\\to\\infty}\\; sA - (\\delta+n)',
      ],
      variables: [
        { simbolo: 'k', significado: 'Capital por trabajador', tipo: 'endógena' },
        {
          simbolo: 'A,\\; B',
          significado: 'Pesos de la parte AK y de la parte neoclásica',
          tipo: 'parámetro',
        },
        { simbolo: 's', significado: 'Tasa de ahorro', tipo: 'exógena' },
        {
          simbolo: '\\delta + n',
          significado: 'Depreciación más crecimiento de la población',
          tipo: 'exógena',
        },
      ],
      choques: [
        's₂ y k₀ del país 2: compara dos economías que solo difieren en su punto de partida o en su ahorro.',
      ],
      equilibrio:
        'No hay estado estacionario cuando s·A > δ + n: la economía se acerca a una senda de crecimiento constante.',
      ejemplo: {
        parametros,
        enunciado:
          'Con A = 0.5, B = 1, α = 0.5, s = 0.2 y δ + n = 0.06, compara el país 1 (k₀ = 1) con un país 2 igual pero con k₀ = 0.1.',
        resultado:
          `El país pobre arranca creciendo a ${pc(t2[0].gy)} y el rico a ${pc(t1[0].gy)}; en t = 60 ambos crecen cerca de ${pc(gammaAK(pais(parametros, 1)))}. ` +
          `La brecha de ln y pasa de ${f(t1[0].lnY - t2[0].lnY, 3)} a ${f(t1[t1.length - 1].lnY - t2[t2.length - 1].lnY, 3)}.`,
        prueba:
          'Baja A hasta que s·A < δ + n (A < 0.30): aparece k* y el crecimiento de largo plazo se vuelve cero.',
      },
      fuente:
        'cap. 2.4, «Crecimiento endógeno con rendimientos decrecientes del capital (1): la función de producción "Sobelow"».',
      autor: AUTOR_SALA,
    };
  }
  const parametros = con(SIM_AK, { tecnologia: 'ak' });
  const g1 = gammaAK(pais(parametros, 1));
  const g2 = gammaAK(pais(parametros, 2));
  return {
    titulo: 'Modelo AK con tasa de ahorro constante',
    definicion:
      'Si el capital se entiende en sentido amplio (físico, humano, conocimiento), puede no tener rendimientos decrecientes: y = A·k. Entonces el producto medio del capital es constante y la economía crece para siempre a la tasa s·A − (δ + n), sin necesidad de progreso técnico exógeno.',
    conceptos: [
      'La curva de ahorro s·A es horizontal: la tasa de crecimiento no depende de k, así que no hay transición ni estado estacionario.',
      'Una tasa de ahorro mayor eleva el crecimiento para siempre (efecto de tasa), no solo el nivel como en Solow.',
      'No predice convergencia: países con los mismos parámetros mantienen su brecha y con distinto ahorro divergen. Es el modelo de Harrod-Domar con pleno empleo.',
    ],
    formulas: ['y = A\\,k \\;\\Rightarrow\\; \\gamma_y = \\gamma_k = s\\,A - (\\delta + n)'],
    variables: [
      { simbolo: 'k,\\; y', significado: 'Capital y producto por trabajador', tipo: 'endógena' },
      { simbolo: '\\gamma', significado: 'Tasa de crecimiento', tipo: 'endógena' },
      {
        simbolo: 'A',
        significado: 'Producto medio y marginal del capital (constante)',
        tipo: 'parámetro',
      },
      { simbolo: 's', significado: 'Tasa de ahorro', tipo: 'exógena' },
      {
        simbolo: '\\delta + n',
        significado: 'Depreciación más crecimiento de la población',
        tipo: 'exógena',
      },
    ],
    choques: [
      'Δs o ΔA: cambian permanentemente la tasa de crecimiento.',
      's₂: un segundo país con otro ahorro diverge del primero.',
    ],
    equilibrio:
      'Panel A: la distancia vertical entre s·A y δ + n es la tasa de crecimiento, igual para cualquier k. Panel B: ln y son rectas.',
    ejemplo: {
      parametros,
      enunciado:
        'Con A = 0.5, δ = 0.05 y n = 0.01, el país 1 ahorra s = 0.2 y el país 2 ahorra 0.15 y parte con k₀ = 0.25.',
      resultado: `El país 1 crece a ${pc(g1)} y el 2 a ${pc(g2)} desde el primer período y para siempre: la brecha crece en ${pc(g1 - g2)} por período.`,
      prueba: 'Iguala s₂ a s: las dos rectas de ln y quedan paralelas (la brecha no se cierra).',
    },
    fuente:
      'cap. 2.1, «El modelo más simple de crecimiento endógeno: tecnología AK»; Aghion y Howitt (2009), secciones 2.1–2.2.',
    autor: AUTOR_SALA,
  };
}

// ------------------------------------------------------------------ AK con hogares que optimizan
function akTecnologia(p: Params): Teoria {
  const humano = p['modelo'] === 'humano';
  const parametros = con(
    SIM_AKT,
    humano ? { modelo: 'humano', A: 0.22, choque: 'ninguno' } : { choque: 'impuesto', dtau: 0.25 },
  );
  const [b, q] = escAKT(parametros);
  const r0 = resolverAK(b);
  const r1 = resolverAK(q);
  return {
    titulo: humano ? 'AK con capital físico y humano' : 'Tecnología AK con hogares que optimizan',
    definicion: humano
      ? 'La producción usa capital físico y humano, Y = A·K^α·H^(1−α), y ambos se acumulan con el producto. Con la proporción óptima H/K = (1 − α)/α los dos rinden lo mismo y la economía se comporta como AK con Ã = A·α^α(1 − α)^(1−α).'
      : 'Los hogares eligen cuánto consumir y ahorrar maximizando su utilidad (como en Ramsey), pero la tecnología es AK. El crecimiento ya no depende de una tasa de ahorro dada sino de la paciencia (ρ), del deseo de suavizar el consumo (θ) y del rendimiento del capital.',
    conceptos: [
      'Ecuación de Euler: γ = (r − ρ)/θ con r = A − δ constante. El consumo, el capital y el producto crecen a γ desde el primer instante (no hay transición).',
      'En el plano (k, c) la senda óptima es un rayo c = (A − δ − n − γ)·k por debajo de la recta k̇ = 0; un choque hace saltar c al nuevo rayo.',
      'No hay externalidades: el mercado coincide con el planificador. Un impuesto a la renta del capital reduce r y el crecimiento para siempre.',
    ],
    formulas: [
      '\\gamma = \\dfrac{(1-\\tau)(A-\\delta) - \\rho}{\\theta}, \\qquad \\dfrac{c}{k} = A - \\delta - n - \\gamma',
      '\\rho - n > (1-\\theta)\\,\\gamma \\quad (\\text{transversalidad})',
    ],
    variables: [
      { simbolo: 'c,\\; k', significado: 'Consumo y capital por trabajador', tipo: 'endógena' },
      {
        simbolo: '\\gamma',
        significado: 'Tasa de crecimiento común de c, k e y',
        tipo: 'endógena',
      },
      { simbolo: 'r', significado: 'Rendimiento privado neto del capital', tipo: 'endógena' },
      { simbolo: '\\rho', significado: 'Tasa de descuento (impaciencia)', tipo: 'parámetro' },
      {
        simbolo: '\\theta',
        significado: 'Inversa de la elasticidad de sustitución intertemporal',
        tipo: 'parámetro',
      },
      { simbolo: '\\tau', significado: 'Impuesto a la renta del capital', tipo: 'exógena' },
      {
        simbolo: 'A,\\; \\delta,\\; n',
        significado: 'Productividad, depreciación y población',
        tipo: 'exógena',
      },
    ],
    choques: [
      'Δτ: baja el rendimiento privado y la tasa de crecimiento.',
      'Δρ < 0: hogares más pacientes ahorran más y crecen más.',
      'Δθ: más deseo de suavizar el consumo reduce la respuesta del crecimiento al rendimiento.',
      'ΔA: más productividad, más crecimiento (efecto de tasa).',
    ],
    equilibrio:
      'Panel B: el crecimiento está donde la recta de Euler r = ρ + θγ corta el rendimiento del capital. Panel A: la economía se desliza por el rayo óptimo.',
    ejemplo: humano
      ? {
          parametros,
          enunciado:
            'Con A = 0.22, α = 0.3, δ = 0.03, n = 0.01, ρ = 0.03 y θ = 2 en la variante de capital humano.',
          resultado: `Ã = ${f(r1.At, 4)}, H/K óptimo = ${f(r1.hK ?? NaN, 3)} y el crecimiento es ${pc(r1.gamma)}; la tasa de ahorro es ${f(r1.s, 3)}.`,
          prueba:
            'Mueve α: Ã es mínimo con α = 0.5 (α^α·(1 − α)^(1−α) = 0.5) y aumenta hacia los extremos; mira cómo cambian Ã y γ en la tabla.',
        }
      : {
          parametros,
          enunciado:
            'Con A = 0.12, δ = 0.03, n = 0.01, ρ = 0.03 y θ = 2, el gobierno introduce un impuesto del 25 % a la renta del capital (Δτ = +0.25).',
          resultado:
            `Sin impuesto r = ${f(r0.r, 4)} y γ = ${pc(r0.gamma)}. Con τ = 0.25, r = ${f(r1.r, 4)} y γ = ${pc(r1.gamma)}; ` +
            `el consumo salta de c/k = ${f(r0.cK, 4)} a ${f(r1.cK, 4)} y la tasa de ahorro baja de ${f(r0.s, 3)} a ${f(r1.s, 3)}.`,
          prueba:
            'En el panel B la recta verde baja y corta a la de Euler más a la izquierda; la estrella naranja marca lo que haría el planificador.',
        },
    fuente:
      'cap. 5, «Modelos simples de crecimiento endógeno: el modelo AK» (familias productoras, mercado, planificador y 5.7, capital humano); Aghion y Howitt (2009), sección 2.3.',
    autor: AUTOR_SALA,
  };
}

// ------------------------------------------------------------------ Romer (1986)
function romer86(p: Params): Teoria {
  if (p['enfoque'] === 'frankel') {
    const parametros = con(SIM_R86, { enfoque: 'frankel', eta: 0.4 });
    const q = frankel(parametros);
    const Ks = capitalEstacionario(q)!;
    return {
      titulo: 'Externalidades del capital: los tres casos de Frankel',
      definicion:
        'Cada empresa produce con y_j = A·k_j^α, pero la productividad A = A₀·K^η depende del capital agregado: al invertir, las empresas aprenden y ese conocimiento se desborda a las demás. En agregado Y = A·K^(α+η).',
      conceptos: [
        'α + η < 1: el aprendizaje no alcanza a compensar los rendimientos decrecientes; hay estado estacionario estable y el crecimiento se agota.',
        'α + η = 1: rendimientos sociales constantes; la economía es AK y crece a s·A − δ para siempre.',
        'α + η > 1: rendimientos crecientes; el estado estacionario es inestable y el crecimiento se acelera (o la economía colapsa).',
      ],
      formulas: [
        'g_K = s\\,A\\,K^{\\alpha+\\eta-1} - \\delta, \\qquad K^{*} = \\left(\\dfrac{sA}{\\delta}\\right)^{\\frac{1}{1-\\alpha-\\eta}}',
      ],
      variables: [
        { simbolo: 'K', significado: 'Capital agregado', tipo: 'endógena' },
        { simbolo: 'g_K', significado: 'Tasa de crecimiento del capital', tipo: 'endógena' },
        { simbolo: '\\alpha', significado: 'Participación privada del capital', tipo: 'parámetro' },
        { simbolo: '\\eta', significado: 'Intensidad de la externalidad', tipo: 'parámetro' },
        { simbolo: 's,\\; \\delta', significado: 'Ahorro y depreciación', tipo: 'exógena' },
      ],
      choques: [
        'η: cambia el caso. Pasa de 0.4 a 0.6 (constantes) y a 0.8 (crecientes) y mira el panel A.',
        'K₀: con rendimientos crecientes decide si la economía explota o colapsa.',
      ],
      equilibrio:
        'Panel A: el corte de la curva de ahorro con δ es K*; es estable si la curva corta desde arriba (decreciente) e inestable si corta desde abajo.',
      ejemplo: {
        parametros,
        enunciado: 'Con A = 0.5, s = 0.2, δ = 0.05, α = 0.4 y η = 0.4 (α + η = 0.8).',
        resultado: `K* = (s·A/δ)^(1/0.2) = ${f(Ks, 3)}: la economía converge allí y el crecimiento se apaga.`,
        prueba:
          'Sube η a 0.6: la curva de ahorro se vuelve horizontal y la tasa queda fija en 5 %. Súbelo a 0.8: el crecimiento se acelera.',
      },
      fuente:
        'cap. 2.2, «El modelo de Romer (1986): externalidades del capital»; Aghion y Howitt (2009), sección 2.2.',
      autor: AUTOR_SALA,
    };
  }
  const parametros = con(SIM_R86, { enfoque: 'romer', sigma: 1.5 });
  const r = resolverRomer(romer(parametros));
  const r0 = resolverRomer({ ...romer(parametros), sigma: 0 });
  return {
    titulo: 'Romer (1986): aprendizaje por la práctica',
    definicion:
      'Las empresas aprenden produciendo: el conocimiento es proporcional al capital agregado y nadie paga por él. Con rendimientos sociales constantes la economía crece a tasa constante, pero como cada empresa ignora el efecto de su inversión sobre las demás, el mercado invierte y crece menos que el óptimo.',
    conceptos: [
      'El rendimiento privado (α·A·L^(1−α) − δ) es menor que el social (A·L^(1−α) − δ): la economía de mercado crece menos que la del planificador.',
      'Un subsidio a la renta (o a la compra) del capital de σ = (1 − α)/α, pagado con impuestos de suma fija, hace que el mercado replique al planificador.',
      'Efecto escala: más trabajadores, más conocimiento compartido y más crecimiento. Es una predicción que la evidencia no respalda.',
    ],
    formulas: [
      '\\gamma = \\dfrac{\\alpha A L^{1-\\alpha} - \\delta - \\rho}{\\theta} \\;<\\; \\gamma^{*} = \\dfrac{A L^{1-\\alpha} - \\delta - \\rho}{\\theta}',
      '\\sigma^{*} = \\dfrac{1-\\alpha}{\\alpha}',
    ],
    variables: [
      {
        simbolo: '\\gamma,\\; \\gamma^{*}',
        significado: 'Crecimiento de mercado y del planificador',
        tipo: 'endógena',
      },
      { simbolo: 'L', significado: 'Población (escala de la economía)', tipo: 'exógena' },
      { simbolo: '\\alpha', significado: 'Participación privada del capital', tipo: 'parámetro' },
      {
        simbolo: '\\rho,\\; \\theta',
        significado: 'Preferencias: descuento y suavizamiento',
        tipo: 'parámetro',
      },
      { simbolo: '\\sigma', significado: 'Subsidio a la renta del capital', tipo: 'exógena' },
    ],
    choques: [
      'σ: acerca el rendimiento privado al social.',
      'L: mueve la economía a lo largo de las curvas del panel B (efecto escala).',
    ],
    equilibrio:
      'Panel A: cada crecimiento está donde la recta de Euler corta el rendimiento correspondiente (privado o social).',
    ejemplo: {
      parametros,
      enunciado:
        'Con A = 0.15, α = 0.4, L = 1, δ = 0.02, ρ = 0.02 y θ = 2, el gobierno subsidia la renta del capital con σ = 1.5.',
      resultado:
        `Sin subsidio el mercado crece a ${pc(r0.gMercado)} y el planificador a ${pc(r0.gPlan)}. ` +
        `Con σ = (1 − α)/α = ${f(r.sigmaOpt, 2)}, el rendimiento privado sube a ${f(r.rMercado, 4)} = social y el mercado crece a ${pc(r.gMercado)}.`,
      prueba:
        'Baja σ a 0: la recta verde cae y el punto de mercado se separa de la estrella. Luego sube L y mira cómo crecen ambos.',
    },
    fuente:
      'cap. 7, «El aprendizaje por la práctica y el desbordamiento del conocimiento» (mercado, planificador, efectos de escala y política); Aghion y Howitt (2009), sección 2.3.',
    autor: AUTOR_SALA,
  };
}

// ------------------------------------------------------------------ Ramsey-Cass-Koopmans
function ramsey(p: Params, tecnologia: boolean): Teoria {
  const choque = p['escenario'] === 'choque';
  const sim = tecnologia ? SIM_RAMT : SIM_RAM;
  const parametros = choque
    ? con(
        sim,
        tecnologia
          ? { escenario: 'choque', choque: 'progreso', dA: 0, drho: 0, dx: 0.01 }
          : { escenario: 'choque', choque: 'paciencia', dA: 0, drho: -0.01, dn: 0 },
      )
    : con(sim, { escenario: 'transicion', k0rel: 0.5, choque: 'ninguno' });
  const [b, q] = escenariosRamsey(parametros);
  const r0 = ssRamsey(b);
  const r1 = ssRamsey(q);
  const k0 = choque ? r0.k : 0.5 * r0.k;
  const ini = trRamsey(q, k0, 10, 2)[0];
  const kS = tecnologia ? 'k̂' : 'k';
  const cS = tecnologia ? 'ĉ' : 'c';
  const ejemplo = choque
    ? tecnologia
      ? {
          parametros,
          enunciado:
            'Desde el estado estacionario con A = 1, α = 0.5, δ = 0.05, n = 0.01, x = 0.01, ρ = 0.03 y θ = 2, el progreso técnico se acelera a x = 0.02 (Δx = +0.01).',
          resultado:
            `k̂* pasa de ${f(r0.k, 2)} a ${f(r1.k, 2)} y r* = ρ + θx de ${f(r0.r, 3)} a ${f(r1.r, 3)}. En el impacto ĉ pasa de ${f(r0.c, 3)} a ${f(ini.c, 3)}; ` +
            `luego k̂ y ĉ bajan por la silla hasta ĉ* = ${f(r1.c, 3)}. Las variables por persona crecen ahora al 2 %.`,
          prueba:
            'En el panel A la recta ĉ̇ = 0 se mueve a la izquierda y la senda de silla cambia; en el panel D la pendiente de ln(Y/L) se vuelve más empinada.',
        }
      : {
          parametros,
          enunciado:
            'Desde el estado estacionario con A = 1, α = 0.5, δ = 0.05, n = 0.01, ρ = 0.05 y θ = 2, los hogares se vuelven más pacientes: ρ baja a 0.04.',
          resultado:
            `k* sube de ${f(r0.k, 2)} a ${f(r1.k, 2)} y c* de ${f(r0.c, 3)} a ${f(r1.c, 3)}. En el impacto el consumo cae de ${f(r0.c, 3)} a ${f(ini.c, 3)} ` +
            `(la tasa de ahorro sube a ${f(ini.s, 3)}) y después crece por la silla.`,
          prueba:
            'En el panel A la recta ċ = 0 se desplaza a la derecha; sigue la flecha verde (salto de E₀ a E₁) y luego la dorada hasta E₂. En el panel B c/c* empieza por debajo de 1.',
        }
    : {
        parametros,
        enunciado: tecnologia
          ? 'Con A = 1, α = 0.5, δ = 0.05, n = 0.01, x = 0.01, ρ = 0.03 y θ = 2, la economía arranca con la mitad del capital de estado estacionario.'
          : 'Con A = 1, α = 0.5, δ = 0.05, n = 0.01, ρ = 0.05 y θ = 2, la economía arranca con la mitad del capital de estado estacionario.',
        resultado:
          `${kS}* = ${f(r1.k, 2)}, ${cS}* = ${f(r1.c, 3)}, r* = ${f(r1.r, 3)} y s* = ${f(r1.s, 3)}. ` +
          `Desde ${kS}₀ = ${f(k0, 2)} el consumo inicial sobre la silla es ${f(ini.c, 3)} y la tasa de ahorro empieza en ${f(ini.s, 3)}; ` +
          `la vida media de la transición es ${f(r1.vidaMedia, 1)} períodos.`,
        prueba:
          'Mueve θ: con θ alto los hogares consumen más al principio (la silla se aplana) y la tasa de ahorro pasa de bajar a subir cuando s* supera 1/θ.',
      };
  return {
    titulo: `${tecnologia ? 'Ramsey con progreso técnico exógeno' : 'Modelo de Ramsey-Cass-Koopmans'}: ${choque ? 'choque permanente' : 'transición'}`,
    definicion: tecnologia
      ? 'Ramsey con una tecnología que mejora a la tasa x. Se trabaja en unidades de trabajo eficiente (k̂ = K/AL): en la senda de crecimiento equilibrado k̂ y ĉ son constantes y las variables por persona crecen a x.'
      : 'Solow con la tasa de ahorro elegida por hogares que maximizan su utilidad. El consumo se decide con la ecuación de Euler y la economía converge por la única senda (de silla) que cumple la condición de transversalidad.',
    conceptos: [
      tecnologia
        ? 'Regla de oro modificada: f′(k̂*) = δ + ρ + θx. Con x > 0 el interés de largo plazo es r* = ρ + θx y la transversalidad pide ρ − n > (1 − θ)x.'
        : 'Regla de oro modificada: f′(k*) = δ + ρ. La impaciencia deja k* por debajo de la regla de oro: no hay ineficiencia dinámica.',
      'Diagrama de fases: el locus k̇ = 0 es una joroba con máximo en la regla de oro y el locus ċ = 0 es vertical en k*. Solo la senda de silla lleva al estado estacionario.',
      'Un choque permanente no anticipado hace saltar el consumo (k no puede saltar); luego k y c se ajustan juntos. La tasa de ahorro cambia en la transición, a diferencia de Solow.',
    ],
    formulas: [
      tecnologia
        ? '\\dot{\\hat k} = A\\hat k^{\\alpha} - \\hat c - (x+n+\\delta)\\hat k, \\qquad \\dfrac{\\dot{\\hat c}}{\\hat c} = \\dfrac{\\alpha A \\hat k^{\\alpha-1} - \\delta - \\rho - \\theta x}{\\theta}'
        : '\\dot k = A k^{\\alpha} - c - (n+\\delta) k, \\qquad \\dfrac{\\dot c}{c} = \\dfrac{\\alpha A k^{\\alpha-1} - \\delta - \\rho}{\\theta}',
      tecnologia
        ? "f'(\\hat k^*) = \\delta + \\rho + \\theta x, \\qquad s^* = \\dfrac{\\alpha (x+n+\\delta)}{\\delta + \\rho + \\theta x}"
        : "f'(k^*) = \\delta + \\rho, \\qquad s^* = \\dfrac{\\alpha (n+\\delta)}{\\delta + \\rho}",
    ],
    variables: [
      {
        simbolo: tecnologia ? '\\hat k,\\; \\hat c' : 'k,\\; c',
        significado: tecnologia
          ? 'Capital y consumo por trabajador eficiente'
          : 'Capital y consumo por trabajador',
        tipo: 'endógena',
      },
      {
        simbolo: 'r',
        significado: 'Tipo de interés real (producto marginal neto del capital)',
        tipo: 'endógena',
      },
      { simbolo: '\\rho', significado: 'Tasa de descuento (impaciencia)', tipo: 'parámetro' },
      {
        simbolo: '\\theta',
        significado: 'Inversa de la elasticidad de sustitución intertemporal',
        tipo: 'parámetro',
      },
      {
        simbolo: tecnologia
          ? 'A,\\; \\alpha,\\; \\delta,\\; n,\\; x'
          : 'A,\\; \\alpha,\\; \\delta,\\; n',
        significado: tecnologia
          ? 'Tecnología, depreciación, población y progreso técnico'
          : 'Tecnología, depreciación y población',
        tipo: 'exógena',
      },
    ],
    choques: tecnologia
      ? [
          'Δρ < 0: más paciencia, k̂* mayor; el consumo cae en el impacto.',
          'ΔA: sube la joroba y desplaza ĉ̇ = 0 a la derecha.',
          'Δx > 0: r* = ρ + θx sube y k̂* baja; las variables por persona crecen más rápido.',
        ]
      : [
          'Δρ < 0: más paciencia, k* mayor; el consumo cae en el impacto y luego sube.',
          'ΔA: sube la joroba y desplaza ċ = 0 a la derecha.',
          'Δn: baja la joroba k̇ = 0; k* no cambia (solo depende de δ + ρ) pero c* cae.',
        ],
    equilibrio:
      'Panel A: el estado estacionario está donde se cortan los loci k̇ = 0 y ċ = 0, y la economía llega a él por la senda de silla (dorada). Paneles B a D: trayectorias en el tiempo.',
    ejemplo,
    fuente: tecnologia
      ? 'cap. 3.4, «El modelo de Ramsey con progreso tecnológico» (unidades de eficiencia, transversalidad); Aghion y Howitt (2009), sección 1.3.'
      : 'cap. 3, «El modelo de crecimiento neoclásico de Ramsey» (familias, Euler, diagrama de fases, senda de silla y comparación con Solow); Aghion y Howitt (2009), sección 1.3.',
    autor: AUTOR_SALA,
  };
}

// ------------------------------------------------------------------ Romer (1990) y laboratorio
function romer90(p: Params): Teoria {
  if (p['modelo'] === 'equipo') {
    const parametros = con(SIM_R90, { modelo: 'equipo', lambda: 0.064, politica: 'intermedios' });
    const r0 = resolverR90(paramsR90({ ...parametros, politica: 'ninguna' }));
    const r = resolverR90(paramsR90(parametros));
    return {
      titulo: 'Variedad de productos: el modelo de laboratorio',
      definicion:
        'Los inventores gastan bien final en un laboratorio y cada 1/λ unidades de gasto crean un nuevo intermedio, protegido por una patente perpetua. El beneficio de monopolio es el premio a la invención; como el costo de inventar es constante, la economía crece a tasa constante, como un modelo AK.',
      conceptos: [
        'Arbitraje: invertir 1/λ en una patente debe rendir lo mismo que un bono, así que r = λπ. Con Euler (r = ρ + θg) eso da g = (λπ − ρ)/θ.',
        'El monopolista cobra 1/α por cada intermedio y vende menos de lo eficiente (x < x*): el beneficio π que mueve la I+D es menor que el producto neto Ψ de una variedad.',
        'Como aquí no hay desbordamiento de conocimiento, basta con corregir el precio de monopolio: subsidiar la compra de intermedios (o la I+D con s_I = 1 − α^(1/(1−α))) lleva el mercado al óptimo.',
      ],
      formulas: [
        'r = \\lambda\\pi,\\quad \\pi = (1-\\alpha)\\,\\alpha^{\\frac{1+\\alpha}{1-\\alpha}}L \\;\\Rightarrow\\; g = \\dfrac{\\lambda\\pi - \\rho}{\\theta}',
        'g^{*} = \\dfrac{\\lambda\\Psi - \\rho}{\\theta},\\qquad \\Psi = (1-\\alpha)\\,\\alpha^{\\frac{\\alpha}{1-\\alpha}}L',
      ],
      variables: [
        { simbolo: 'M', significado: 'Número de variedades de intermedios', tipo: 'endógena' },
        {
          simbolo: 'g,\\; g^{*}',
          significado: 'Crecimiento de mercado y óptimo',
          tipo: 'endógena',
        },
        { simbolo: '\\pi', significado: 'Beneficio por patente y período', tipo: 'endógena' },
        { simbolo: '\\lambda', significado: 'Productividad del laboratorio', tipo: 'parámetro' },
        {
          simbolo: '\\alpha',
          significado: 'Elasticidad de los intermedios (margen 1/α)',
          tipo: 'parámetro',
        },
        { simbolo: 's_I', significado: 'Subsidio a la I+D', tipo: 'exógena' },
      ],
      choques: [
        'Política: el subsidio a los intermedios lleva la recta verde hasta la naranja.',
        'L: efecto escala; más trabajadores, más beneficio por patente y más crecimiento.',
      ],
      equilibrio:
        'Panel A: el crecimiento de mercado está donde Euler corta la recta horizontal del rendimiento privado λπ; el del planificador, donde corta λΨ.',
      ejemplo: {
        parametros,
        enunciado:
          'Con α = 0.5, λ = 0.064, L = 10, ρ = 0.02 y θ = 1, el gobierno paga la fracción 1 − α del precio de cada intermedio.',
        resultado: `Sin política r = λπ = ${f(r0.r, 3)} y g = ${pc(r0.g)}, frente a g* = ${pc(r0.gPlan)}. Con el subsidio el beneficio pasa a Ψ = ${f(r.pi, 3)} y el mercado crece a ${pc(r.g)} = g*.`,
        prueba:
          'Cambia el instrumento a «Ninguno» y mira caer la recta verde; luego prueba el subsidio a la I+D con s_I = 0.75.',
      },
      fuente:
        'cap. 9, «Modelos de crecimiento con I+D: aumento en el número de variedades» (9.5 laboratorio, 9.8 políticas); Aghion y Howitt (2009), sección 3.2.1.',
      autor: AUTOR_SALA,
    };
  }
  const parametros = con(SIM_R90, { modelo: 'trabajo', politica: 'id', sI: 0.9 });
  const r0 = resolverR90(paramsR90({ ...parametros, politica: 'ninguna', sI: 0 }));
  const r = resolverR90(paramsR90(parametros));
  return {
    titulo: 'Romer (1990): ideas, investigadores y conocimiento compartido',
    definicion:
      'Las ideas son no rivales: el stock de conocimiento M hace más productivos a todos los investigadores, Ṁ = λ·M·L₂. Una parte de la población investiga (L₂) y el resto produce (L₁); el inventor cobra un monopolio por su diseño, pero no cobra por el conocimiento que deja a los demás.',
    conceptos: [
      'Arbitraje: el rendimiento de investigar es α·λ·L₁; con Euler da g = (αλL − ρ)/(θ + α). Más investigadores dejan menos producción: la recta verde baja con g.',
      'Dos distorsiones: estática (precio de monopolio, x < x*) y dinámica (desbordamiento del conocimiento). El planificador investiga mucho más: g* = (λL − ρ)/θ.',
      'Efecto escala: g crece con L. Jones (1995) mostró que el número de investigadores se multiplicó sin que el crecimiento aumentara, lo que motivó los modelos semiendógenos.',
    ],
    formulas: [
      'g = \\dfrac{\\alpha\\lambda L - \\rho}{\\theta + \\alpha} \\;<\\; g^{*} = \\dfrac{\\lambda L - \\rho}{\\theta}',
      's_I^{*} = 1 - \\dfrac{\\alpha\\left[(\\theta - 1)\\lambda L + \\rho\\right]}{\\theta\\lambda L}',
    ],
    variables: [
      { simbolo: 'L_1,\\; L_2', significado: 'Trabajo en producción y en I+D', tipo: 'endógena' },
      { simbolo: 'g,\\; g^{*}', significado: 'Crecimiento de mercado y óptimo', tipo: 'endógena' },
      {
        simbolo: '\\lambda',
        significado: 'Productividad de los investigadores',
        tipo: 'parámetro',
      },
      { simbolo: 'L', significado: 'Población (escala)', tipo: 'exógena' },
      { simbolo: '\\rho,\\; \\theta', significado: 'Preferencias', tipo: 'parámetro' },
      { simbolo: 's_I', significado: 'Subsidio a la I+D', tipo: 'exógena' },
    ],
    choques: [
      's_I: el subsidio a la I+D sube la recta de arbitraje; en s_I* el mercado alcanza al planificador.',
      'Subsidio a intermedios: corrige solo la distorsión estática; g sube pero no llega a g*.',
      'L: efecto escala en el panel B.',
    ],
    equilibrio:
      'Panel A: g de mercado es el corte de Euler con la recta de arbitraje; g* es el corte con el rendimiento social λL. Panel C: el planificador consume menos al principio y luego supera al mercado.',
    ejemplo: {
      parametros,
      enunciado:
        'Con α = 0.5, λ = 0.01, L = 10, ρ = 0.02 y θ = 1, el Estado paga el 90 % del costo de investigar (s_I = 0.9).',
      resultado: `Sin política investigan L₂ = ${f(r0.L2, 2)} personas y g = ${pc(r0.g)}, frente a g* = ${pc(r0.gPlan)}. Con s_I = ${f(r.sIOpt, 2)} investigan ${f(r.L2, 2)} y g = ${pc(r.g)}.`,
      prueba:
        'Baja s_I a 0.5 y mira cómo el diamante se separa de la estrella; luego prueba el subsidio a intermedios.',
    },
    fuente:
      'cap. 9.9, «El modelo de Romer (1990)» (trabajo en I+D, desbordamientos, efecto escala) y 9.8 (políticas); Aghion y Howitt (2009), sección 3.2.2.',
    autor: AUTOR_SALA,
  };
}

// ------------------------------------------------------------------ Schumpeter
function schumpeter(p: Params): Teoria {
  const variables: Teoria['variables'] = [
    { simbolo: '\\mu', significado: 'Probabilidad de innovar por período', tipo: 'endógena' },
    { simbolo: 'n', significado: 'Investigación ajustada por productividad', tipo: 'endógena' },
    { simbolo: '\\gamma', significado: 'Tamaño de cada innovación', tipo: 'parámetro' },
    {
      simbolo: '\\chi',
      significado: 'Costo de la franja competitiva (protección)',
      tipo: 'exógena',
    },
    {
      simbolo: '\\lambda,\\; \\sigma',
      significado: 'Tecnología de la investigación',
      tipo: 'parámetro',
    },
  ];
  const fuente =
    'cap. 4, «The Schumpeterian model» (4.1 modelo básico, 4.2 competencia y propiedad intelectual, 4.3 muchos sectores); Sala-i-Martin (2000), cap. 9.10.';
  if (p['sectores'] === 'muchos') {
    const parametros = con(SIM_SCH, { sectores: 'muchos', gamma: 1.5 });
    const r0 = resolverSch(paramsSch({ ...parametros, gamma: 1.25 }));
    const r = resolverSch(paramsSch(parametros));
    return {
      titulo: 'Escaleras de calidad con muchos sectores',
      definicion:
        'La economía tiene muchos sectores; en cada uno se innova con la misma probabilidad μ y de forma independiente. Ningún sector crece de forma suave, pero el promedio sí: la ley de los grandes números convierte saltos al azar en una tasa de crecimiento estable.',
      conceptos: [
        'La productividad media crece en promedio a g = μ(γ − 1) por período: frecuencia por tamaño de las innovaciones.',
        'Innovaciones mayores (γ) elevan el crecimiento sin cambiar la frecuencia: aquí la investigación depende del beneficio corriente, no de γ.',
        'Destrucción creativa: en cada período una fracción μ de los monopolistas pierde su mercado frente a un innovador.',
      ],
      formulas: [
        'g = \\mu\\,(\\gamma - 1),\\qquad \\mu = \\lambda\\,(\\sigma\\lambda\\pi L)^{\\frac{\\sigma}{1-\\sigma}}',
      ],
      variables,
      choques: [
        'γ: sube la pendiente de la línea esperada del panel B.',
        'Semilla: otra historia de saltos; el promedio casi no cambia.',
      ],
      equilibrio:
        'Panel B: la curva azul (promedio) sigue a la línea naranja t·ln(1 + g); los sectores sueltos avanzan a saltos.',
      ejemplo: {
        parametros,
        enunciado: 'Con el caso base (μ = 0.078) las innovaciones pasan de γ = 1.25 a γ = 1.5.',
        resultado: `La frecuencia sigue en μ = ${f(r.mu, 4)}, pero g pasa de ${pc(r0.g)} a ${pc(r.g)}: el doble.`,
        prueba:
          'Mueve la semilla: el promedio de 200 sectores apenas cambia, mientras cada sector suelto cuenta otra historia.',
      },
      fuente,
      autor: AUTOR_AH,
    };
  }
  const parametros = con(SIM_SCH, { sectores: 'uno', chi: 1.5 });
  const r0 = resolverSch(paramsSch({ ...parametros, chi: 3 }));
  const r = resolverSch(paramsSch(parametros));
  return {
    titulo: 'Modelo schumpeteriano: innovación y destrucción creativa',
    definicion:
      'El crecimiento viene de innovaciones de calidad: cada una mejora la productividad del intermedio en el factor γ y da a su autor un monopolio hasta que llega la siguiente. Los investigadores invierten hasta que el beneficio esperado de la última unidad iguala su costo.',
    conceptos: [
      'Arbitraje: σλn^(σ−1)·π·L = 1. Más beneficio de monopolio, más investigación y más innovaciones.',
      'Competencia: si la franja competitiva puede producir con costo χ < 1/α, el innovador debe cobrar χ y gana menos. Más competencia (χ menor) significa menos crecimiento: el efecto Schumpeter de apropiabilidad.',
      'Con un sector, la productividad sube a saltos en momentos al azar; la tasa media es μ(γ − 1).',
    ],
    formulas: [
      '\\pi = \\begin{cases}(1-\\alpha)\\,\\alpha^{\\frac{1+\\alpha}{1-\\alpha}} & \\chi \\ge 1/\\alpha\\\\(\\chi - 1)\\left(\\alpha/\\chi\\right)^{\\frac{1}{1-\\alpha}} & \\chi < 1/\\alpha\\end{cases}',
      'g = \\mu\\,(\\gamma - 1),\\qquad \\mu = \\lambda n^{\\sigma},\\quad n = (\\sigma\\lambda\\pi L)^{\\frac{1}{1-\\sigma}}',
    ],
    variables,
    choques: [
      'χ: por debajo de 1/α la innovación deja de ser drástica y el crecimiento cae (panel C).',
      'λ, L: más productividad de la investigación o más mercado elevan μ (efecto escala).',
    ],
    equilibrio:
      'Panel A: n* está donde el beneficio marginal (verde) cruza el costo 1. Panel C: g es plano para χ ≥ 1/α y cae a la izquierda del umbral.',
    ejemplo: {
      parametros,
      enunciado:
        'Con α = 0.5 el umbral drástico es χ = 2. Una franja competitiva más eficiente baja χ de 3 a 1.5.',
      resultado: `El beneficio cae de ${f(r0.pi, 4)} a ${f(r.pi, 4)}, la frecuencia de ${f(r0.mu, 4)} a ${f(r.mu, 4)} y g de ${pc(r0.g)} a ${pc(r.g)}.`,
      prueba:
        'Sube χ hasta 2 y mira cómo el punto alcanza la meseta del panel C; por encima ya no cambia nada.',
    },
    fuente,
    autor: AUTOR_AH,
  };
}

// ------------------------------------------------------------------ Aghion-Howitt 5.4
function aghionHowitt(p: Params): Teoria {
  const variables: Teoria['variables'] = [
    { simbolo: '\\kappa', significado: 'Capital por trabajador efectivo K/A', tipo: 'endógena' },
    { simbolo: 'g', significado: 'Crecimiento de la productividad', tipo: 'endógena' },
    { simbolo: 's,\\; \\delta', significado: 'Ahorro y depreciación', tipo: 'exógena' },
    {
      simbolo: '\\lambda,\\; \\gamma',
      significado: 'Productividad y tamaño de la innovación',
      tipo: 'parámetro',
    },
    { simbolo: '\\alpha', significado: 'Participación del capital', tipo: 'parámetro' },
  ];
  const formulas = [
    '\\text{RR: } g = \\mu(\\kappa)(\\gamma - 1),\\quad \\mu(\\kappa) = \\lambda\\left[\\sigma\\lambda\\alpha(1-\\alpha)\\kappa^{\\alpha}\\right]^{\\frac{\\sigma}{1-\\sigma}}',
    '\\text{KK: } g = s\\,\\kappa^{\\alpha-1} - \\delta',
  ];
  const fuente =
    'sección 5.4, «Capital accumulation and innovation» (curvas KK y RR, ahorro y crecimiento); cap. 4 para el bloque schumpeteriano.';
  if (p['escenario'] === 'choque') {
    const parametros = con(SIM_AH, { escenario: 'choque', choque: 'ahorro', ds: 0.1 });
    const [b, n] = escenariosAH(parametros);
    const r0 = ssAH(b);
    const r1 = ssAH(n);
    return {
      titulo: 'Aghion-Howitt: el ahorro acelera el crecimiento',
      definicion:
        'Un cambio permanente en el ahorro, la investigación o el tamaño de las innovaciones desplaza una de las dos curvas. A diferencia de Solow, un mayor ahorro no solo eleva el nivel: también aumenta la tasa de crecimiento de largo plazo.',
      conceptos: [
        'Más ahorro mueve KK a la derecha: el nuevo corte tiene más κ y, sobre RR, más crecimiento.',
        'Más productividad de la I+D (λ) o innovaciones mayores (γ) suben RR: crece g*, pero κ* cae porque A crece más rápido que K.',
        'La transición es gradual: κ_t camina hacia el nuevo corte y g_t lo acompaña por la curva RR.',
      ],
      formulas,
      variables,
      choques: ['Δs: mueve KK.', 'Δλ y Δγ: mueven RR.', 'Δδ: mueve KK hacia abajo.'],
      equilibrio:
        'Panel A: E₀ (antes) y E₁ (después); las curvas fantasma son las iniciales. Panel C: g_t sube poco a poco hacia el nuevo g*.',
      ejemplo: {
        parametros,
        enunciado:
          'Desde el estado estacionario base (s = 0.2), el ahorro sube de forma permanente a s = 0.3.',
        resultado: `κ* pasa de ${f(r0.kappa, 3)} a ${f(r1.kappa, 3)} y el crecimiento de largo plazo de ${pc(r0.g)} a ${pc(r1.g)}.`,
        prueba: 'Prueba ahora «+ Productividad de la I+D»: g* sube pero κ* baja.',
      },
      fuente,
      autor: AUTOR_AH,
    };
  }
  const parametros = con(SIM_AH, { escenario: 'transicion', k0rel: 0.5 });
  const [b] = escenariosAH(parametros);
  const r = ssAH(b);
  const tr = trAH(b, 0.5 * r.kappa, T_AH);
  return {
    titulo: 'Aghion-Howitt: capital e innovación (curvas RR y KK)',
    definicion:
      'Une Solow y Schumpeter: el capital se acumula con ahorro y la productividad avanza con innovaciones. Ambos se refuerzan: con más capital por trabajador efectivo el intermedio es más barato, los monopolistas ganan más y se investiga más.',
    conceptos: [
      'Curva RR (investigación): g crece con κ porque el beneficio del innovador es α(1 − α)·κ^α.',
      'Curva KK (capital): para que κ = K/A no cambie, K debe crecer como A: s·κ^(α−1) − δ = g. Es decreciente.',
      'El corte da κ* y g*. El ahorro, la I+D y el tamaño de las innovaciones determinan el crecimiento de largo plazo.',
    ],
    formulas,
    variables,
    choques: ['κ₀/κ*: punto de partida de la transición.', 's: desplaza KK y cambia g*.'],
    equilibrio:
      'Panel A: el estado estacionario E* es el corte; las flechas muestran cómo g_t sigue a κ_t sobre RR durante la transición.',
    ejemplo: {
      parametros,
      enunciado:
        'Con α = 0.5, σ = 0.5, λ = 0.5, γ = 1.25, s = 0.2 y δ = 0.05, la economía parte con la mitad del capital de largo plazo.',
      resultado: `κ* = ${f(r.kappa, 3)} y g* = ${pc(r.g)}. En t = 0 la productividad crece solo ${pc(tr[0].g)} porque el capital escaso hace poco rentable innovar.`,
      prueba: 'Sube κ₀/κ* a 2: ahora la innovación arranca por encima de g* y se frena.',
    },
    fuente,
    autor: AUTOR_AH,
  };
}

// ------------------------------------------------------------------ Acemoglu-Ventura
function ventura(p: Params): Teoria {
  const variables: Teoria['variables'] = [
    { simbolo: 'k_R', significado: 'Capital relativo K/K_f', tipo: 'endógena' },
    { simbolo: 'p_f', significado: 'Precio relativo del intermedio extranjero', tipo: 'endógena' },
    { simbolo: 's,\\; s_f', significado: 'Tasas de ahorro de cada país', tipo: 'exógena' },
    { simbolo: '\\alpha', significado: 'Participación del capital', tipo: 'parámetro' },
    { simbolo: 'B', significado: 'Constante ((1 − α)/2)^((1−α)/α)', tipo: 'parámetro' },
  ];
  const fuente =
    'sección 2.5, «An open-economy AK model» (términos de intercambio y convergencia de las tasas; Acemoglu y Ventura, 2002).';
  if (p['terminos'] === 'fijos') {
    const parametros = con(SIM_VEN, { terminos: 'fijos' });
    const e = enEstadoV(paramsV(parametros), 1);
    return {
      titulo: 'AK abierta con términos de intercambio fijos',
      definicion:
        'Si el precio de los intermedios extranjeros no reaccionara a la acumulación de capital, cada país sería una economía AK: el producto por unidad de capital sería constante y el país que más ahorra crecería más para siempre.',
      conceptos: [
        'Con p_f fijo, A(p_f) es constante y g = s·A − δ: las tasas no convergen.',
        'Las sendas de ln K divergen sin límite: la distribución mundial de la renta se abriría indefinidamente.',
        'Es el contrafactual que muestra por qué importa el comercio: compáralo con el planteamiento de dos países.',
      ],
      formulas: [
        'g = s\\,B\\,p_f^{-\\frac{1-\\alpha}{2\\alpha}} - \\delta,\\qquad g_f = s_f\\,B\\,p_f^{\\frac{1-\\alpha}{2\\alpha}} - \\delta',
      ],
      variables,
      choques: ['s y s_f: separan las pendientes de ln K.', 'k_R(0): fija p_f₀ = k_R(0)^α.'],
      equilibrio:
        'Panel B: dos rectas horizontales distintas. Panel C: dos rectas de ln K con pendientes diferentes.',
      ejemplo: {
        parametros,
        enunciado:
          'Dos países con el mismo capital (k_R = 1, p_f = 1) y ahorros s = 0.3 y s_f = 0.2.',
        resultado: `El doméstico crece a ${pc(e.g)} y el extranjero a ${pc(e.gf)} para siempre.`,
        prueba: 'Cambia a «Dos países»: las tasas convergen a una sola.',
      },
      fuente,
      autor: AUTOR_AH,
    };
  }
  const parametros = con(SIM_VEN, { terminos: 'endogenos' });
  const ss = ssV(paramsV(parametros));
  return {
    titulo: 'AK abierta de Acemoglu-Ventura: comercio y convergencia',
    definicion:
      'Cada país produce un intermedio distinto con tecnología AK y usa el suyo y el del otro. Cuando un país acumula más capital produce más de su intermedio y su precio relativo cae: los términos de intercambio introducen rendimientos decrecientes a escala nacional aunque cada país sea AK.',
    conceptos: [
      'Equilibrio comercial: p_f = k_R^α. Más capital relativo, peores términos de intercambio y menor rendimiento del capital.',
      'A largo plazo ambos países crecen a la misma tasa g* = B·√(s·s_f) − δ: el comercio reparte el crecimiento.',
      'Las diferencias de ahorro generan diferencias de nivel (k_R* = (s/s_f)^(1/(1−α))), no de crecimiento: una distribución mundial de la renta estable.',
    ],
    formulas: [
      'g = s\\,B\\,k_R^{-\\frac{1-\\alpha}{2}} - \\delta,\\qquad g_f = s_f\\,B\\,k_R^{\\frac{1-\\alpha}{2}} - \\delta',
      'k_R^{*} = \\left(\\dfrac{s}{s_f}\\right)^{\\frac{1}{1-\\alpha}},\\qquad g^{*} = B\\sqrt{s\\,s_f} - \\delta',
    ],
    variables,
    choques: [
      's o s_f: cambian k_R* y el crecimiento mundial.',
      'k_R(0): punto de partida; la brecha se cierra con vida media constante.',
    ],
    equilibrio:
      'Panel A: los puntos se mueven por las curvas A y A_f hasta la estrella. Panel B: g y g_f convergen a g*. Panel C: ln K y ln K_f terminan paralelas.',
    ejemplo: {
      parametros,
      enunciado:
        'Con α = 0.5, s = 0.3, s_f = 0.2 y δ = 0.04, los dos países parten con el mismo capital.',
      resultado: `El doméstico crece primero más rápido, pero k_R converge a ${f(ss.kR, 3)} con p_f = ${f(ss.pf, 3)} y los dos crecen a ${pc(ss.gMundial)}.`,
      prueba: 'Iguala s_f a s: el capital relativo se queda en 1 y no hay transición.',
    },
    fuente,
    autor: AUTOR_AH,
  };
}

export function teoria(sim: string, p: Params): Teoria | null {
  switch (sim) {
    case 'solow':
      return solow();
    case 'ak':
      return ak(p);
    case 'ak-tecnologia':
      return akTecnologia(p);
    case 'romer86':
      return romer86(p);
    case 'ramsey':
      return ramsey(p, false);
    case 'ramsey-tecnologia':
      return ramsey(p, true);
    case 'romer90':
      return romer90(p);
    case 'schumpeter':
      return schumpeter(p);
    case 'aghion-howitt':
      return aghionHowitt(p);
    case 'ventura':
      return ventura(p);
    default:
      return null;
  }
}
