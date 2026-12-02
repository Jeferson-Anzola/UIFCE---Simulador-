# Reporte de pruebas · Macroeconomía 3, Bloque 1 (Solow, AK, AK con tecnología y Romer 86)

**Rama:** `main` · feat(macro3): nueva materia de crecimiento económico, bloque 1
**Fecha:** 1 de diciembre de 2026
**Fuentes:** Sala-i-Martin, *Apuntes de crecimiento económico* (2.ª ed., partes 1–3) y Aghion y Howitt, *The Economics of Growth* (2009).

## Resultado global

| Verificación | Resultado |
|---|---|
| Suite Angular (`ng test`, Vitest) | **1722 / 1722 en verde** (6 omitidas, como antes). Antes del cambio: 1606 |
| Pruebas nuevas de Macro 3 | 79 (modelos 24, fixtures 19, simuladores 27, auditoría 9), más las que se generan solas en `auditoria-triple` (172) y `desafio` (502) |
| Tipos (`tsc` sobre app y specs) | Sin errores |
| Formato (Prettier) en archivos nuevos | Aplicado |
| Compilación de producción | Sin errores ni advertencias |
| Pruebas de mutación (4 errores inyectados al motor) | 4 de 4 detectados; código restaurado |
| Revisión en el navegador | Solow, AK, AK con tecnología y Romer 86 con valores por defecto; consola sin errores |

## Qué entra en este bloque

- **Nueva materia Macroeconomía 3** (sigla M3) en el catálogo, con 4 pilares y los 10 modelos pedidos. Los 4 de este bloque están listos y los otros 6 aparecen como «próximamente».
- **Solow pasa de Macro 2 a Macro 3** con los mismos valores del ejercicio (k* = 4, y* = 2, c* = 1.4). Sus 3 retos conservan su id, así que el progreso guardado de los estudiantes no se pierde. La pantalla gana dos paneles:
  - el diagrama de Sala-i-Martin de la tasa de crecimiento, γₖ = s·A·k^(α−1) − (n + g + δ);
  - la trayectoria de ln(Y/L) con la solución exacta de Bernoulli, la vida media y el capital inicial k₀/k* como control.
- **AK**, con dos planteamientos: AK puro y la función «Sobelow» de Sala (A·k + B·kᵅ). Se comparan dos países para ver la ausencia de convergencia en el AK puro y la convergencia condicional en Sobelow.
- **AK con hogares que optimizan** (Sala cap. 5, A&H 2.3), con dos planteamientos: un capital, y capital físico más humano.
  - Muestra el plano (k, c) con la senda óptima como rayo, el diagrama de Euler r = ρ + θγ y las trayectorias.
  - Trae 4 choques: impuesto, paciencia, productividad y suavizar el consumo.
- **Romer (1986)**, con dos planteamientos:
  - Romer: aprendizaje por la práctica con mercado frente a planificador, subsidio óptimo σ* = (1 − α)/α y efecto escala.
  - Frankel: los tres casos según α + η, con K* estable, crecimiento endógeno o explosión.
- **12 retos nuevos** en Modo Desafío (3 por simulador), con solución alcanzable en la rejilla de los deslizadores.

## Nivel 1 · Matemático y teórico (43 pruebas)

- **Fixtures independientes** (`tools/fixtures_macro3.py`, 19 casos): SciPy resuelve cada modelo sin usar las fórmulas cerradas del motor.
  - Usa raíces con brentq, la regla de oro con minimize_scalar e integración DOP853 a 1e-11 de k̇, K̇ y del sistema (c, k).
  - El consumo inicial del AK óptimo se halla por disparo, y los rendimientos privado y social de Romer por derivada numérica.
  - El motor TypeScript coincide con tolerancia relativa de 1e-7 a 1e-12. El disparo es la excepción, con 2e-4, porque usa horizonte finito.
- **Solow:**
  - Ejercicios del modal: k* = 4 y 9, y la regla de oro k = 100/9 y c = 5/3.
  - La solución exacta cumple la EDO (derivada numérica) y converge a k*.
  - El signo de γₖ cambia en k*.
  - La vida media cierra la mitad de la brecha.
  - La pendiente final de ln(Y/L) es g.
- **AK:**
  - En el AK puro, γ no depende de k y la brecha entre países es constante (ln 4).
  - En Sobelow, γ decrece con k y tiende a s·A − (δ + n), y k* = 25 cuando s·A < δ + n.
- **AK óptimo:**
  - γ = (A − δ − ρ)/θ = 3 % con c/k = 0.05.
  - El rayo es invariante.
  - Con τ = 0.4 se obtiene γ = 1.2 %.
  - Ã = A·αᵅ(1 − α)^(1−α) y H/K = (1 − α)/α.
  - Si no se cumple la transversalidad, sale un error claro.
- **Romer 86 y Frankel:**
  - Mercado 1 % y planificador 5.5 %.
  - Con σ* = 1.5 el mercado iguala al planificador.
  - Efecto escala en L.
  - Los tres casos de α + η: K* = 32 estable, crecimiento al 5 % y K* inestable que explota o colapsa.

## Nivel 2 · Interfaz y auditoría de las gráficas (36 pruebas)

- **Contrato de los 4 simuladores en cada planteamiento:**
  - ids únicos y valores por defecto en rango;
  - figura sin NaN ni infinitos, con marcadores y ejes acotados;
  - cada botón de choque deja la curva fantasma «(inicial)».
- **Lo dibujado es el modelo:**
  - **Solow:** en todos los choques, las curvas de inversión y reposición coinciden punto a punto con las analíticas, y la trayectoria del panel D es la solución exacta. Los paneles A y C comparten el eje k del panel B.
  - **AK:** la recta δ + n y la asíntota de largo plazo.
  - **AK con tecnología:** el rayo tiene pendiente c/k, el equilibrio de Euler está en (γ, r) y cumple r = ρ + θγ.
  - **Romer:** los marcadores de mercado y de planificador están donde cruzan las rectas.
  - **Frankel:** la curva de ahorro es s·A·K^(α+η−1).
- **Fichas de teoría** por planteamiento: conceptos, fórmulas en KaTeX, fuente con autor (Sala-i-Martin) y un ejercicio que carga en la gráfica sin errores.
- **Componentes Angular** renderizados: el panel de controles y el modal de teoría de los 4 simuladores.

## Nivel 3 · Casos límite y triple auditoría

- Cada deslizador en mínimo, centro, máximo, NaN, −1e9 y 1e9, en cada planteamiento: siempre un aviso o una gráfica válida, sin excepciones.
- `auditoria-triple` cubre los 4 simuladores nuevos de forma automática:
  - defaults en la rejilla del paso;
  - barrido aleatorio sin NaN;
  - KaTeX de cada ficha y de la tarjeta del catálogo;
  - ejemplo completo y calculable.
- `desafio.spec` valida los 12 retos nuevos: exactamente 3 por simulador listo, solución alcanzable, y estado inicial que no resuelve el reto.

## Lo que encontraron las pruebas

1. **AK con A o s absurdos (1e9).** El producto se desbordaba a infinito en el horizonte. Ahora, si |γ|·T > 300, sale un aviso («la tasa de crecimiento es tan alta que el producto se desborda»).
2. **Un caso de fixture violaba la transversalidad** (θ = 0.8 con r − n < γ). El disparo de Python devolvía un número sin sentido, y el motor lo rechazaba con razón. Cambié el caso a θ = 1.5.
3. **Frankel con α + η = 0.8.** La convergencia a K* es lenta (tasa 1 %), así que la prueba de estabilidad usa un horizonte de 3000 en lugar de 1000.

## Decisiones de interpretación (según el libro)

- **«AK con tecnología»:** el AK con hogares que optimizan (Ramsey con tecnología AK), tal como aparece en Sala cap. 5 y A&H 2.3.
- **«Schumpeteriano»:** A&H cap. 4.
- **«Aghion-Howitt»:** el modelo de capital más innovación de A&H 5.4.
- **«Ventura»:** la economía abierta AK de Acemoglu y Ventura (A&H 2.5).

## Notas

- Para regenerar los fixtures: `python tools/fixtures_macro3.py` (requiere numpy y scipy).
- No se incluyeron en el commit, porque siguen sin seguimiento: `propuestas-diseno/`, `docs/` y `frontend/src/app/macro2/_tmp/`.
- Próximos bloques:
  - Bloque 2: Ramsey y Ramsey con cambio técnico exógeno.
  - Bloque 3: Romer 90, schumpeteriano, Aghion-Howitt y Ventura.
