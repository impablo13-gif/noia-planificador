# Nexo — auditoría, descubrimiento y plan de evolución

Fecha: 21/11/2026. Base auditada: rama `ecosistema-banquillo`, commit
`879be89` (23 commits sobre Segundo Cerebro), 52/52 pruebas, build correcto.
Herramientas hermanas revisadas en disco: `Documents/atalaya-v2`,
`Documents/quinteto`. Este documento separa siempre lo **existente**, lo
**incompleto**, lo **con errores**, lo **previsto**, lo **propuesto** y lo
**por comprobar**.

---

## 1. Auditoría

### 1.1 Arquitectura encontrada

| Capa | Estado real |
|---|---|
| Interfaz | React 18 + Vite 5, sin router (sección en `#/hash`), ~130 componentes, 22.700 líneas |
| Estilos | `index.css` (base) + `ecosystem.css` (Nexo); tokens CSS, acento por `--brand` con `color-mix`; **solo tema claro** |
| Datos | `localStorage` (~40 claves `noia-plan:*`) + IndexedDB para archivos; sin servidor |
| Lógica | Módulos puros con pruebas (`*.js` en `src/`), vistas en `components/` |
| Copias | JSON con datos y archivos en data-URI (`backup.js`) |
| IA | Capa `ia.js` con 4 motores opcionales y prompts copiables |
| Identidad | Una única persona por navegador; perfil = **un** rol; modo «solo» o «equipo» |
| Actividad | Registro automático de escrituras (`registrarActividad`) |

**Diagnóstico.** La base es sana para crecer: lógica separada y probada,
almacenes independientes, copia automática de cualquier clave nueva. Sus
límites estructurales son tres: (1) todo vive en un navegador, así que «cuerpo
técnico compartido» solo puede ser por copia de seguridad; (2) el perfil admite
un rol, no varios; (3) no hay capa de configuración de interfaz (tema,
densidad, menú, paneles), por lo que la personalización está repartida.

### 1.2 Inventario de funcionalidades

Leyenda: **OK** operativa y probada · **INC** existe pero incompleta · **ERR**
con errores conocidos · **NV** no verificada en esta auditoría.

| Área | Funcionalidad | Estado | Nota |
|---|---|---|---|
| Operaciones | Centro de operaciones (Hoy) por perfil | OK | Bloques fijos: no se pueden ocultar ni reordenar → **INC** respecto a «dashboard configurable» |
| | Jornada de partido (convocatoria, logística, hoja, marcas, post-partido, plan B) | OK | |
| | Modo pista (tablet) | OK | |
| | Cuerpo técnico virtual (6 asistentes por reglas) | OK | Personalizable por departamento |
| | Informes de periodo | OK | |
| | Calendario | OK | Heredado; sin vista semana/lista |
| Equipo | Plantilla + tablero de gestión + ficha integral | OK | Sin vista tabla configurable ni campos personalizados → **INC** |
| | Movimientos entre equipos | OK | |
| | Porteros | OK | |
| | Asistencia | OK | Heredado |
| | Mercado (scouting de externos) | OK | Heredado; no conectado con «profundidad por puestos» → **INC** |
| Salud | Bienestar y carga | OK | Heredado |
| | Evaluaciones físicas | OK | |
| | Lesiones | OK | Restringida por rol en modo equipo |
| Análisis | Estadísticas (NPA/Quinteto) | OK / **ERR** | xG tautológico (AUD-002) |
| | Vídeo (Análisis) | **NV** | Solo verificado el estado vacío en la auditoría original |
| | Rivales | OK | |
| Metodología | Modelo de juego | **INC** | 6 cajas de texto; sin principios estructurados ni relación con tareas |
| | Playbook | **NV** | |
| | Tareas (catálogo RFEF) | OK | Sin relación con objetivos/modelo |
| | Sesiones + plan semanal + control de contenidos | OK | Sin plantillas de sesión dedicadas |
| | Mesociclos (prompt) | OK | |
| Herramientas | Pizarra 2D/3D + vídeo | OK | No vinculada a bloques de sesión |
| | Generador de tareas (prompt + biblioteca E:) | OK | El resultado no se guarda como tarea → **INC** |
| | Cronómetro, Documentos | OK | |
| | Asistente general (prompt) | OK | Duplica parcialmente al cuerpo técnico virtual |
| Transversal | Búsqueda global Ctrl+K | OK | No busca sesiones, documentos ni observaciones → **INC** |
| | IA integrada | OK (motores API/local) · **NV** (navegador) | Sin asistente central ni acciones sobre datos |
| | Personalización | **INC** | Nombre, siglas, color, modo, asistentes; nada de tema, densidad, menú, paneles ni campos |
| | Tareas pendientes | **INC** | Agenda simple (texto + hecho), sin relaciones, fechas útiles ni prioridades |
| | Notas / conocimiento / decisiones | **No existe** | |
| | Proyectos | **No existe** | |
| | Automatizaciones | **No existe** (solo avisos por reglas) | |
| | Notificaciones | **No existe** | Los avisos se ven al entrar |
| Ecosistema | Atalaya V2 | Enlace + estado | Exporta su análisis como JSON `longonoia-proyecto` (jugadores con dorsal y jugadas con etiqueta y tiempo): **integración de datos viable, no hecha** |
| | Quinteto | Enlace + importación real de partidos | OK |

### 1.3 Duplicidades e inconsistencias detectadas

1. **Asistente general** y **cuerpo técnico virtual** preparan prompts con
   contextos parecidos → unificar en un asistente central con perspectivas.
2. **Agenda del club** (Centro de operaciones), **pendientes** y **tareas de
   los asistentes** son tres listas de «cosas por hacer» → un único centro de
   tareas.
3. **Generador de tareas** produce texto que no vuelve a la biblioteca.
4. **Mercado** no ve los huecos de la **profundidad por puestos**.
5. El **perfil** no puede tener varios roles, justo el caso del entrenador que
   lo hace todo cuando trabaja con otra persona.

---

## 2. Matriz de necesidades por perfil

Columnas abreviadas: **A** responsabilidades · **B** problemas · **C** qué le
pediría a Nexo · **D** información · **E** automatizar · **F** echa en falta ·
**G** conexiones · **H** cómo mide la ayuda.

| # | Perfil | A | B | C (ejemplo real) | D | E | F | G | H |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Entrenador principal | Plan, sesiones, convocatoria, partido, gestión de grupo | Información dispersa, falta de tiempo | «¿Qué me falta para el sábado?» | Disponibilidad, rival, carga, contenidos | Avisos pre-partido, borradores de semana | Asistente que lea todo el equipo | Jornada↔sesiones↔jugadores | Minutos para preparar la semana |
| 2 | Segundo entrenador | Preparar tareas, observar, apoyo | No sabe qué decidió el primero | «Enséñame lo decidido esta semana» | Decisiones, plan, tareas | Pendientes asignados | Registro de decisiones | Decisiones↔sesiones | Cero «¿qué hacemos hoy?» |
| 3 | Entrenador solo | Todo | Cambio de contexto continuo | «Organízame el día» | Todo, priorizado | Lo repetitivo | Una sola bandeja de trabajo | Todo con todo | Tareas cerradas sin salir de Nexo |
| 4 | Analista táctico | Patrones, informes | Datos sin relación con objetivos | «¿En qué fase encajamos más?» | Fases de gol, eventos | Informe post-partido | Conectar hallazgo→objetivo | Estadísticas↔sesiones | Tiempo de informe |
| 5 | Analista de vídeo | Etiquetar, cortar, clips | Vídeo aislado de la ficha | «Clips de X en balance» | Eventos por jugador | Importar análisis | Datos de Atalaya en la ficha | Atalaya↔ficha | Búsquedas que encuentran |
| 6 | Preparador físico | Carga, tests, prevención | Carga de otros equipos invisible | «¿Quién va sobrecargado?» | sRPE, bienestar, movimientos | Avisos de carga | Carga de ambos equipos | Movimientos↔bienestar | Lesiones por sobrecarga |
| 7 | Entrenador de porteros | Técnica, seguimiento | Datos de porteros mezclados | «Paradas del portero en 5 partidos» | Paradas, minutos | Resumen semanal | Evaluación específica | Porteros↔tareas | Objetivos cumplidos |
| 8 | Director deportivo | Plantilla, mercado, decisiones | Visión parcial | «¿Qué puestos necesito reforzar?» | Profundidad, mercado | Informe mensual | Mercado vinculado a huecos | Plantilla↔mercado | Decisiones con datos |
| 9 | Coordinador de cantera | Varios equipos, coherencia | Cada entrenador con su sistema | «Contenidos de cada equipo» | Sesiones por equipo | Informe por equipo | Vista multi-equipo | Equipos↔metodología | Coherencia por etapas |
| 10 | Metodólogo | Modelo, progresiones | Modelo en texto libre | «¿Qué principios no trabajamos?» | Principios↔tareas | Detectar huecos | Modelo estructurado | Modelo↔tareas↔sesiones | Cobertura del modelo |
| 11 | Scouting | Observar, informes | Notas sueltas | «Compara a estos dos alas» | Fichas, cualidades | Recordatorio de seguimiento | Comparador | Mercado↔puestos | Informes completos |
| 12 | Seguimiento individual | Objetivos, entrevistas | Nadie lleva el hilo | «¿Con quién no he hablado?» | Observaciones | Aviso de entrevistas | Historial unificado | Ficha↔tareas | % de plantilla con objetivos |
| 13 | Desarrollo de jugadores | Planes individuales | Objetivos sin revisar | «Objetivos que vencen» | Objetivos con fecha | Revisión periódica | Fecha de revisión con aviso | Objetivos↔tareas | Objetivos revisados a tiempo |
| 14 | Planificación | Macro/meso/micro | Plan desconectado de lo hecho | «Plan vs. realizado» | Sesiones, fases | Borradores | Comparar plan/real | Plan↔sesiones | Desviación |
| 15 | Datos y estadísticas | Calidad de datos | Datos incompletos | «¿Qué partidos no tienen datos?» | Partidos | Detección de huecos | Panel de calidad | Todo | % de datos completos |
| 16 | Comunicación | Avisos a grupo y familias | Mensajes repetidos | «Mensaje de cambio de hora» | Calendario | Plantillas | — (cubierto) | Logística↔calendario | Mensajes en segundos |
| 17 | Documentación | Archivo | No se encuentra nada | «Acta del partido 10» | Documentos | Clasificar | Relacionar con partidos | Docs↔partidos | Tiempo de búsqueda |
| 18 | Material y logística | Material, viajes | Olvidos | «¿Qué falta para el partido?» | Lista | Lista por defecto | — (cubierto) | Jornada | Olvidos |
| 19 | Formación de entrenadores | Enseñar metodología | Conocimiento en cabezas | «Notas de un curso ligadas a tareas» | Notas, tareas | — | Centro de conocimiento | Notas↔tareas | Reutilización |
| 20 | Academia | Varios equipos y staffs | Escala | «Estado de todos los equipos» | Agregados | Informes | Multi-equipo + servidor | — | — |
| 21 | Jugador | Su progreso | No recibe feedback | «Mis objetivos» | Objetivos | — | Ficha exportable | Ficha | Feedback recibido |
| 22 | Multi-equipo | Varias plantillas | Mezclar datos | «Cambia al cadete» | Por equipo | — | Espacios por equipo | Todo | Sin mezclas |

**Necesidades compartidas** (justifican piezas transversales, no módulos por
perfil): bandeja única de trabajo (1-3, 12, 13), conocimiento y decisiones
recuperables (2, 10, 19), asistente con contexto real (todos), conexiones
hallazgo→objetivo→sesión (4, 10, 14), personalización por rol (todos),
automatización de recordatorios (6, 12, 13, 15).

**Necesidades específicas** con herramienta propia ya justificada: porteros,
físico (evaluaciones), scouting (mercado), jornada de partido. **No
justificadas aún** (requieren servidor o varias plantillas reales): academia y
multi-equipo completos.

---

## 3. El entrenador que lo hace todo

### 3.1 Su jornada con Nexo (objetivo)

1. **Mañana, 5 minutos — Mi Nexo.** Un solo sitio con: lo que toca hoy (entreno,
   partido, pendientes con fecha), avisos de los asistentes convertibles en
   tareas con un clic, notas rápidas y el estado del equipo.
2. **Preparar la sesión — Tareas → Sesiones.** Abre el borrador planificado
   (fase de carga ya sugerida), elige tareas de la biblioteca o del generador,
   enlaza una jugada de la pizarra a un bloque.
3. **En pista — Modo pista.** Lista, RPE, cronómetro, sesión del día.
4. **Después — 2 minutos.** Valoración de la sesión, observaciones por voz,
   una decisión si la hubo («a partir de ahora, salida en 4-0 ante presión
   alta») → queda en la **memoria de decisiones**.
5. **Semana de partido — Jornada.** Convocatoria, mensaje, lista, hoja.
6. **Partido — Marcas** en la tablet. **Post-partido**: foco de la semana.
7. **Automatizaciones** hacen solas: crear la tarea «post-partido» si falta,
   recordar entrevistas, recordar test físico, crear «preparar scouting» 6 días
   antes de cada partido.

### 3.2 Respuestas a las preguntas del prompt

| Pregunta | Respuesta en Nexo |
|---|---|
| Organizar la jornada | Mi Nexo (bandeja única) |
| Semana de competición | Plan semanal en un clic + Jornada |
| Centralizar pendientes | Centro de tareas único, con relaciones |
| Sesiones ↔ objetivos de temporada | Objetivo de sesión + foco del post-partido; **pendiente**: objetivos de temporada estructurados |
| Registrar lo que pasó | Sesión hecha + valoración + dictado |
| Seguir a los jugadores | Ficha integral + avisos de desconexión/entrevistas |
| Observaciones sin perder tiempo | Nota rápida global (Ctrl+.) y dictado |
| Analizar un partido | Marcas + Atalaya + importación de su análisis |
| Informe del rival | Rivales + asistente de análisis |
| Recuperar una decisión de hace semanas | Memoria de decisiones con búsqueda |
| Incorporar un segundo entrenador | Modo híbrido: activar «varias personas» sin migrar datos; compartir por copia (sin servidor) |
| Que la IA ahorre trabajo real | Asistente central con contexto real y **acciones confirmables** (crear tarea, nota, observación) |

### 3.3 Qué se centraliza, simplifica o automatiza

- **Centraliza**: pendientes (agenda + avisos + automatizaciones), notas y
  decisiones, consultas a la IA.
- **Simplifica**: un clic de aviso → tarea; plantillas de sesión; cambiar de
  perspectiva sin cambiar de perfil.
- **Automatiza** (con confirmación o reversibles): tareas de rutina ligadas a
  partidos, recordatorios periódicos, resumen semanal.
- **Sigue siendo humano**: convocatoria, alineación, diagnóstico médico,
  decisiones de grupo.

---

## 4. Catálogo de funcionalidades nuevas

Prioridad: **I** imprescindible · **A** alta · **M** importante · **C**
conveniente · **E** experimental · **F** futuro. Coste 0 € salvo indicación.

| Funcionalidad | Necesidad | Usuario | Funcionamiento | Módulos | Dificultad | Prio | Validación |
|---|---|---|---|---|---|---|---|
| Mi Nexo | Punto de entrada diario | Todos, sobre todo solo | Hoy + tareas + notas + avisos + accesos | Todos | Media | I | Abrir y saber qué hacer sin navegar |
| Centro de tareas con relaciones | Pendientes dispersos | 1-3, 12 | Tarea con prioridad, fecha, estado, relación (jugador, partido, sesión, documento) | Todos | Media | I | Crear desde aviso, jugador o partido |
| Roles múltiples y perspectivas | Una persona, varios roles | 3, 2 | Roles activos + perspectiva actual que reordena accesos, panel y asistente | Ajustes, Hoy | Baja | I | Cambiar de perspectiva en 1 clic |
| Notas y decisiones (conocimiento) | Recuperar lo decidido | 2, 3, 10 | Notas con etiquetas, tipo «decisión», vínculos y búsqueda global | Búsqueda, IA | Media | I | Encontrar una decisión antigua en <10 s |
| Memoria de trabajo para la IA | IA sin contexto propio | Todos | Preferencias y criterios editables que se añaden a cada consulta | IA | Baja | A | La respuesta respeta los criterios |
| Asistente central con acciones | IA aislada | Todos | Panel global: contexto real + perspectiva; la IA propone acciones; el usuario confirma | IA, tareas, notas | Media | A | Una acción creada desde lenguaje natural |
| Personalización visual (tema oscuro, densidad, texto, radios) | Comodidad | Todos | Tokens CSS por preferencia | Global | Media | A | Cambios persistentes y legibles |
| Menú personalizable (ocultar, reordenar, favoritos) | Exceso de secciones | Todos | Preferencias de navegación | Menú | Baja | A | Ocultar y recuperar |
| Panel Hoy configurable por perspectiva | Ruido | Todos | Bloques activables y ordenables | Hoy | Media | A | Configuración guardada por perspectiva |
| Campos personalizados | Datos propios del club | 1, 12, 13 | Definición por entidad y tipo; edición en ficha | Jugador, sesión, partido | Media | A | Crear, rellenar y ver un campo |
| Automatizaciones | Rutina repetitiva | 3 | Disparador + condición + acción, historial, activar/desactivar | Tareas, partidos | Media | A | Una regla crea la tarea correcta una sola vez |
| Notificaciones | Avisos solo al entrar | 3 | Centro de avisos + aviso del navegador opcional por módulo y horario | Asistentes, tareas | Media | M | Aviso de tarea vencida |
| Importar análisis de Atalaya | Vídeo aislado | 5, 4 | Leer `longonoia-proyecto` y sumar jugadas por jugador | Ficha, análisis | Media | M | Conteos correctos en la ficha |
| Generador → biblioteca | Resultado perdido | 1, 10 | Pegar respuesta de la IA y guardar como tarea | Tareas | Baja | M | Tarea creada con origen |
| Pizarra ↔ bloque de sesión | Jugadas sueltas | 1, 7 | Vincular acción de pizarra a bloque y verla en modo pista | Sesiones, pizarra | Baja | M | Abrir la jugada desde la sesión |
| Mercado ↔ profundidad | Fichajes sin criterio | 8, 11 | Huecos por puesto visibles en Mercado | Mercado, plantilla | Baja | M | Hueco visible |
| Proyectos | Trabajos de varias semanas | 1, 10 | Objetivo, tareas vinculadas, plazo, resultado | Tareas | Media | M | Proyecto con progreso real |
| Búsqueda ampliada | No se encuentra | Todos | Incluir sesiones, documentos, notas, observaciones | Búsqueda | Baja | M | Encontrar una observación |
| Modelo de juego estructurado | Modelo en texto | 10 | Principios/subprincipios con relación a tareas y sesiones | Modelo, tareas | Alta | C | Cobertura por principio |
| Plantillas de sesión | Repetir estructura | 1 | Guardar sesión como plantilla | Sesiones | Baja | C | Crear desde plantilla |
| Comparador de jugadores | Decidir | 8, 11 | Dos fichas lado a lado | Plantilla, mercado | Media | C | — |
| Plan vs. realizado | Desviación | 14 | Comparar plan semanal con sesiones hechas | Sesiones | Media | C | — |
| Espacios por equipo (multi-equipo) | Varias plantillas | 9, 22 | Prefijo de almacén por equipo | Todo | Alta | F | Sin mezclas |
| Servidor y cuentas | Compartir de verdad | 2, 20 | Backend gratuito con límites | Todo | Alta | F (decisión RGPD) | — |
| IA multimodal (PDF, OCR, audio, vídeo) | Extraer de archivos | 5, 17 | Requiere modelos pesados; PDF de texto viable en navegador | Documentos | Alta | E | Documentado como límite |

---

## 5. Banco de peticiones reales

Se usa para los accesos rápidos del asistente central.

| Tipo | Ejemplos |
|---|---|
| Consultar | «¿Quién no está disponible el sábado?» · «¿Cuántos minutos lleva Iker?» · «¿Qué decidimos sobre la salida de presión?» · «¿Qué partidos no tienen datos?» |
| Crear | «Crea una tarea para revisar el vídeo del Coruxo el lunes» · «Apunta: Hugo tiene molestias en el tobillo» · «Guarda esta tarea en la biblioteca» |
| Analizar | «Analiza los últimos cinco partidos» · «¿En qué fase encajamos más goles?» · «¿Cómo va la carga de la semana?» |
| Comparar | «Compara a estos dos alas» · «Esta semana frente a la anterior» |
| Planificar | «Prepara la semana con partido el sábado» · «Propón la sesión del jueves» |
| Organizar | «Ordena mis pendientes por urgencia» · «¿Qué hago hoy?» |
| Automatizar | «Cada partido, recuérdame el post-partido al día siguiente» |
| Evaluar | «¿Qué jugadores necesitan seguimiento?» · «¿Cumplimos los objetivos del mes?» |
| Relacionar | «Relaciona estas observaciones con la planificación» · «¿Qué tareas trabajan el balance defensivo?» |
| Documentar | «Convierte estas notas en un informe para la directiva» |
| Aprender | «Explícame el 4-0 con pívot de espaldas» (conocimiento general, marcado como tal) |
| Decidir con apoyo | «¿Convoco a Hugo con su carga de esta semana?» (datos + recomendación, decisión humana) |

Por perfil: entrenador (planificar, consultar disponibilidad), analista
(analizar, comparar), físico (carga, tests), metodólogo (relacionar, evaluar
cobertura), porteros (consultar, evaluar), coordinador (informes),
scouting (comparar, documentar), individual (organizar el día).

---

## 6. Diseño y prioridades de esta iteración

**Se implementa ahora** (imprescindible + alta, en orden de dependencias):

1. **Preferencias de interfaz** (tema claro/oscuro/automático, densidad,
   tamaño de texto, radios) → base para todo lo visual.
2. **Roles múltiples y perspectivas** → condiciona panel, accesos y asistente.
3. **Mi Nexo**: tareas con relaciones (sustituye y migra la agenda del club),
   notas y decisiones, avisos convertibles en tareas.
4. **Menú personalizable** y **panel Hoy configurable por perspectiva**.
5. **Campos personalizados** (jugador, sesión, partido).
6. **Memoria de trabajo** y **asistente central** con contexto real y acciones
   confirmables.
7. **Automatizaciones** con historial.
8. **Notificaciones** (centro + navegador opcional).
9. **Integraciones**: Atalaya (importar análisis), generador → biblioteca,
   pizarra ↔ sesión, mercado ↔ profundidad, búsqueda ampliada.

**Queda propuesto**: proyectos, modelo de juego estructurado, plantillas de
sesión, comparador, plan vs. realizado, multi-equipo, servidor, multimodal.

Cada punto se valida con pruebas de lógica, build y recorrido real en el
navegador con datos sintéticos, y se documenta en `docs/NEXO.md`.

---

## 7. Estado al cerrar la iteración (21/11/2026)

**Implementado y verificado** (pruebas de lógica, build, recorrido en el
navegador con datos sintéticos y revisión de las 33 pantallas sin errores de
consola, en claro y en oscuro):

| # | Pieza | Dónde | Verificación |
|---|---|---|---|
| 1 | Preferencias de interfaz: tema claro/oscuro/automático, densidad, tamaño, esquinas | Ajustes → Apariencia y menú | Capturas en ambos temas; corrige además una regresión del calendario a 1024 px |
| 2 | Menú personalizable: ocultar, reordenar, favoritos | Ajustes → Apariencia y menú | Favoritos arriba, sección oculta recuperable |
| 3 | Roles múltiples y perspectivas | Barra lateral («Trabajo como»), Ajustes | Cambio de accesos por perspectiva; permiso sanitario por cualquier función |
| 4 | Mi Nexo: tareas con relaciones, subtareas, captura rápida (Ctrl + .), notas y decisiones, sugerencias convertibles | Mi Nexo | Migración de la agenda antigua; fecha «el lunes !alta» |
| 5 | Panel «Estado del equipo» configurable por perspectiva | Mi Nexo → Estado del equipo | Orden por perspectiva guardado y restablecible |
| 6 | Campos personalizados (jugador, sesión, partido) | Ajustes; ficha, sesión, post-partido | Obligatorios y resumen |
| 7 | Asistente central con perspectivas, memoria de trabajo, respuestas directas y acciones confirmables | Botón flotante / Ctrl+J | Tubería completa con IA local simulada en streaming |
| 8 | Automatizaciones con plantillas, prueba, historial y sin duplicados | Mi Nexo → Automatizaciones | Calendario real; segunda ejecución sin duplicar |
| 9 | Notificaciones con preferencias, silencio y avisos del sistema | Campana; Ajustes | Sin duplicados con avisos ya gestionados |
| 10 | Proyectos con progreso real desde las tareas | Mi Nexo → Proyectos | Plantilla «Mejora defensiva» |
| 11 | Atalaya → Nexo: importar análisis y ver jugadas en la ficha | Herramientas → Atalaya | Formato real `longonoia-proyecto`; emparejado por dorsal y nombre |
| 12 | Generador → biblioteca; pizarra ↔ sesión; mercado ↔ plantilla | Generador, Sesiones, Mercado | Recorridos completos |
| 13 | Búsqueda global ampliada (tareas, notas, sesiones, documentos, observaciones) | Ctrl+K | — |

Pruebas automáticas: **79/79** (`npm test`).

**Propuesto, no implementado** (por prioridad): modelo de juego
estructurado (principios ↔ tareas ↔ sesiones), plantillas de sesión dedicadas,
comparador de jugadores, plan frente a realizado, vista tabla con columnas
configurables en Plantilla, construcción de automatizaciones en lenguaje
natural con la IA, espacios por equipo (multi-equipo) y servidor con cuentas.

**Viabilidad investigada, no implementada**:
- IA multimodal: PDF de texto viable en navegador (pdf.js); OCR (Tesseract.js,
  ~10 MB) viable pero lento; transcripción local (Whisper en navegador) pesada
  en el equipo actual; análisis automático de vídeo fuera de alcance aquí
  (Atalaya V2 tiene su propio motor de tracking local).
- Quinteto: ya integrado por importación de partidos. Propuesta: exportar
  desde Nexo la convocatoria a Quinteto para no reescribirla el día del
  partido (requiere tocar Quinteto).
- Modo cuerpo técnico real (varias personas a la vez): exige servidor; hoy se
  comparte por copia de seguridad.

**Limitaciones**: todo vive en un navegador (los perfiles filtran la
pantalla, no protegen datos); la IA del navegador está sin verificar en un
Chrome visible; las automatizaciones solo corren con la app abierta; los
avisos del sistema dependen del permiso del navegador.

## 8. Informes, Plantilla e importación de documentación (21/11/2026)

**Informes (Análisis → Informes)**
- *Constructor*: mezcla partidos de Quinteto, análisis de vídeo de Atalaya,
  asistencia y bienestar. Se eligen partidos (fechas, rival, competición o
  uno a uno), partes (1ª, 2ª, prórroga), jugadores (por puesto o uno a uno,
  mínimo de minutos), métricas (26 de Quinteto, cada etiqueta de Atalaya
  como métrica, asistencia, RPE, bienestar) y la vista: por jugador, por
  partido, por parte o matriz jugador × partido. Normalización por 40'.
- 12 plantillas de partida, «Mis informes» guardados, gráfico de barras,
  conclusiones (con borrador de la IA si está activa), CSV, Excel y PDF.
- Cada análisis de Atalaya se puede vincular a su partido (para filtrarlo y
  verlo en las vistas por partido).
- *Resumen de periodo*: el informe anterior, como segunda pestaña.
- **Importante**: el desglose por partes solo existe en partidos importados
  desde esta versión. Hay que volver a importar los partidos desde Quinteto
  una vez. Los análisis de Atalaya marcan la parte de cada jugada si en
  Atalaya están sincronizados los inicios de las dos partes.

**Plantilla**
- Nueva pantalla principal: KPIs (disponibles, bajas, con otro equipo en los
  últimos 7 días, edad media), barra de reparto de minutos y tres vistas:
  *Pizarra* por puestos (marca en rojo el puesto por debajo del mínimo),
  *Tarjetas* y *Tabla* con columnas configurables (incluidos campos
  personalizados). Clic → ficha rápida lateral (estado, PJ/min/goles/asist/
  +/−, minutos de los últimos 8 partidos, asistencia, movimientos con otros
  equipos); doble clic → ficha completa.
- La pantalla anterior (importar, pegar bienestar, profundidad, documentos,
  próxima temporada) sigue entera en la pestaña *Gestión y datos*.

**Importar documentación (Herramientas → Importar documentación, y botones
en Playbook y Modelo de juego)**
- Acepta archivos sueltos, una carpeta completa o el .zip que da Drive al
  descargar una carpeta (se lee sin dependencias).
- Propone destino por tipo y ruta: vídeo → jugada del Playbook (nombre de la
  acción sacado del nombre del archivo, carpeta de la ruta, sin duplicar
  jugadas ya existentes); .pptx/.docx → Modelo de juego (apartado sugerido
  por palabras clave y su texto añadido al apartado); PDF con nombre de un
  rival → scouting de ese rival; resto → Documentos con carpeta sugerida.
- Todo se revisa en una tabla editable antes de importar. Muestra el espacio
  que ocupará en el navegador: los vídeos se guardan localmente, no se suben.
- Limitaciones: .ppt/.doc antiguos se guardan como documento pero sin
  extraer texto; los vídeos grandes pueden llenar el almacenamiento del
  navegador (el aviso lo indica antes de importar).

**Tramos de partido (ampliación de Informes)**
- Nueva sección «Tramos de partido» (tramos de 2', 4', 5' o 10' por parte,
  más prórroga; atajos «Arranques de parte» y «Finales de parte») y vista
  «Por tramo» (una fila por tramo). Los tramos también filtran las vistas
  por jugador, por partido y la matriz.
- Datos por tramo: minutos (rotaciones de Quinteto), goles, asistencias,
  goles a favor/en contra en pista y +/− (minuto de cada gol), y jugadas de
  Atalaya (minuto dentro de la parte). Tiros, recuperaciones, faltas, etc.
  no tienen minuto en Quinteto: salen vacías y el informe lo avisa.
- Corregido: en las filas de equipo (por partido/parte/tramo) cada gol en
  pista cuenta una vez, no una por cada jugador en pista.
- Necesita partidos reimportados (rotaciones) y análisis de Atalaya
  reimportados con los inicios de parte marcados.

## 9. Sugerencias, no obligaciones (21/11/2026)

Principio de producto fijado por Pablo: todo lo que Nexo propone es una
sugerencia opcional. Nada pide datos nuevos; todo sale de lo que ya se
registra. Cada sugerencia se puede descartar y cada bloque de sugerencias se
puede apagar («Apagar» en su cabecera; «Encender» lo recupera).

Nuevo, siempre como pestaña secundaria o bloque plegable:
1. **Plan vs hecho** (Tareas): sesiones previstas/hechas/sin confirmar (se
   deduce de la asistencia), minutos por contenido previstos frente a
   hechos, RPE real frente al esperado por fase de carga, entrenos con lista
   pero sin sesión. «Marcar hecha» con un clic.
2. **Trabajo y resultados** (Informes): minutos de cada contenido en los 7
   días previos frente a goles de la fase relacionada (fases de gol de
   Quinteto). Mínimo 6 partidos; se presenta como indicio, no como prueba.
3. **Avisos de convocatoria** (Jornada): partidos/entrenos con otro equipo
   en los últimos 3 días, minutos recientes, restricciones, porteros y
   puestos sin cubrir, mejores +/− en los últimos 5' de cada parte.
4. **Comparar** (Plantilla): hasta 3 jugadores lado a lado, por 40' y solo
   finales de parte; el mejor de cada fila, resaltado.
5. **Plan individual**: ideas de objetivo según sus datos frente al equipo
   (se añaden con un clic) y hoja imprimible para la reunión (sin
   observaciones privadas ni sanitarias).
6. **Hoja de partido**: precedentes contra el rival (automático) y plan de
   partido opcional (claves y ABP elegidas del Playbook).
7. **Memoria de temporada** (Informes): balance, goles por tramo y por fase,
   destacados, contenidos, asistencia, lesiones y movimientos; texto,
   PDF y redacción con IA.
8. **Principios del modelo** (Modelo de juego): nombre y palabras clave;
   Nexo encuentra sesiones, tareas, jugadas y etiquetas de vídeo donde
   aparece y cuándo se trabajó por última vez.
9. **Banquillo** (Modo pista en día de partido): faltas acumuladas con aviso
   de doble penalti, tiempo muerto y notas rápidas (con dictado), que luego
   se pasan al post-partido con un clic.
10. **Copia diaria en carpeta** (opcional, Chrome/Edge): una copia al día en
    la carpeta elegida (p. ej. Google Drive para escritorio), guarda las 7
    últimas; recordatorio descartable en Mi Nexo si no hay copia en 7 días.

## 10. Cuerpo técnico virtual, biblioteca propia y hojas en Word (21/11/2026)

**Biblioteca propia de Pablo** (datos personales, fuera de git en `datos-pablo/`):
- `biblioteca-juvenil-metodologia.nexo.json`: 200 tareas de E:\METODOLOGÍA\TAREAS
  (194 con campograma; título, estrategia, objetivo, espacio, tiempo, situación,
  intención táctica y pautas) + 33 sesiones tipo con 249 bloques.
- `sesiones-primer-equipo-dropbox.nexo.json`: 81 sesiones del primer equipo
  (Dropbox NOIA 26-27), 318 bloques; formato variable, revisar.
- Conversor reutilizable: `datos-pablo/parse_biblioteca.py` (poppler + Pillow).
- Se importa en Herramientas → Importar documentación → «Biblioteca propia».
  No duplica (nombre de tarea / origen de sesión).
- Pendiente: campogramas del USB (Pablo avisará).

**Hojas en Word editable** (generador .docx propio, sin dependencias):
- Hoja de sesión (Sesiones → «Hoja (Word)»): cabecera con equipo, nº de
  sesión, fecha, hora, lugar, duración, fase de carga, entrenador, objetivos,
  contenidos, disponibles, ausencias, gestión de cargas y material; bloques
  Calentamiento / Parte principal / Vuelta a la calma; cada tarea con
  campograma, tiempo, espacio, equipos, objetivo, pautas y observaciones.
- Plan de partido (Jornada → «Plan de partido»): nosotros (sistemas, claves,
  ABP), rival (scouting), momentos (inicio, finales, 5x4/4x5), convocatoria,
  precedentes y descanso. Prellenado; todo opcional.
- Editor de sesión: ficha por bloque (parte, espacio, equipos, objetivo,
  pautas con dictado, observaciones); al elegir una tarea se copia su ficha.
  Plantillas sin fecha. Ficha de tarea ampliada (opcional).

**Los 13 del cuerpo técnico virtual** (todo opcional y descartable):
1. «Hoy» en Mi Nexo. 2. Sesión en un minuto (Sesiones). 3. Ajustes con los
presentes (Modo pista y propuestas). 4. Semáforo de carga con otros equipos
(Bienestar → Semáforo de carga). 5. Vuelta progresiva tras el alta y
6. patrones de salud (Lesiones). 7. Clips para la charla (Vídeo). 8. Ficha
automática del rival (Rivales). 9. Radar del grupo (Plantilla). 10. Mensajes
al grupo (Herramientas). 11. ¿Ceder o subir? (Plantilla). 12. Informe mensual
(Informes → Memoria → Este mes / Mes anterior). 13. Diario del entrenador
(Mi Nexo → Diario): dictado por voz, la IA lo desarrolla en una página; sin IA,
texto preparado para copiar; vista por temas y resumen de temporada.

## 11. Utilidades del entrenador único, campogramas del USB, Ollama y extras profesionales (21/11/2026)

Todo como utilidad opcional, nunca como obligación.

**Utilidades**: Semana en un clic (Sesiones) · Captura rápida con voz y foto
que se coloca sola (Mi Nexo y Modo pista) · Revisión semanal en 5 minutos
(Mi Nexo; su foco alimenta la semana siguiente) · Reparto de minutos con mínimo
opcional (Plantilla) · Preparar conversación individual con guion y resumen
dictado (ficha del jugador) · Mensajes para familias y calendario .ics para
compartir (Herramientas → Mensajes) · Plan de minutos previsto frente a real
(Jornada) · Marcador e ideas para el descanso en el banquillo · Material y
gastos (Herramientas) · Recursos de formación del disco E: enlazados a los
principios del modelo · Autoevaluación trimestral (Diario).

**Campogramas del USB** (`datos-pablo/campogramas_usb.py`): 239 presentaciones
convertidas con LibreOffice; se recorta solo la pista dibujada.
`campogramas-usb.nexo.json` = 211 tareas del primer equipo con campograma;
`sesiones-primer-equipo-dropbox.nexo.json` ahora con 150 bloques con su dibujo.
`recursos-formacion.nexo.json` = índice de 1.204 recursos de E: (solo rutas).

**Ollama**: Ajustes detecta Ollama, lista los modelos instalados, «Usar
Ollama» en un clic y «Probar» (probado: qwen2.5:3b responde en ~4 s).

**Extras profesionales**: plan por zonas contra el rival (salida de presión,
B.L., B.M., B.C., esquina, 5x4) en el Plan de partido y su Word · informe de
scouting estructurado en Word (Rivales → Ficha automática) · informe del
partido redactado por la IA con las estadísticas de Quinteto (post-partido) ·
uso del Playbook: ABP llevadas a partidos que no se entrenan.

## 12. Fútbol sala profesional: entrenador, segundo, preparador físico y analista (22/11/2026)

Todo como utilidad opcional. Nexo ahora conserva de Quinteto las acciones con
zona y minuto y las faltas/tarjetas con minuto (hay que reimportar los
partidos antiguos para tenerlas).

- **Análisis de juego** (Análisis → Análisis de juego): patrones de gol a
  favor/en contra (fase, tramo de 5', marcador, quién estaba en pista) y de
  **ocasiones** (por zona con % de conversión, por tramo, por jugador, en
  contra); mapa de zonas por acción y jugador; quintetos (minutos juntos, +/−
  por 40'); turnos en pista (duración y goles encajados según duración);
  superioridades 5x4/4x5/4x3/3x4 según marcador y finales; faltas (por
  jugador y minuto de la 5ª).
- **Segundo entrenador**: control de pista en directo en el banquillo (reloj,
  turno y total de cada jugador, aviso suave según su duración habitual,
  cambios con dos toques), claves del plan con ✓/✗, quintetos por situación
  (con sugerencia por datos) en el plan de partido y su Word, pase de ABP a
  pantalla completa para el vestuario.
- **Preparador físico**: microciclo tipo editable (MD+1…MD-1 con RPE y
  minutos objetivo; Semana en un clic lo usa), monotonía y strain + calendario
  de carga de 4 semanas con días de otro equipo, percentil y objetivo en los
  test físicos, prevención individual según historial con «hecha hoy»,
  readaptación por 4 fases con criterios de paso.
- **Analista**: minuto de cada gol/ocasión/pérdida en el vídeo de Atalaya
  (análisis vinculado con inicios de parte), informe de partido en Word de una
  página (KPIs, goles, mapa de ocasiones, jugadores, valoración), tendencias
  de la liga (Rivales → Tendencias).
- **Entrenador**: eficacia por jugada de ABP (contadores en el post-partido,
  resumen en el Playbook), liga y objetivos (proyección, puntos que faltan,
  rivales directos con la clasificación pegada), competencias del puesto
  (rúbrica 1-5, radar, perfil ideal, evolución) y «cerca de dar el salto»,
  clips de Atalaya por principio del modelo.
- Reparto de tareas del staff: lo cubre «Cuerpo técnico virtual» (cada
  departamento persona real / asistente virtual / apagado).

## 13. Menú esencial, asistente que conoce todo Nexo y ediciones (22/11/2026)

- **Menú esencial** (por defecto, cambiable en Ajustes o con «Ver todo el
  menú» en la barra lateral): muestra lo básico, las favoritas y lo usado en
  los últimos 30 días; el resto queda en «Más secciones» y, en cada sección,
  en «Más (N)». El uso se registra solo en este dispositivo. Nada se borra.
- **Asistente con todo Nexo** (Ctrl+J): la consulta lleva el contexto
  relevante según la pregunta (goles, ocasiones, quintetos, carga,
  disponibilidad, rival, sesiones, superioridades, faltas, minutos, diario,
  jugador nombrado), compacto para modelos pequeños de Ollama. Respuestas al
  momento sin IA para «¿cómo nos han marcado…?», «¿cómo marcamos?», «¿qué
  quintetos funcionan?», «¿quién va más cargado?». «Prepárame la semana (con
  menos carga para X / los más cargados)» propone las sesiones y las crea al
  confirmar. Nuevas acciones confirmables: crear_sesiones, crear_sesion,
  abrir pantalla.
- **Ediciones comerciales** (src/ediciones.js; vista previa en Ajustes →
  Edición; por defecto Pack completo): Esencial (núcleo), Completo (núcleo +
  análisis + Quinteto + Atalaya), Completo sin Atalaya, Completo sin Quinteto,
  Pack completo (+ cuerpo técnico virtual y utilidades). Cada pantalla tiene
  su grupo; lo no incluido se oculta del menú y muestra «Disponible en…». Sin
  cuentas ni pagos: lo fijará la licencia cuando se comercialice.

## 14. App instalable, dos versiones, perfiles, cuenta y configuración rápida (22/11/2026)

- **App instalable (PWA)**: manifest, iconos y service worker (navegación
  red-primero, recursos caché-primero). Tu versión vive en
  Documents/Nexo-app (servidor local 127.0.0.1:5196 + acceso directo del
  escritorio que abre Chrome en modo app; «Actualizar-Nexo.cmd» la reconstruye).
- **Dos versiones**: la tuya (local, con tus datos, prompts y biblioteca) y la
  comercial (`NEXO_PUBLICO=1`: el plugin de vite cambia seedData,
  bibliotecaLocal, prompts y nubeConfig por los de src/publico). El catálogo
  de tareas RFEF sí va en la comercial. En la comercial no queda ningún
  texto visible del Noia (NPA Stats → Quinteto; filtros por «juvenil» →
  equipo configurable, src/marca.js).
- **Mismos datos en móvil/tablet**: fusión de copias (sincronizar.js) y
  **cuenta opcional** (Firebase del proyecto de Aurel): sesión que se queda
  iniciada en cada dispositivo, primera sincronización por fusión, subida de
  cambios cada 4 s y aviso en tiempo real cuando otro dispositivo cambia algo.
  Archivos de más de 1,5 MB (vídeos) no se suben.
- **Vídeo dentro de Nexo** (pestaña Vídeo del partido) sincronizado con los
  eventos de Quinteto.
- **Avisos a hora fija con la app cerrada**: .ics con alarmas para el
  calendario del móvil/ordenador (+ periodicSync donde exista).
- **Perfiles por equipo** (espacios.js): cada equipo con sus datos aparte;
  selector en la barra lateral.
- **Configuración rápida de un equipo nuevo** (configRapida.js +
  ConfiguracionRapida.jsx), en 4 pasos, todo saltable: club/equipo/categoría/
  temporada/pabellón/modo de trabajo → federación (RFEF y las 19 territoriales
  con su web, botón para abrirla y búsqueda del calendario de la competición)
  → calendario pegado tal cual de la web o del PDF de la federación (o .ics):
  detecta jornadas, fechas, horas, casa/fuera y rival, con revisión editable
  → días/hora de entreno, convocados, ciclo de amarillas y plantilla pegada
  (dorsal, nombre y puesto). Crea rivales, partidos, jugadores y la regla de
  entrenos. Nexo no lee la web de la federación por sí mismo (el navegador
  no lo permite sin servidor): el entrenador abre, copia y pega.
- **Selecciones** (26/11/2026): el equipo nuevo puede ser de club o una
  selección provincial/territorial, autonómica o nacional. Para selecciones:
  categorías Sub-15…Absoluta, la nacional apunta a la RFEF (+ UEFA/FIFA), el
  calendario se busca también por el territorio («Galicia», «España»), los
  partidos se guardan como «Campeonato» (sin vueltas; nueva opción en el
  partido y en Estadísticas), concentraciones por rangos de fechas → un
  entreno por día, entrenos semanales opcionales y convocatoria con el club
  de origen entre paréntesis. En la versión personal los filtros «solo
  Juvenil» se aplican únicamente al perfil principal de club.
- **Escudos y fotos** en el cuestionario: escudo propio, escudo de cada rival
  (uno a uno o varios a la vez, asignados por el nombre del archivo) y fotos
  de la plantilla (por dorsal «7.jpg» o nombre «nombre-apellido.jpg»). Se
  reducen antes de guardarlas (escudos PNG 256 px, fotos JPEG 400 px) para
  que se sincronicen con la cuenta. Fuera del cuestionario siguen las fichas
  de rival y jugador y el escudo de la cabecera.

## 15. Rediseño visual: barra lateral, pizarra en parquet y vídeo MP4 (27/11/2026)

- **Barra lateral v2**: fondo grafito con halo del color del club, activo
  como pastilla tintada con barra de acento, iconos atenuados, pie compacto
  (pizarra rápida, avisos y ajustes en una fila; entrar con cuenta como
  botón) y la copia de seguridad plegada en una línea con punto de estado
  (verde < 7 días, ámbar si no).
- **Paneles tipo dashboard**: cifras con dígitos tabulares, etiquetas KPI
  discretas y cifra protagonista. Arreglado un choque de estilos: la
  captura rápida de Mi Nexo salía como ventana flotante (compartía clase con
  el modal de captura).
- **Pizarra táctica**: fichas más pequeñas (radio 0,95 → 0,72 m) con
  **orientación corporal**: silueta de jugador visto desde arriba (cuerpo redondo y brazos largos bien separados a los lados, a la altura del centro; src/pizarraEngine.js siluetaFicha) (mira al balón por
  defecto; quien lo lleva mira a la portería rival; ajustable a mano con
  «Orientación» y «Auto»). Pista en **parquet claro** con líneas y flechas
  oscuras (2D, 3D, miniaturas, vídeo y pizarra rápida).
- **Vídeo en MP4**: la pizarra y la grabación narrada de vídeo graban en MP4
  si el navegador lo permite (Chrome/Edge/Safari recientes) y si no en WebM
  (src/pizarraVideo.js formatoVideo).
- **Pizarra, 2ª vuelta** (27/11/2026): tres tipos de ficha a elegir por
  acción: *Normales* (redondas), *Orientadas* (dos brazos que salen del hombro
  en diagonal hacia delante; en 3D la ficha va tumbada en el suelo y gira) y
  *Muñequitos* (figura de pie con su huella orientada en el suelo, también en
  3D). Porteros con color propio (verde y morado por defecto), colores
  editables (equipo, rival, porteros) y color propio por ficha. Fondo de pista
  a elegir: parquet claro, miel, oscuro o azul; en fondos oscuros líneas y
  flechas pasan a claras. Todo igual en el vídeo MP4.

## 16. Las 18 ayudas del entrenador (27/11/2026)

Todo opcional (pestañas secundarias, nada se activa solo):
- Pizarra: menú «Sistemas y ABP» (3-1, 4-0, 2-2, 5x4, defensa individual,
  zona 1-2-1, presiones 1-1-2 y 1-2-1, **SE** y **SBC** a favor y en contra),
  ayudas visuales (pases abiertos/cerrados, sombras, bloque y huecos; apagadas
  por defecto), modo Vestuario (pantalla completa + lápiz) y «Jugada real
  (Atalaya)» desde el tracking de Atalaya V2 (src/pizarraSistemas.js).
- Banquillo: marcador mínimo con faltas y sugerencias (6.ª falta, tiempo
  muerto, 5x4) ocultables (src/partidoEnVivo.js).
- Tareas → Del problema a la sesión; Rivales → Actas de la liga; Plantilla →
  Portal del jugador (ficha HTML + respuestas por WhatsApp pegadas);
  Competencias con clips como prueba y evolución por trimestre;
  Herramientas → Textos listos; Mi Nexo → Rutina del lunes, Solo lo de hoy y
  Dónde se va tu tiempo; Captura rápida entiende cambios de entreno por voz;
  las tareas de sesiones valoradas «Muy bien/Bien» se proponen antes.
- Ya existían y se aprovechan: resumen «Hoy» de cada mañana y ficha
  automática del rival.
