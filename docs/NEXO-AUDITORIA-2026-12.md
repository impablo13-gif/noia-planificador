# Nexo — auditoría y propuesta (07/12/2026)

Estado: SOLO diagnóstico y propuesta. Nada de esto está implementado. Documento de continuidad.

## 1. Verificado en pantalla (dev, puerto 5195, perfil vacío + calendario incluido)
- 16 entradas en el menú lateral + 55 pestañas hijas = **71 rutas**. Las 71 cargan sin errores de JS no capturados
  (recorrido automático por hash; con datos casi vacíos, así que "carga" no prueba que funcionen con datos reales).
- Ajustes: 126 botones y ~6.600 caracteres en una sola pantalla (la más cargada).
- Mi Nexo concentra 13 pestañas (rutinas, proyectos, estado del equipo, jornada, segundo entrenador, modo pista,
  cuerpo técnico virtual, automatizaciones, diario, revisión, tiempo).
- Pestañas casi vacías con perfil sin datos: Plantilla, Mercado, Bienestar, Lesiones (180-270 caracteres).

## 2. Planificación: tres piezas sin conectar
| Pieza | Ruta | Qué hace | Conexión |
|---|---|---|---|
| Microciclo tipo | `microciclo` (`MicrocicloView.jsx`, 43 líneas) | Plantilla MD+1…MD-1: objetivo, fase de carga, RPE, minutos, contenidos, UA previstas. Editable | Alimenta propuestas de sesión y control de carga («una referencia») |
| Micro y mesociclo (PDF) | `plan-visual` (`PlanVisualView`, `planVisual.js`) | Genera «Calendario semanal» desde calendario, sesiones y partidos; edición por día; PDF A4 | Lee calendario/sesiones/partidos |
| Mesociclos | `mesociclos` (`MesocicloView`) | Genera un PROMPT para pegar en Claude y pegar la respuesta de vuelta | Solo texto; sin enlace a sesiones |

El «Calendario semanal» de la imagen del encargo es el que genera `plan-visual` (origen: `Nueva carpeta/microciclo-semanal/microciclo.html`).
**No está confirmado** que ese sea el «diseñador de microciclo» de la otra conversación.

Relación microciclo → sesiones → tareas → objetivos → contenidos → cargas → evaluación: existen eslabones sueltos
(`contenidos`, `plan-real`, `carga`), pero no hay una entidad «microciclo» única que los enlace. Pendiente de medir en código.

### Implementado (07/12/2026)
- `planVisual.js` `microciclo(..., { tipo })`: cada día con entreno recibe `ref` (objetivo, RPE, minutos del «Microciclo tipo» para su MD) y `ua`.
- `PlanVisualView`: muestra «RPE x · y′» bajo el día y la carga semanal prevista (solo en pantalla, no en el PDF). Test añadido; 185/185 pasan.
- IA (`src/ia.js`): `preguntar()` ahora recorre `cadenaMotores(cfg)` = motor elegido + `cfg.reserva` (solo lo que el usuario marca, en Ajustes → IA)
  con `conReserva()`; registra cada intento en `nexo:ia-uso` (últimas 100: motor, modelo, ms, ok, error, caracteres; nunca el texto de la consulta).
  `saleDelDispositivo` cuenta también `api` como reserva (los avisos de privacidad siguen saltando). Panel «Uso en las últimas 24 h» en Ajustes.
  Verificado en pantalla con Ollama local real (respuesta en 16,9 s) y con un fallo forzado (404 → reserva Chrome, ambos registrados). 190/190 tests.
  Límites: no hay tokens reales del proveedor (solo caracteres), ni control de cuota diaria, ni elección de modelo por tarea.
- Navegación (`navigation.js`): sección **Planificación** (ruta `plan-visual`, sustituye a «Mesociclos» en el menú) con 5 pestañas:
  Semana y mesociclo · Microciclo tipo · Mesociclo con IA · Control de contenidos · Plan vs hecho. Tareas queda con Biblioteca, Banco, Sesiones y Del problema a la sesión.
  Las rutas no cambian (`#/mesociclos` sigue valiendo). Quien tuviera «Mesociclos» fijado en su menú personal debe fijar «Planificación».
  Verificado en pantalla; 190/190 tests. Es una fusión de ubicación: las 5 vistas siguen siendo independientes.
- Resultados y clasificación (`src/resultados.js`, `ClasificacionView.jsx`, 07/12/2026): marcador a mano (`golesF`/`golesC`) en la ficha del partido
  si no hay informe NPA STATS (con informe manda el informe; orden: NPA > manual > texto del resultado). «Liga y objetivos» cuenta también esos marcadores.
  Nueva sección **Clasificación** (Análisis): Clasificación y jornada · Liga y objetivos · Actas de la liga. Calcula sola: puntos, próximo partido y rival en la
  tabla, último resultado, partidos jugados sin resultado (se anotan ahí mismo) y posición estimada si Nexo tiene más puntos que la tabla pegada.
  Verificado en pantalla; 194/194 tests.
  LÍMITE (comprobado 07/12/2026): la tabla de los demás equipos NO se actualiza sola. `resultados.rfef.es` exige sesión con cookies (un `fetch` desde la
  app recibe una redirección a login) y los marcadores de cada partido van ofuscados con scripts/estilos; no se descifran. Se pega la tabla copiada de la web.
- Plan vs real en el calendario semanal: bajo cada día con referencia, y si el día ya pasó, se ve el RPE real medio del grupo (solo en pantalla, no en el PDF).
- IA: límite diario de consultas para la API propia (`cadenaConLimite`; al llegar al tope la API sale de la cadena y avisa) y «Memoria de la IA»
  (notas del entrenador, máx. 1500 caracteres, solo en el dispositivo, añadidas al mensaje de sistema). 200/200 tests.
- IA (08/12/2026): «Más IA gratuitas» (`cfg.extras`, presets Cerebras, Mistral, Hugging Face además de Groq/Gemini/OpenRouter; cada una con clave y límite diario propios;
  entran tras el motor elegido y su reserva) y «Motor preferido por tarea» (`cfg.porTarea`, tareas `asistente` y `generador`). Los límites reales de cada plan NO están comprobados.
- Microciclo: `fichaMicrociclo()` deriva (sin guardar nada) sesiones, tareas de biblioteca, objetivo semanal y UA previstas/reales; se ve bajo cada semana en pantalla. 202/202 tests.
- (Superado arriba) entidad «microciclo» única compartida, enlace con tareas/sesiones por objetivo, plan vs hecho dentro del calendario semanal.

## 3. IA actual (`src/ia.js`)
- Una función `preguntar()`, 4 motores: WebLLM (navegador), Chrome integrado, local (Ollama/LM Studio), API propia.
- Solo 2 consumidores: `AsistenteCentral.jsx`, `IaComponents.jsx` (la abstracción es fácil de ampliar).
- Faltan: enrutado por tarea, reserva automática entre proveedores, cuotas/consumo, herramientas con permisos, memoria.
- Presets de API posiblemente desactualizados: `llama-3.3-70b-versatile` en Groq (ver §4).
- `nubeConfig.js` contiene una clave web de Firebase (pública por diseño; depende de las reglas de Firebase, no revisadas).

## 4. APIs gratuitas — comprobado 07/12/2026 en documentación oficial
| Proveedor | Comprobado | Fuente |
|---|---|---|
| Gemini | Los límites por modelo del plan gratuito **ya no están en la doc**: solo se ven en AI Studio con cuenta. Límites por proyecto; RPD se reinicia a medianoche del Pacífico | ai.google.dev/gemini-api/docs/rate-limits |
| Groq | Plan Free con límites propios. Ej.: `openai/gpt-oss-120b` 30 RPM, 1K RPD, 8K TPM, 200K TPD. La lista cambia (gpt-oss, qwen3.8). El modelo del preset no apareció en la parte leída | console.groq.com/docs/rate-limits |
| OpenRouter | Límites de modelos gratuitos por petición/día (la doc muestra un ejemplo de 1.000/día; depende de la cuenta). Errores 402/429 documentados | openrouter.ai/docs/api-reference/limits |
| Cerebras, Hugging Face, Ollama | **No comprobados** | — |

Privacidad/retención de datos de cada proveedor: **no comprobada**. Para datos de menores, usar local por defecto.

## 5. Propuesta (por validar con el entrenador)
1. Navegación: mantener menú de 5 grupos; mover «Estado del equipo» a Bienestar/Equipo; unir las 3 entradas de IA en un solo
   «Centro de IA»; fusionar «Microciclo tipo» + «Micro y mesociclo» + «Mesociclos» en una sección «Planificación» con el
   microciclo como entidad central.
2. Dashboard: «Mi Nexo» con 4 bloques máximo (hoy, semana vs plan, carga/disponibilidad, pendientes). Solo con datos existentes
   (RPE, asistencia, sesiones, partidos).
3. IA: router sobre `preguntar()` (principal → secundario → local → sin IA), contador de uso real por respuesta del proveedor,
   herramientas de solo consulta primero; las que modifican datos, solo como propuesta con confirmación y registro.
4. Orden: (a) commitear lo pendiente; (b) router + contador; (c) Planificación; (d) dashboard.

## 6. Pendiente de verificar
Contenido de las vistas con datos reales; reglas de Firebase; cuotas de Cerebras/HF; calidad en español de cada modelo;
suite de tests (`npm test`) no ejecutada en esta auditoría.

### Implementado (08/12/2026): panel de gráficos y ciclo de amarillas opcional
- `src/graficos.js` (series puras) + `components/Graficos.jsx` (LineChart/BarChart SVG, accesibles, sin dependencias) + `components/DashboardNexo.jsx` en Mi Nexo:
  pendientes por vencimiento, asistencia semanal %, RPE medio semanal, puntos de liga acumulados. Selector 4/8/12 semanas, ocultable, «Ver registros» a la pantalla de origen,
  estado vacío sin datos; los huecos cortan la línea (no se inventan valores). Verificado en pantalla con datos de prueba (G/E/P y goles cuadran). 231/231 tests.
- Ciclo de amarillas: por defecto 0 (sin ciclo); 0 sigue registrando tarjetas. Quien ya guardó 5 lo conserva.
- Pendiente de gráficos: dashboards por área (proyectos, documentos, jugadores), filtros por jugador/proyecto, widgets reordenables, apertura del registro concreto desde un punto.
- Ajustes (09/12/2026): dividido en 6 pestañas (Club y entrenos · Cuerpo técnico · Apariencia y menú · Avisos y dispositivos · IA · Privacidad). Antes una sola pantalla con ~126 botones; ahora 6-27 por pestaña salvo «Apariencia y menú» (89: es el editor que lista todas las secciones con subir/bajar/fijar). Pendiente: compactar ese editor. 231/231 tests.
- Dashboards por área (09/12/2026): `DashboardPlantilla` (disponibilidad, minutos de informes NPA, amarillas y rojas por jugador; las tarjetas se muestran haya ciclo o no) en Plantilla y `DashboardTareas` (banco por contenido y por momento) en Tareas. Helpers `contarPor`/`topBarras` en `graficos.js`. Verificado en pantalla con datos de prueba; 233/233 tests. Pendiente: Lesiones, Documentos, Proyectos, Convocatorias; filtros por jugador/proyecto.
- Paneles de Lesiones y Proyectos (09/12/2026): `DashboardLesiones` (por zona, estado, mes de inicio y baja media; vive dentro de `InjuriesView`, que ya solo ven los perfiles sanitarios) y `DashboardProyectos` (avance % de activos, tareas hechas/pendientes/vencidas, proyectos por estado). `lesionesPorMes`/`mediaDiasBaja` en `graficos.js`. Barras con ancho máximo. Verificado en pantalla con datos de prueba; 234/234 tests. Pendiente: Documentos, Convocatorias; filtros; reordenar widgets.
- Editor del menú (09/12/2026): «Personalizar el menú» (ocultar, ordenar, favoritos) va ahora en un desplegable cerrado dentro de Ajustes → Apariencia y menú; el modo Esencial/Completo queda fuera. Mismos controles, sin cambios de datos.

## Indexador de carpetas autorizadas (Documentos > En mi ordenador)

- `src/indiceCarpetas.js` + `components/IndiceCarpetas.jsx`. El usuario elige carpetas (Chrome/Edge, File System Access API, solo lectura); se indexan ruta, nombre, tamaño, fecha y los primeros 20.000 caracteres de txt/md/csv/json. Índice en IndexedDB (`nexo-indice`), sin servidor. Nunca modifica ni borra archivos; «Quitar» borra solo el índice.
- Validado: tests de búsqueda (sin acentos, todas las palabras, nombre primero) y UI con entradas sembradas. NO validado: el selector real de carpetas ni indexar una carpeta grande (el navegador del preview no expone la API).
- Límites: no lee dentro de PDF/Word; hay que pulsar «Actualizar» tras cambios; Firefox/Safari no lo soportan (alternativa: «Mis documentos»). Pasar de una carpeta a todo el disco sin reautorizar exigiría un servicio local.

## Panel de Documentos

- `components/DashboardDocumentos.jsx` en `DocumentosView`: documentos por carpeta, estado de caducidad (solo los que tienen fecha) y adjuntos de la app por origen. Sin datos no se dibuja. Validado con 4 documentos de prueba (2/1/1 por carpeta; 1 vencido, 1 en ≤30 días, 1 vigente). No cubre los archivos del índice de disco ni Convocatorias.

## Panel de Convocatorias

- `components/DashboardConvocatorias.jsx` en `JornadaView` (no se imprime): por jugador, veces convocado y veces de inicio, sobre partidos ya jugados con convocatoria guardada (`convocatoriasPorJugador` en `graficos.js`, con test). Sin convocatorias guardadas no se dibuja.
- Validado con 3 jugadores y 2 convocatorias de prueba. Solo cubre las convocatorias del club; las de Selección (`seleccion.js`) no tienen panel. Sin filtro por competición ni comparación con minutos reales.

## Revisión de navegación

- Comprobado por script y ahora por test (`tests/navegacion.test.mjs`): 70 ids, sin duplicados, ninguna ruta huérfana en `App.jsx` y ninguna entrada de menú sin pantalla; cada pestaña pertenece a una sola sección. Menú lateral: 16 entradas en 5 grupos.
- Hallazgo pendiente de decisión: la sección «Mi Nexo» agrupa 15 pestañas de naturaleza distinta (rutina diaria, organización, reflexión) y Herramientas 10. La interfaz ya las recoge en «Más (n)», así que no se rompe nada, pero es la zona más cargada. No se ha movido ninguna ruta.
- No revisado: teclado y móvil, ni el orden real de uso (no hay métricas de uso).

## Mi Nexo por grupos

- Las 15 pestañas de «Mi Nexo» llevan ahora un campo `grupo` (Hoy · Organización · Reflexión) y la barra y el desplegable «Más» muestran la etiqueta del grupo. Ninguna ruta cambia de sitio ni de id (el test de navegación sigue pasando); solo el orden dentro de la sección. Con el menú esencial, las etiquetas se repiten si el uso reciente intercala grupos.
- Pendiente: Herramientas (10 pestañas) sin agrupar; no revisado en móvil ni con teclado.

## Cartel de convocatoria vs plantilla de Canva

- Validado contra la exportación de la plantilla que aportó el usuario (1080×1350, «J12 FS SALAMANCA», «Domingo 06/12 14:30. P.M Lazarillo de Tormes», 7+7 jugadores, brazalete de capitán, guantes de porteros, escudo abajo). El cartel (`cartel.js`) ya reproducía la estructura y las posiciones; el dato de salida coincide palabra por palabra.
- Corregido: la tipografía. Montserrat cursiva 700 (`@fontsource/montserrat`, libre y local) ahora va incluida y se espera a que cargue antes de dibujar; antes caía a la fuente del sistema.
- No reproducible desde aquí: la foto de fondo (balones desenfocados) es del club; se sube en «Foto de fondo del cartel» y sin ella se usa un fondo dibujado parecido. Escudo: se usa el del club si está subido (no probado en este perfil). Canva sigue sin ser dependencia.

## Clasificación: tabla con escudos y refresco automático

- Ya existía la descarga automática: `scripts/rfef-clasificacion.mjs` (resuelve la cookie de sesión de la RFEF) + el repositorio público `nexo-datos`, que publica `clasificacion.json` cada 3 h. Comprobado hoy: el JSON se publicó el 09/12 con 16 equipos y jornada 12. Así que la limitación «no se puede leer» del audit anterior estaba superada para el equipo principal; sigue sin haber fuente para otros grupos (variables `RFEF_COMP`/`RFEF_GRUPO`).
- Nuevo: `TablaClasificacion.jsx`: escudo, DG, barra de puntos, fila propia y próximo rival resaltados, líder marcado; en móvil oculta G/E/P/GF/GC. La RFEF **no publica escudos** (la página solo trae su logo): se usan los que ya hay en Nexo (escudo del club y `shieldFileId` de cada rival, emparejados por nombre) y, si no hay, siglas con color estable (`siglasEquipo`, con test).
- Refresco: además de al abrir (si pasó más de 1 h), cada 30 min con la pantalla abierta y al volver a la pestaña.
- Validado en el navegador con el JSON real de hoy (NPA 5º, 23 pts, +13, próximo rival San Cristóbal marcado), con escudo subido para NPA y un rival, y en móvil. No validado: refresco programado a los 30 min (no se esperó), ni el flujo con un equipo que no sea el principal. Los escudos de los rivales hay que subirlos una vez en Rivales (hay botón por rival).

## Forma de los equipos del grupo (últimos 5 resultados)

- La RFEF ofusca los marcadores de la página de resultados, pero la clasificación acepta `codjornada=N` y es acumulada: restando la tabla de una jornada a la siguiente salen los goles a favor/en contra exactos de cada equipo en cada partido (los descansos no suman partido). `formaDeTablas` en `scripts/rfef-clasificacion.mjs` lo calcula y el JSON publicado gana el campo `forma` (`{ equipo: ['3-1', …] }`). Si falla, se publica solo la tabla como hasta ahora.
- La app guarda `forma` con la tabla y `TablaClasificacion` muestra G/E/P de los últimos 5 con el marcador al pasar el ratón.
- Validado: 3 tests de la lógica (restas, descansos, vacío) y la interfaz con una `forma` de PRUEBA inyectada a mano. NO validado con datos reales: la RFEF dejó de responder desde esta máquina tras las pruebas (respuestas vacías) y no se insistió para no bloquearla.
- PENDIENTE (requiere tu OK, es publicar): copiar el `scripts/rfef-clasificacion.mjs` actualizado al repositorio público `nexo-datos`; hasta entonces el JSON publicado no trae `forma` y la columna no aparece. El script hace ~12 peticiones por ejecución en vez de 3 (cada 3 h); si la RFEF limita, subir el intervalo en el workflow.
