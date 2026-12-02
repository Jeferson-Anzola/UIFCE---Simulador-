# Reporte de pruebas · Macroeconomía 3, Bloque 2 (Ramsey y Ramsey con progreso técnico)

**Rama:** `main` · feat(macro3): Ramsey y Ramsey con cambio técnico exógeno
**Fecha:** 2 de diciembre de 2026
**Fuentes:** Sala-i-Martin, *Apuntes de crecimiento económico* (2.ª ed.), cap. 3 y 3.4; Aghion y Howitt, *The Economics of Growth* (2009), sección 1.3.

## Resultado global

| Verificación | Resultado |
|---|---|
| Suite Angular (`ng test`, Vitest) | **1786 / 1786 en verde** (6 omitidas). Bloque 1 terminó en 1722 |
| Pruebas nuevas de Ramsey | 4 casos de fixtures, 8 de modelo y 6 de auditoría de la gráfica, más las generadas en `simuladores`, `auditoria-triple`, `planteamientos` y `desafio` para los 2 simuladores |
| Tipos (`tsc` sobre app y specs) | Sin errores |
| Formato (Prettier) en archivos nuevos | Aplicado |
| Compilación de producción | Sin errores ni advertencias |
| Pruebas de Macro 3 por archivo | modelos 32, fixtures 23, simuladores 39, auditoría 15 |
| Pruebas de mutación (4 errores inyectados al motor de Ramsey) | 4 de 4 detectados (entre 4 y 11 pruebas fallan con cada una); código restaurado |
| Revisión en el navegador | Ramsey (transición y choque) y Ramsey con progreso técnico; consola sin errores |

## Qué entra en este bloque

- **Motor de Ramsey-Cass-Koopmans** en unidades de trabajo eficiente (`macro3/modelos/ramsey.ts`), con progreso técnico x (x = 0 es el Ramsey básico).
  - Estado estacionario con la regla de oro modificada, f′(k̂*) = δ + ρ + θx.
  - Tasa de ahorro s*, regla de oro y raíz estable λ de la linealización con su vida media.
  - Condición de transversalidad ρ − n > (1 − θ)x. Si no se cumple, se muestra un aviso claro.
  - **Senda de silla calculada de verdad:** se integra el sistema hacia atrás (RK4 con paso adaptativo) desde el estado estacionario, sobre el vector propio estable. La transición sigue esa silla.
- **Dos simuladores con la misma pantalla de 4 paneles:**
  - A, diagrama de fases: joroba k̇ = 0, recta ċ = 0, senda de silla, flechas de la dinámica y regla de oro.
  - B, k(t)/k* y c(t)/c*.
  - C, tasa de ahorro s(t) e interés r(t).
  - D, ln(Y/L) frente a la senda de crecimiento equilibrado.
- **Dos planteamientos en cada simulador:**
  - Transición desde k₀/k*.
  - Choque permanente no anticipado. El consumo salta a la nueva silla (E₀ → E₁) mientras k no salta, y luego la economía va hasta E₂. Los paneles B a D muestran el tramo previo al choque para que se vea el salto.
- **Choques:**
  - Ramsey: paciencia (Δρ), productividad (ΔA) y población (Δn).
  - Con progreso técnico: paciencia, productividad y progreso técnico (Δx).
- **Fichas de teoría** distintas para la transición y para el choque. Los números de cada ejercicio los calcula el propio motor:
  - Ejemplo básico: k* = 25, c* = 3.5, s* = 0.3.
  - Con x = 0.01: k̂* = 25, ĉ* = 3.25, s* = 0.35.
- **6 retos nuevos**, todos con solución exacta en la rejilla de los deslizadores:
  - regla de oro modificada (ρ);
  - más población con el mismo k* (Δn);
  - ahorro constante con s* = 1/θ (ρ y δ);
  - interés de largo plazo r* = ρ + θx (x);
  - suavizar el consumo cuesta capital (θ);
  - nueva senda de crecimiento equilibrado (Δx y Δρ).

## Nivel 1 · Matemático y teórico

- **Fixtures independientes** (`tools/fixtures_macro3.py`, 4 casos que incluyen θ < 1, x > 0 y k₀ por encima y por debajo de k*):
  - Python no usa la silla del motor. Busca el consumo inicial por **disparo hacia adelante** sobre el sistema (k, c) completo (bisección de 70 pasos, DOP853 a 1e-12), y obtiene la raíz estable de los valores propios del jacobiano numérico.
  - Las fórmulas cerradas del motor coinciden en k*, c*, s* y r* a 1e-10 y en λ a 1e-6.
  - El consumo sobre la silla coincide a 2e-5, y la trayectoria k(10) y k(25) a 1e-4.
- **Propiedades:**
  - k* < k oro y c* < c oro: no hay ineficiencia dinámica.
  - s* = α(x + n + δ)/(δ + ρ + θx) en tres combinaciones de parámetros.
  - Con x > 0, r* = ρ + θx.
  - La silla es creciente, queda bajo la joroba para k < k* y sobre ella para k > k*, y su pendiente en E* es la del vector propio.
- **Caso exacto θ = 1/s*:** la silla debe ser c = (1 − s*)·f(k) y la tasa de ahorro debe quedar constante en toda la transición. El motor lo cumple con error menor que 1e-5, una prueba independiente de la precisión de la silla.
- **Regla del ahorro:**
  - Con s* < 1/θ, la tasa de ahorro baja durante la transición desde abajo.
  - Con s* > 1/θ, la tasa de ahorro sube.
- **Velocidad de convergencia:** el cociente de desvíos entre t = 140 y t = 150 reproduce λ de la linealización.

## Nivel 2 · Interfaz y auditoría de las gráficas

- En cada botón de choque de los dos simuladores:
  - la joroba dibujada es f(k) − (x + n + δ)k punto a punto;
  - la recta ċ = 0 está en k*;
  - el marcador E* está en (k*, c*).
- En el choque de paciencia:
  - E₁ está en el k* anterior (k no salta);
  - su consumo es el de la nueva silla, y es menor que c* anterior (el consumo cae en el impacto);
  - k(t)/k* termina en 1 ± 2 %.
- Con progreso técnico, la pendiente final de ln(Y/L) es x.
- Pulsar un choque pasa la pantalla al planteamiento «choque permanente». Al volver a «transición» se borran los deltas.
- El contrato de controles, el barrido de deslizadores (incluidos NaN y ±1e9), las fichas KaTeX y el renderizado Angular se generan solos para los dos simuladores.

## Lo que encontraron las pruebas

1. **El barrido de 120 muestras de `auditoria-triple` superaba los 5 s.**
   - Causa: la silla se integraba con paso fijo muy fino y se recalculaba dentro de la transición.
   - Corrección: paso adaptativo (cada paso mueve k y c como mucho un 1 %) y la transición reutiliza la silla ya calculada. Ahora tarda unos 1.1 s, y los fixtures siguen coincidiendo con las mismas tolerancias.
2. **Las dos fichas de un mismo simulador tenían el mismo título**, y `planteamientos.spec` exige títulos distintos. Ahora dicen «transición» o «choque permanente».
3. **Dos explicaciones de retos tenían tres frases**; la regla del banco son dos. Las acorté.
4. Un comentario `c*/y*` dentro de un bloque `/** */` cerraba el comentario antes de tiempo. Se reescribió.

## Decisiones de interpretación (según el libro)

- **Versión de Ramsey:** la de Sala-i-Martin cap. 3, con utilidad CRRA, descuento ρ − n por crecimiento de la población y producción Cobb-Douglas A·kᵅ. Es la misma de Aghion y Howitt 1.3.
- **«Con cambio técnico exógeno»:** progreso técnico que aumenta el trabajo a la tasa x (Sala 3.4), con todo en unidades de trabajo eficiente.

## Notas

- Para regenerar los fixtures: `python tools/fixtures_macro3.py` (requiere numpy y scipy).
- No se incluyeron en el commit, porque siguen sin seguimiento: `propuestas-diseno/`, `docs/` y `frontend/src/app/macro2/_tmp/`.
- Próximo bloque: Romer 90, schumpeteriano, Aghion-Howitt y Ventura.
