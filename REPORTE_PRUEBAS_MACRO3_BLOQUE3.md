# Reporte de pruebas · Macroeconomía 3, Bloque 3 (ideas, innovación y economía abierta)

**Rama:** `main` · feat(macro3): Romer 90, schumpeteriano, Aghion-Howitt y Acemoglu-Ventura
**Fecha:** 2 de diciembre de 2026
**Fuentes:**
- Sala-i-Martin, *Apuntes de crecimiento económico* (2.ª ed.), cap. 9: 9.5 laboratorio, 9.8 políticas, 9.9 Romer 1990 y 9.10 escaleras de calidad.
- Aghion y Howitt, *The Economics of Growth* (2009): secciones 2.5 y 3.2, capítulo 4 y sección 5.4.

## Resultado global

| Verificación | Resultado |
|---|---|
| Suite Angular (`ng test`, Vitest) | **1916 / 1916 en verde** (6 omitidas). El bloque 2 terminó en 1786 |
| Pruebas de Macro 3 por archivo | modelos 51, fixtures 38, simuladores 63, auditoría 19 |
| Fixtures independientes nuevos | 15 casos: 6 de Romer 90 / laboratorio, 3 de Schumpeter, 3 de Aghion-Howitt y 3 de Ventura |
| Tipos (`tsc` sobre app y specs) | Sin errores |
| Formato (Prettier) en archivos nuevos | Aplicado |
| Compilación de producción | Sin errores ni advertencias |
| Pruebas de mutación (un error inyectado en cada motor) | 4 de 4 detectadas (entre 1 y 4 pruebas fallan con cada una); código restaurado |
| Revisión en el navegador | Los 4 simuladores, con planteamientos y choque; consola sin errores |

## Qué entra en este bloque

Cuatro simuladores nuevos. Con ellos el curso tiene los 10 modelos pedidos. Cada uno trae:
- dos planteamientos;
- una ficha de teoría por planteamiento, con un ejercicio calculado por el propio motor;
- tres retos del Modo Desafío.

### Romer (1990) y modelo de laboratorio (`romer90`)

- **Planteamientos:**
  - «trabajo», con Ṁ = λ·M·L₂ y desbordamiento del conocimiento;
  - «laboratorio», con Ṁ = λ·R en bien final.
- **Política:**
  - ninguna;
  - subsidio a la I+D s_I;
  - subsidio a la compra de intermedios.
- **Paneles:**
  - A, Euler frente a la recta de arbitraje privada y el rendimiento social, con los puntos de mercado y del planificador;
  - B, efecto escala (g y g* según L);
  - C, ln C(t) del mercado y del planificador. Es el gráfico de Sala: el planificador consume menos al principio y supera al mercado hacia t ≈ 18.
- **Resultados que muestra:**
  - En «trabajo» hay dos distorsiones: el subsidio a intermedios sube g pero no llega a g*, y el subsidio óptimo es s_I* = 0.9.
  - En el laboratorio el subsidio a intermedios basta para que g = g*.

### Modelo schumpeteriano (`schumpeter`)

- **Planteamientos:**
  - un sector, donde ln A sube a saltos al azar con semilla reproducible;
  - muchos sectores, con el promedio de 200, donde la ley de los grandes números suaviza los saltos.
- **Paneles:**
  - A, arbitraje de la investigación (beneficio marginal = 1);
  - B, ln A(t) frente a la línea esperada t·ln(1 + g);
  - C, g según χ. Es plano en la zona drástica (χ ≥ 1/α) y cae con más competencia: el efecto Schumpeter.

### Aghion-Howitt, capital e innovación (`aghion-howitt`)

- **Planteamientos:**
  - transición desde κ₀/κ*;
  - choque permanente, con botones Δs, Δλ y Δγ y curvas fantasma.
- **Paneles:**
  - A, curvas RR (crecientes) y KK (decrecientes), con flechas de la transición sobre RR;
  - B, κ_t;
  - C, g_t y el crecimiento del producto por trabajador.
- **Mensaje central:** el ahorro sí eleva el crecimiento de largo plazo.

### Acemoglu-Ventura (`ventura`)

- **Planteamientos:**
  - dos países con términos de intercambio de equilibrio, p_f = k_R^α;
  - términos de intercambio fijos (contrafactual AK que diverge).
- **Paneles:**
  - A, productividad del capital A(p_f) y A_f(p_f), con el punto inicial y el de largo plazo;
  - B, tasas g y g_f;
  - C, ln K y ln K_f.
- **Solución exacta de k_R(t):** se obtiene con la ecuación de Riccati (tanh).

### Retos nuevos

Son 12, todos con solución exacta en la rejilla de los deslizadores.

- **Romer 90:**
  - el subsidio a la I+D que iguala al planificador (s_I = 0.9);
  - un laboratorio más productivo (λ = 0.096);
  - crecer por escala (L = 28).
- **Schumpeter:**
  - innovaciones más grandes (γ = 1.5);
  - más competencia, menos innovación (χ = 1.5);
  - patentes y tamaño de mercado (χ ≥ 2 y L = 20).
- **Aghion-Howitt:**
  - ahorrar para crecer (s = 0.3);
  - una mejor I+D (Δλ = 0.2);
  - ahorro e I+D a la vez (s y λ).
- **Ventura:**
  - dos países iguales (s_f = s);
  - el ahorro de uno, el crecimiento de todos (s = 0.45);
  - la brecha que se cierra (k_R(0) = 4).

## Nivel 1 · Matemático y teórico

**Fixtures independientes** (`tools/fixtures_macro3.py`). Python no usa las fórmulas cerradas del motor:

- **Romer 90 y laboratorio:**
  - El precio y la cantidad del monopolista salen de maximizar numéricamente (minimize_scalar), con y sin subsidio a intermedios.
  - En «trabajo», el equilibrio es la raíz (brentq) de arbitraje = Euler. El planificador elige L₁ maximizando numéricamente la utilidad de toda la senda.
  - Coincide a 1e-9 en g y r y a 1e-7 en g*, π y L₂.
- **Schumpeter:**
  - El beneficio sale de maximizar con la restricción de precio límite; la investigación, de maximizar λn^σπL − n.
  - Coincide a 1e-9 en π y a 1e-8 en μ y g.
- **Aghion-Howitt:**
  - El beneficio sale de maximizar αx^α − Rx con la renta R del mercado de capital, y κ* es la raíz de KK = RR.
  - Coincide a 1e-8 en κ* y a 1e-9 en g*. La transición κ₃₀ coincide a 1e-7.
- **Ventura:**
  - Las demandas de los dos países salen de optimización anidada. Los términos de intercambio salen de la balanza comercial (brentq), y k_R(t) de integrar la EDO con DOP853.
  - Coincide a 1e-7 en p_f, A, A_f, g y g_f, y a 1e-8 en k_R(40).

**Propiedades:**

- **Romer 90:**
  - El punto de mercado está exactamente en el corte de Euler con la recta de arbitraje, en 6 combinaciones.
  - Por trabajador en producción, el monopolio vende α^(1/(1−α)) veces lo eficiente.
  - Hay efecto escala. Sin I+D rentable, g = 0 y r = ρ.
  - Se rechaza la transversalidad violada.
- **Schumpeter:**
  - El beneficio es continuo en χ = 1/α, creciente por debajo y plano por encima.
  - El beneficio marginal en n* es 1.
  - Con 2000 sectores, ln A(T)/T se acerca a ln(1 + g) (±0.002) y la frecuencia simulada a μ.
  - Cada salto de un sector es exactamente ln γ.
- **Aghion-Howitt:**
  - KK = RR en κ*.
  - Más ahorro sube g* y κ*; mejor I+D sube g* y baja κ*.
  - La transición converge desde abajo y desde arriba.
  - El beneficio ajustado tiene derivada nula en x = κ.
- **Ventura:**
  - La solución tanh cumple la EDO por derivada numérica y converge a k_R*.
  - La vida media reproduce la mitad de la brecha.
  - Se cumple ln K − ln K_f = ln k_R, y ambas tasas tienden a g* = B√(s·s_f) − δ.

## Nivel 2 · Interfaz y auditoría de las gráficas

- **Romer 90:** en cuatro escenarios, los marcadores «Mercado» y «Planificador» están en (g, ρ + θg) y (g*, rendimiento social). La recta de arbitraje dibujada es la del motor.
- **Schumpeter:** n* está donde la curva verde vale 1, y la senda de un sector solo sube en saltos de ln γ.
- **Aghion-Howitt:** la estrella está en (κ*, g*). Con el botón de ahorro, E₀ queda en el κ* anterior y g* sube.
- **Ventura:** la estrella está en (p_f*, A*). Con términos fijos las tasas son constantes, y en el planteamiento de dos países terminan en g*.
- **Pruebas generadas para los 4 simuladores:** contrato de controles, barrido de deslizadores (mínimo, centro, máximo, vacío y ±1e9), fichas KaTeX con ejercicio cargable, títulos distintos por planteamiento, renderizado Angular y retos sobre la rejilla.

## Lo que encontraron las pruebas

1. **El barrido de Schumpeter tardaba 20 s**: con T = 1e9 el simulador intentaba recorrer mil millones de períodos. Ahora el horizonte se valida (1 a 1000) y se muestra un aviso. Lo mismo para Ventura.
2. **Aghion-Howitt con κ₀ vacío daba NaN** en la gráfica. Ahora κ₀/κ* se valida (entre 0 y 100) con un aviso.
3. **Romer 90 con subsidio a intermedios:** el beneficio por variedad que mostraba el motor en el modelo con trabajo no incluía el subsidio. Lo detectó el fixture independiente, y ahora el beneficio es Ψ·L₁.
4. **La prueba «x < x*» falló en el caso base de Romer 90**: x = x* = 0.5, porque el planificador tiene menos trabajadores en producción. La comparación correcta es por trabajador en producción, y así quedó la prueba.
5. **k_R* frente al fixture:** el fixture usa productividades halladas por optimización numérica (precisión 1e-8), así que la tolerancia se fijó en 1e-7.

## Decisiones de interpretación (según los libros)

- **«Romer 86 y 90»:**
  - Romer 90 es el modelo de Sala 9.9 / A&H 3.2.2, con trabajo en I+D y desbordamiento del conocimiento.
  - Como segundo planteamiento se incluye el modelo de laboratorio (Sala 9.5 / A&H 3.2.1), que aísla la distorsión del monopolio.
- **Schumpeteriano:** el modelo básico de A&H cap. 4, con innovaciones drásticas y no drásticas (franja competitiva χ) y muchos sectores (4.3).
- **Aghion-Howitt:** el modelo híbrido de la sección 5.4, con las curvas RR y KK.
- **Ventura:** la versión de A&H 2.5 con tasas de ahorro constantes.
  - No se compara con la autarquía porque las tecnologías no son comparables: con un solo intermedio el producto sería distinto.
  - El contrafactual elegido son los términos de intercambio fijos, que muestran por qué el comercio produce convergencia de las tasas.

## Notas

- Para regenerar los fixtures: `python tools/fixtures_macro3.py` (requiere numpy y scipy).
- No se incluyeron en el commit, porque siguen sin seguimiento: `propuestas-diseno/`, `docs/` y `frontend/src/app/macro2/_tmp/`.
- Con este bloque, Macroeconomía 3 queda completa: los 10 modelos pedidos, en 10 simuladores con 30 retos.
