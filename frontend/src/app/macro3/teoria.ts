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
import { AUTOR_SALA } from './simuladores/_comun';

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
    default:
      return null;
  }
}
