# Reporte de pruebas · Econometría 1

**Rama:** `main` · feat(econometria1): Econometría 1 con 10 simuladores, fichas, retos y fixtures
**Fecha:** 7 de diciembre de 2026
**Fuente:** Maddala, *Introduction to Econometrics*, 2.ª ed. (1992), capítulos 3 a 8. Cada ficha cita su sección.

## Resultado global

| Verificación | Resultado |
|---|---|
| Suite Angular (`ng test`, Vitest) | **2241 / 2241 en verde** (6 omitidas). Antes de Econometría 1 eran 1916 |
| Pruebas de Econometría 1 por archivo | modelos 25, modelos avanzados 30, fixtures 27, simuladores 63, auditoría 10 |
| Auditoría triple (barrido, contrato, fichas) | 40 / 40 en los 10 simuladores |
| Modo Desafío | 30 retos nuevos; las pruebas del motor (694) siguen en verde |
| Fixtures independientes (statsmodels) | 26 casos |
| Tipos (`tsc` sobre app y specs) | Sin errores |
| Formato (Prettier) en archivos nuevos | Aplicado |
| Compilación de producción | Sin errores ni advertencias |
| Pruebas de mutación (un error inyectado en un motor) | 10 de 10 detectadas (entre 2 y 10 pruebas fallan); código restaurado |
| Revisión en el navegador | Los 10 simuladores con sus dos planteamientos y un reto; consola sin errores |

## Qué entra

Una materia nueva, **Econometría 1** (sigla E1), con 10 simuladores en 4 pilares. Todos trabajan con datos simulados de un proceso generador conocido (PGD). Así el estudiante compara siempre lo estimado con lo verdadero. Una semilla hace reproducible cada muestra.

Cada simulador trae:
- dos planteamientos;
- una ficha de teoría por planteamiento, con un ejercicio calculado por el propio motor;
- tres retos del Modo Desafío (Básico, Intermedio y Avanzado).

### Regresión simple

- **Mínimos cuadrados ordinarios (`mco-simple`):**
  - nube de puntos, recta de MCO frente a una recta de prueba y la SCR como parábola;
  - descomposición SCT = SCE + SCR y R²;
  - predicción con intervalos para la media y para una observación.
- **Distribución muestral e inferencia (`inferencia`):**
  - Monte Carlo de β̂₁: insesgadez, varianza σ²/Sxx y cobertura de los intervalos, también con errores uniformes o asimétricos;
  - prueba t a una o dos colas, con regiones de rechazo, valor p y la función de potencia exacta (t no central).
- **Formas funcionales (`formas-funcionales`):** lineal, log-log, log-lin y lin-log, con la elasticidad y el efecto marginal en un punto.

### Regresión múltiple

- **Variable omitida e irrelevante (`omitida`):** sesgo β₂·δ̂ al omitir X₂, y la pérdida de eficiencia al incluir una variable que sobra.
- **Multicolinealidad (`multicolinealidad`):**
  - FIV, elipse de confianza conjunta frente a los intervalos individuales y la nube de β̂ en Monte Carlo;
  - regresión ridge, con su traza y el ECM descompuesto en sesgo² y varianza.
- **Prueba F y restricciones (`prueba-f`):** significancia conjunta y la restricción β₁ + β₂ = 1 (rendimientos constantes), con F por SCR restringida y no restringida.

### Violación de supuestos

- **Heterocedasticidad (`heterocedasticidad`):**
  - detección con Goldfeld-Quandt, Breusch-Pagan y White;
  - corrección con errores estándar de White (HC0) y MCP factible, comparados por Monte Carlo.
- **Autocorrelación (`autocorrelacion`):**
  - detección con Durbin-Watson (distribución nula exacta para la X de la muestra) y Breusch-Godfrey;
  - corrección con Cochrane-Orcutt, con el sesgo del error estándar de MCO medido por Monte Carlo.

### Variables cualitativas

- **Variables dicótomas (`dummies`):** cambio de intercepto, cambio de pendiente y la prueba de Chow.
- **Modelos de probabilidad (`probabilidad`):**
  - MPL frente a logit y probit por máxima verosimilitud (Fisher scoring), con la escala de Amemiya y el perfil de ln L;
  - efectos marginales en un punto, en la media y promedio.

### Retos nuevos

Son 30, todos con solución exacta en la rejilla de los deslizadores. Las metas que dependen de la muestra se calibraron con una búsqueda en esa rejilla. Algunos ejemplos:
- «Gánale a MCO»: ninguna recta de prueba baja la SCR de MCO;
- «Potencia del 80 %»: el n que da potencia 0.8;
- «La regla del 10»: la correlación que lleva el FIV a 10;
- «DW en 1.5»: la ρ que lleva el Durbin-Watson a 1.5;
- «Rectas que se cruzan»: el cambio de pendiente que cruza las rectas en X = 9.5;
- «Efecto promedio de 0.1»: el β₁ cuyo efecto marginal promedio es 0.1.

## Nivel 1 · Matemático y teórico

**Fixtures independientes** (`tools/fixtures_econometria1.py`):
- Python replica el generador (mulberry32 y Box-Muller) y obtiene la misma muestra bit a bit.
- Estima con statsmodels y scipy, no con las fórmulas del motor. Usa OLS, HC0, `het_white`, `durbin_watson`, WLS, Logit y Probit con `get_margeff`, y la t no central de scipy para la potencia.
- Tolerancias relativas:
  - 1e-9 en coeficientes, errores estándar, SCR, R² y F;
  - 1e-8 en valores p;
  - 1e-7 en Cochrane-Orcutt (iterativo);
  - 1e-6 en logit y probit, cuyos coeficientes, errores estándar y efectos marginales vienen de una optimización.

**Propiedades:**
- **MCO:** SCT = SCE + SCR, residuos ortogonales a X, y la SCR es mínima en β̂.
- **Inferencia:** con R grande, la media de β̂₁ está a menos de 4 errores de Monte Carlo de β₁, y la cobertura del IC queda cerca del nivel nominal. La potencia en b₁⁰ vale α.
- **Omitida:** el sesgo medio coincide con β₂·δ̂.
- **Multicolinealidad:** la varianza crece como 1/(1 − r²). Ridge con k = 0 es MCO.
- **Heterocedasticidad:** MCP con los pesos verdaderos es más eficiente que MCO. El ee de MCO falla y el de White no.
- **Autocorrelación:**
  - DW ≈ 2(1 − ρ̂) con la diferencia exacta acotada;
  - los errores AR(1) son estacionarios;
  - Cochrane-Orcutt es un punto fijo, y su intercepto cumple β₀(1 − ρ) = intercepto de la regresión transformada.
- **Dicótomas:** el F de Chow coincide con su definición (SCR restringida frente a las dos submuestras).
- **Binarias:**
  - el gradiente de ln L se anula en el estimador de MV;
  - el efecto marginal promedio coincide con el de statsmodels;
  - la separación perfecta se avisa.

## Nivel 2 · Interfaz y auditoría de las gráficas

- **Auditoría de los 10 simuladores:** las trazas dibujadas son los valores del motor. Por ejemplo:
  - la recta «Pendiente ρ̂» en autocorrelación;
  - el «DW observado» frente al «DW crítico al 5 %»;
  - el «F de Chow observado»;
  - el «Estimador de MV» en el perfil de ln L.
- **Pruebas generadas para los 10:**
  - contrato de controles;
  - barrido de deslizadores (mínimo, centro, máximo, vacío y ±1e9);
  - fichas KaTeX con ejercicio cargable y títulos distintos por planteamiento;
  - renderizado Angular y retos sobre la rejilla.

## Nivel 3 · Límites y mutaciones

Se inyectó un error en cada motor y se corrieron las pruebas de Econometría 1:

| Error inyectado | Pruebas que fallan |
|---|---|
| Durbin-Watson empieza en t = 2 | 3 |
| White HC0 con \|e\| en vez de e² | 5 |
| Chow con n − 3 grados de libertad | 4 |
| Densidad logística igual a F | 10 |
| Cochrane-Orcutt sin dividir el intercepto por 1 − ρ | 2 (con la prueba nueva) |
| Ridge con k² | 4 |
| Intervalo de predicción sin el 1 | 5 |
| Goldfeld-Quandt quita un tercio | 3 |
| Cola χ² mal escalada | 5 |
| Breusch-Godfrey sin X en la auxiliar | 4 |

## Lo que encontraron las pruebas

1. **El intercepto de Cochrane-Orcutt no tenía prueba:** la mutación pasaba sin que fallara nada. Se agregaron dos verificaciones: la forma rápida debe dar el mismo intercepto que la forma con matrices, y β₀(1 − ρ) debe igualar el intercepto de la regresión transformada.
2. **Agotamiento de memoria del worker (código 134):** un parámetro opcional calculaba el regresor antes de validar n, y con n = 1e9 intentaba crear mil millones de valores. Ahora se valida primero.
3. **El barrido pasaba el límite de 5 s:**
   - El Monte Carlo de cada réplica calculaba valores p que nadie usa. Ahora tiene formas cerradas rápidas (`simpleRapida`, Cochrane-Orcutt en el lugar).
   - Φ(z) se calculaba con la gamma incompleta. Ahora usa el algoritmo de Hart (West, 2005), unas 3 veces más rápido. Una prueba nueva lo compara con la gamma incompleta de −37 a 37 (error absoluto < 1e-15) y los fixtures de statsmodels siguen pasando.
   - La curva de potencia guarda los nodos de la t no central y el valor crítico.
   - La traza ridge hace una sola pasada de Monte Carlo en vez de dos.
   - Topes de los deslizadores: R ≤ 600 en inferencia, heterocedasticidad y autocorrelación; R ≤ 400 en multicolinealidad; n ≤ 1000 en probabilidad.
   - Aun así, estos simuladores tardan 1.3–2.7 s por barrido en una máquina sola, y unas 2.5 veces más con la suite en paralelo. El barrido de Econometría 1 tiene ahora un límite de 15 s; el resto de la aplicación sigue con 5 s.
4. **Un control con `visibleSi` propio no se ocultaba:** el motor solo admite `visibleSi` por grupo, así que el cambio de pendiente δ₁ quedó en su propio grupo.
5. **La bienvenida de UIFCITO** no nombraba Macro 3 ni Econometría 1. Ya los nombra.

## Decisiones de interpretación

- **Temario:** no hubo programa del curso. Se siguió Maddala, capítulos 3 a 8. Ecuaciones simultáneas (cap. 9) quedan para Econometría 2.
- **Datos simulados en lugar de bases reales:**
  - el PGD conocido permite mostrar sesgo, eficiencia y cobertura, que con datos reales no se ven;
  - X queda fija entre réplicas, como en el supuesto clásico de Maddala.
- **Distribución nula del Durbin-Watson:** se simula para la X de la muestra en lugar de usar las tablas de dL y dU. Así no hay zona inconclusa y el valor crítico es exacto.

## Notas

- Para regenerar los fixtures: `python tools/fixtures_econometria1.py` (requiere numpy, scipy y statsmodels).
- No se incluyeron en el commit, porque siguen sin seguimiento: `propuestas-diseno/`, `docs/` y `frontend/src/app/macro2/_tmp/`.
