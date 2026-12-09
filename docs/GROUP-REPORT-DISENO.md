# GROUP PERFORMANCE REPORT — Fases 1-5 (diseño para validar)

Estado 08/12/2026: fases 1-4 implementadas (ver §9 con el estado real). Lo de abajo (§0-§8) es el diseño original, conservado como criterio.
Lo marcado **[verificado]** se comprobó leyendo el código de Nexo; lo demás es propuesta.

## 0. Hallazgo clave: ya existe el 70 % de la materia prima
Nexo NO necesita un módulo de datos nuevo. Necesita una **capa de composición** (informe grupal) sobre motores existentes:

| Pieza existente [verificado] | Archivo | Qué aporta al informe |
|---|---|---|
| Resultados y clasificación | `resultados.js`, `ClasificacionView`, `LigaView` | Resultado por partido (NPA > manual > texto), puntos, clasificación pegada de la RFEF (parser), proyección y objetivo de puntos (`org.objetivoPuntos`) |
| Partidos de Quinteto | `db.getPartidosNpa`, `npaSync.js`, `statsEngine.js` | goles a favor/en contra, tiros a puerta/fuera/palo, paradas, ocasiones (`occFor/occAgainst`), `goalEvents` con **fase de juego** y quinteto en pista, `rotations` |
| Motor de tablas | `informesEngine.js` (`construirTabla`) | Métricas por jugador/tramo/parte, ratios sobre totales, avisa si falta desglose |
| Memoria de temporada | `analisisEquipo.memoriaTemporada` | Récord, goles por fase, líderes, tramos, contenidos de entreno, asistencia %, lesiones, movimientos |
| Plan vs real, relaciones entreno↔resultado | `analisisEquipo.planVsReal`, `trabajoVsResultados` | Bloque 8 casi hecho (con cautela causal ya incorporada) |
| Asistencia / bienestar / RPE | `db.getAsistencia`, `bienestarStats.js`, `rpeNube.js` | Bloque 7 (RPE medio, bienestar 1-5, dolor, riesgo) |
| Evaluaciones físicas | `evaluaciones.js` | Medido vs estimado vs subjetivo (ya distinguidos) |
| Lesiones / disponibilidad | `db.getInjuries`, `DISPONIBILIDAD_ESTADOS`, `esSanitario`, `puedeVer` | Disponibilidad agregada; privacidad por rol ya existente |
| Modelo de juego | `db.getModeloJuego` | 6 campos de **texto libre** (identidad, conceptos, sist. ofensivo/defensivo, especiales, bibliografía). Sin estructura evaluable |
| Informes | `informe.js`, `InformesConstructorView`, `informesGuardados`, `docxWriter`, `hojas.js` | Constructor de tablas, resumen de periodo, exportación Word/Excel/CSV/PDF |
| Marca blanca | `getOrganizacion`, `ClubCrest`, `brand.js`, `espacios.js` | Escudo, colores, club, temporada, **un espacio por equipo** (clave con prefijo) → reutilización multiequipo/temporada ya resuelta |
| IA | `ia.js` (cadena de motores, límite diario, privacidad) | Redacción opcional de borradores; nunca obligatoria |

## 1. Las seis preguntas (resumen aplicable)

**1.1 Qué haría un profesional.** Director deportivo: balance vs objetivo. Entrenador: identidad y qué corregir. Analista: indicadores con denominador y muestra. Preparador físico: carga/disponibilidad. Psicólogo: cohesión *percibida vs observada*. Diseñador: dos capas de lectura. **Se integran solo 6 miradas**: competitivo, juego, físico, entreno, humano, decisión. No se añade «scouting de rival» ni «mercado» (fuera de alcance).

**1.2 Datos necesarios.** Imprescindibles: equipo/temporada/competición, plantilla, resultados, goles por fase, objetivo inicial. Recomendables: tiros/paradas, asistencia, RPE, minutos, lesiones. Complementarios: tabla de rivales, evaluaciones físicas, cuestionario de cohesión, valoración del staff por dimensión.

**1.3 Conocimiento.** Base ya en memoria del proyecto (RFEF Nacional A/B, formação, periodización táctica, constraints-led, portero-jugador). Bibliografía externa **no consultada en esta sesión** (ver §6): los criterios de umbral se marcan como *convención del cuerpo técnico, editable*, no como verdad científica.

**1.4 Métodos (utilidad/fiabilidad/coste/complejidad/mantenimiento).** Elegido: composición en JS puro sobre motores existentes + HTML imprimible (patrón de `memoriaHtml`/`planVisual`) + exportación DOCX/CSV ya existentes. Descartado: dashboard con librería de gráficos nueva (dependencia, mantenimiento) → SVG propio como en `TrendChart`/`RadarChart`. Descartado: PDF vía servicio externo (coste/privacidad).

**1.5 Validación.** Cada indicador lleva: fórmula, denominador, n mínimo, fuente y estado (`medido`/`registrado`/`estimado`/`valoración`). Con n < umbral se muestra el dato **sin etiqueta de nivel** («muestra insuficiente»). Correlación≠causalidad: reutilizar la cautela de `trabajoVsResultados`. Texto de diagnóstico siempre separado en 3 capas: **Dato · Observación del staff · Valoración/decisión**.

**1.6 Estándar mínimo.**
- A. Contenido: portada, resumen, clasificación, rendimiento colectivo (GF/GC, tiros, fases), DAFO con evidencia, plan de mejora con indicador de seguimiento y responsable.
- B. Diseño: 1 familia tipográfica de marca (la de Nexo: Oswald+Inter), color del club como único acento + 3 estados neutros, un gráfico = una pregunta, A4 imprimible sin romper tablas.
- C. Metodología: hecho ≠ valoración; nada sin fuente; «sin datos» visible, nunca relleno.
- D. Funcional: editable, regenerable, exporta a PDF(imprimir)/DOCX/CSV, opera con fuentes parciales.
La versión avanzada se construye encima: capa jugadores, comparativa 1ª/2ª mitad, escala interna.

## 2. Inventario de datos (disponibilidad REAL)

Leyenda: V = disponible y verificado en código · P = parcial · M = entrada manual · N = no existe.

| Dato | Fuente | Estado | Nota de fiabilidad |
|---|---|---|---|
| Equipo, club, temporada, color, escudo | `getOrganizacion`, `ClubCrest` | V | `temporada` puede estar vacía → pedir |
| Cuerpo técnico | `org.staff` | V | |
| Plantilla / puestos / n.º | `getPlayers` | V | |
| Resultado por partido, local/visitante | `resultadosPropios` | V | Partidos sin resultado se excluyen y se avisan |
| Puntos, GF/GC, V/E/D | derivados | V | |
| Clasificación de la liga | texto pegado RFEF | **P/M** | **No se actualiza sola** (login/cookies RFEF, comprobado 07/12). Fecha de pegado visible |
| Evolución de posición por jornada | — | **N** | Solo hay foto actual. Se guarda *snapshot* de la tabla cada vez que se pega (nuevo, pequeño) |
| Posición de rivales / comparación con rivales | tabla pegada | P | Solo equipos de la tabla |
| Objetivo de puntos | `org.objetivoPuntos` | V | Objetivo cualitativo inicial: M |
| Tiros a puerta/fuera/palo, paradas, ocasiones | `partidosNpa` | V | Solo partidos con informe Quinteto; n visible |
| Tiros concedidos | `occAgainst`; tiros rivales | P | Tiros del rival: **no** hay registro fiable → se usa `occAgainst` y paradas |
| Goles por fase de juego | `goalEvents.phase` | V | Vocabulario de fases = el de Quinteto; sin fase → «Sin fase» |
| Goles por 5' / por parte | `construirTabla` tramos | V | Requiere desglose por parte (partidos antiguos sin él se excluyen) |
| Rendimiento por quinteto | `goalEvents.onCourt` | V | Muestras pequeñas: advertir |
| Recuperaciones / pérdidas | jugadores NPA | V | Registro manual en directo → sesgo de quien codifica |
| Transiciones (ataque-def.) como categoría | — | **N** | Solo si las fases de Quinteto o Atalaya las etiquetan. Atalaya: `analisisAtalaya` (etiquetas libres) → **P** |
| Posesión, progresiones, superioridades | — | **N** | Atalaya V2 tracking: estimadas, no integradas → M o excluir |
| ABP (banda/esquina/falta/penalti) | fase de gol + catálogo ABP | P | Frecuencia/eficacia solo si el staff etiqueta; denominador (intentos) **N** → eficacia = «goles por ABP registrada», no % |
| Portero-jugador / 5x4 / inferioridad | fase de gol | P | Ídem; goles a favor/contra sí, intentos no |
| Minutos y participación | `rotations`, `minutosJugados` | V | |
| Asistencia a entrenos | `getAsistencia` | V | Estados «otro equipo» ya excluidos del denominador |
| RPE / bienestar / dolor | `bienestar` (+ sync Supabase) | V | Subjetivo: etiquetar como percepción |
| Cargas (sRPE por sesión) | `sesiones`, `sesionesEngine` | V | |
| Evaluaciones físicas | `evaluacionSesiones` | V | Medido |
| Lesiones, disponibilidad | `injuries`, `disponibilidad` | V | **Agregar a recuento y %; no nombres ni diagnóstico** |
| Sesiones, contenidos, objetivos | `sesiones`, `sesionesEngine`, `mesociclos` | V | Cantidad ≠ calidad (se dice en el informe) |
| Modelo de juego (texto) | `getModeloJuego` | P | Texto libre; la evaluación por principio es **M** |
| Valoración de fases del juego (ofensiva/defensiva/transiciones) | — | **M** | Rúbrica nueva (§4) |
| Cohesión / dimensión humana | — | **M** | Observación staff + minicuestionario jugadores (opcional) |
| DAFO, plan de mejora, mensaje final | — | **M** | Con sugerencias derivadas descartables (patrón `sugerencias.js`) |
| Temporadas anteriores | — | N | Solo vía copia de seguridad de otra temporada: **fuera de v1** |

## 3. Arquitectura propuesta

**Principio:** `informeGrupal` = lógica pura (patrón de `informe.js`/`analisisEquipo.js`, testeable con `node --test`), sin escribir en otros módulos.

```
src/informeGrupal/
  datos.js        recopila() -> {resultados, clasificacion, partidos, asistencia, bienestar, lesionesAgg, sesiones, org}  (SOLO lectura vía db.js)
  indicadores.js  catálogo: {id, bloque, label, formula, denominador, nMin, fuente, tipo(medido|registrado|estimado)} + calc()
  evaluacion.js   escala interna: criterios → nivel | 'sin muestra'
  manual.js       capa manual con procedencia
  render.js       HTML A4 imprimible (2 niveles: staff / jugadores)
src/components/InformeGrupalView.jsx   asistente: periodo · secciones on/off · fuentes · revisar · vista previa · exportar
tests/informeGrupal.test.mjs
```

**Almacenamiento (único cambio estructural, aditivo):** una clave nueva `noia-plan:informeGrupal` (con el prefijo de espacio automático) con `{id, periodo, jornadaRef, secciones, manual:{...}, snapshotClasif:[...]}`. Reutilizar `informesGuardados` si su forma lo admite (a comprobar; si no, clave propia). Debe entrar sola en la copia de seguridad (`allStorageKeys`) — **a verificar**. No toca migraciones ni claves existentes.

**Datos manuales con procedencia:** cada entrada `{valor, fuente:'staff'|'jugadores'|'oficial', fecha, autor, validado}`; editar conserva el valor anterior y su fecha; borrar pide confirmación.

**Navegación:** pestaña nueva **«Informe grupal»** en Informes (`navigation.js` + `App.jsx`: pocas líneas, como las existentes). Ningún módulo actual cambia.

**Privacidad:** lesiones solo como agregado; nombres de jugador únicamente en la capa staff y respetando `puedeVer`/perfil; la capa jugadores nunca incluye lesión individual, dolor ni valoración individual. La exportación pasa por la misma función de agregación (sin camino alternativo que eluda permisos). Menores: sin fotos ni nombres completos en la versión jugadores salvo activación explícita.

## 4. Doce bloques → origen y estado

| Bloque | Origen | v1 | Nota |
|---|---|---|---|
| 1 Identidad | org, plantilla, staff, escudo | auto | Pedir temporada/categoría si faltan |
| 2 Resumen | derivado + texto staff | auto+M | Los titulares generados *proponen*; el staff edita |
| 3 Clasificación | resultados + tabla pegada | auto+M | Gráficos: puntos acumulados por jornada (V), resultados por jornada (V), local/visitante (V), posición (solo con snapshots) |
| 4 Identidad de juego | rúbrica manual + goles por fase | M+auto | Rúbrica por **principio** con 4 campos: comportamiento observado · evidencia (clip/dato) · nivel · consecuencia. Sin casillas de relleno |
| 5 Rendimiento colectivo | Quinteto/Atalaya | auto | Catálogo con disponibilidad por indicador (§2); lo no medible se oculta, no se inventa |
| 6 ABP y especiales | fases de gol | P | Frecuencia y goles a favor/contra; **sin % de eficacia si falta denominador** |
| 7 Físico/disponibilidad | asistencia, RPE, lesiones agg | auto | Medido vs percibido en columnas separadas |
| 8 Entreno | memoria + plan vs real | auto | Cautela causal ya existente |
| 9 Humano | staff + cuestionario opcional | M | Dos columnas: observado por staff / percibido por jugadores. Cuestionario ≤ 8 ítems (Likert 1-5), anónimo, agregado con n mínimo (≥ 5) |
| 10 DAFO | M + sugerencias | M | Descripción, evidencia (enlace a indicador), repercusión, prioridad, actuación. Matriz FO/DO/FA/DA **obliga** a terminar con decisiones |
| 11 Plan de mejora | M + sugerencias | M | 3-5 prioridades, tipo (competitivo/táctico/físico/colectivo), indicador de seguimiento **enlazado al catálogo**, responsable, fecha de revisión, criterio de éxito |
| 12 Conclusiones | M | M | |

## 5. Sistema de evaluación interna

Niveles: **Consolidado · En desarrollo · Necesita atención · Prioridad de mejora** (+ **Sin muestra**).
- Cada dimensión se evalúa con **2-4 criterios** de su propia unidad; nunca se promedian dimensiones distintas ni hay «nota global».
- Umbrales: **referencia propia primero** (1ª mitad vs 2ª; objetivo fijado por el staff), no tablas externas inventadas. Todo umbral por defecto se muestra como «convención editable».
- Dimensión con n < mínimo → *Sin muestra* (no se colorea).
- Comparaciones (1ª vs 2ª mitad, objetivo vs real) solo sobre el mismo indicador y con la n de ambas.
- Sin radar. Visual: barra de nivel de 4 pasos, color neutro + acento del club (no semáforo rojo/verde).

## 6. Skills e investigación (honesto)
- **Hecho:** repasados los skills ya instalados relevantes (`dataviz`, `impeccable`, `frontend-design`, `design-system`, `ui-ux-pro-max`, `futsal-coach`, `memoria-temporada`, `informe-partido-noia`). Cubren diseño, visualización y dominio. **No hace falta instalar ninguno nuevo.**
- **No hecho:** búsqueda en skills.sh y bibliografía científica en Internet. Se propone hacerla *solo* tras validar el diseño, acotada a (a) validar indicadores de fútbol sala y (b) escalas de cohesión de equipo, citando fuente en el informe.

## 7. Riesgos y puntos ciegos
1. **Clasificación no automática** → el bloque 3 depende de pegar la tabla; sin snapshots no hay «evolución de posición».
2. **Partidos sin informe Quinteto** → métricas de juego sesgadas a los partidos codificados; se muestra «n de N partidos».
3. **ABP / transiciones / posesión**: sin denominador fiable hoy; mejor ocultar que inventar.
4. **Modelo de juego en texto libre**: la rúbrica es trabajo manual nuevo; riesgo de «más trabajo para el entrenador» (tu criterio *Nexo: sugerencias, no obligaciones*). Mitigación: todo opcional, precargado con sugerencias descartables.
5. **Menores**: la versión jugadores es un derivado con agregación, no un filtrado de la de staff.
6. Por verificar antes de implementar: forma exacta de `informesGuardados`, inclusión de la clave nueva en la copia de seguridad, fases reales presentes en `goalEvents` de los datos de Noia.

## 8. Plan por fases (propuesta)
1. **Núcleo:** `datos.js` + `indicadores.js` + `evaluacion.js` + tests; bloques 1, 3, 5, 7, 8 automáticos.
2. **Capa manual:** `manual.js` + bloques 4, 9, 10, 11, 12 + procedencia.
3. **Render y exportación:** HTML A4 (staff/jugadores) + DOCX/CSV reutilizando lo existente.
4. **Validación:** datos reales de Noia, prueba visual en pantalla, auditoría de privacidad, valoración 0-5 con evidencias.

## 9. Estado real (fase 4, 08/12/2026)

**Implementado:** núcleo de indicadores y escala interna (`src/informeGrupal/`), capa manual con procedencia, clasificación oficial con fotos, informe A4 en dos lecturas (staff / jugadores), exportación HTML, CSV de indicadores y **Word** (`informeGrupal/docx.js`, reutiliza `docxWriter.js`, mismas reglas de privacidad que el HTML).

**Verificado (evidencia):**
- Tests: `node --test tests/*.test.mjs` → 225 pasan (incluye .docx válido y sin fugas en lectura de jugadores). Build de Vite OK.
- Pantalla (navegador integrado, datos inventados): editar/validar/borrar con confirmación (cancelar conserva, aceptar borra), rúbrica, DAFO con avisos, matriz, plan, cuestionario anónimo (n=4 sin media, n=5 con media), sugerencias adoptar/descartar y persistencia tras recargar.
- Impresión: PDF generado con Edge headless (A4, color de club, escudo) para ambas lecturas: 6 y 5 páginas, sin títulos huérfanos ni filas partidas tras el ajuste de CSS. **No** se probó el diálogo de impresión real de Chrome/Windows (solo `--print-to-pdf`); por eso el HTML fuerza `print-color-adjust: exact`.
- Word: abierto y convertido a PDF con LibreOffice (tablas, títulos y color correctos).

**Corregido en esta fase:** (1) los textos libres perdían el foco al teclear (componente definido dentro del render) y «antes» guardaba cada tecla: ahora los campos confirman al salir; (2) cortes de página feos (secciones/filas); (3) campos sin estilo en el plan; (4) no había forma de quitar una respuesta del cuestionario («Quitar la última»); (5) aviso en la UI y en la lectura de jugadores: diagnóstico, retos, mensaje, rúbrica y DAFO (F/D/O) salen tal cual.

**Pendiente / límites conocidos:**
- No probado con los datos reales de Pablo (Nexo-app, puerto 5196): solo con datos inventados. Asistencia, bienestar y tabla pegada siguen vacíos en su Nexo real.
- Word: sin gráficos (línea de puntos/posición) ni selección de secciones; el escudo solo si es PNG/JPEG.
- Pulido visual mínimo (rejilla del plan, campos con estilo); no se hizo un rediseño editorial completo.
- Sin bibliografía externa para los umbrales (siguen siendo «convención editable»).
