# Nexo — centro de operaciones del cuerpo técnico de fútbol sala

Evolución de «Segundo Cerebro» (repo `noia-planificador`) hacia un producto
independiente, pensado para usarse sobre todo en **ordenador** (tablet en
entrenos y banquillo; móvil, poco) y para el caso más común: **un entrenador
que lleva solo el equipo**, con el resto de departamentos como asistentes
virtuales. Rama `ecosistema-banquillo` (worktree `Documents/banquillo-wt`).
**No está publicado**: GitHub Pages sigue sirviendo Segundo Cerebro hasta que
se fusione la rama y se despliegue.

## 1. Punto de partida

React 18 + Vite 5 sin servidor: `localStorage` (claves `noia-plan:*`) e
IndexedDB para archivos, copia de seguridad en JSON. 14 pestañas planas, la
identidad del club escrita en el código, sin pruebas, sin roles, sin
búsqueda y sin URL por sección. Auditoría completa (31 hallazgos) en
`Documents/Auditoria noia-planificador/`.

Se conservan todos los módulos y todos los datos: las claves no cambian y la
copia de seguridad incluye sola los almacenes nuevos.

## 2. Mapa de la aplicación

El menú es corto; lo secundario va en pestañas dentro de cada sección.

| Sección | Pestañas | Qué hace |
|---|---|---|
| **Mi Nexo** (antes Centro de operaciones) | Mi Nexo · Proyectos · Estado del equipo · Jornada de partido (convocatoria, logística, hoja, marcas, post-partido) · Modo pista · Cuerpo técnico virtual · Informes · Automatizaciones | Bandeja de trabajo (tareas con relaciones, notas, decisiones, sugerencias), proyectos, panel del equipo configurable por perspectiva; | Portada por perfil (próximo partido y entreno, 7 días, disponibilidad, avisos, pendientes, actividad); convocatoria, mensaje de WhatsApp, logística, hoja de partido y post-partido; lista y RPE en tablet; asistentes virtuales; informes de semana, mes y temporada |
| **Calendario** | — | Sin cambios funcionales (sede «sin confirmar», sin desbordes a 1280-1536 px) |
| **Herramientas** | Todas · Pizarra · Generador de tareas · Cronómetro · Documentos · Asistente general | Atalaya V2 y Quinteto (enlaces comprobados), pizarra 2D/3D con vídeo, generador de prompts con tu biblioteca de E:, cronómetro de intervalos, archivo documental |
| **Plantilla** | Plantilla · Movimientos entre equipos · Porteros | Tablero de gestión (profundidad por puestos, documentación, próxima temporada por edad), ficha integral del jugador (Resumen y Seguimiento), salidas y entradas con otros equipos del club con carga semanal sumada, espacio de porteros |
| **Asistencia**, **Mercado** | — | Como antes |
| **Bienestar y carga** | Bienestar · Evaluaciones físicas | Tests físicos con evolución (medido / estimado / subjetivo) |
| **Lesiones** | — | Solo para perfiles sanitarios cuando hay varias personas |
| **Estadísticas**, **Vídeo**, **Rivales** | — | Como antes |
| **Modelo de juego**, **Playbook**, **Mesociclos** | — | Como antes |
| **Tareas** | Biblioteca de tareas · Sesiones · Control de contenidos | Registro de sesiones reutilizables con carga sRPE, plan de la semana en un clic, reparto de contenidos y lo que lleva semanas sin tocarse |
| **Ajustes** | — | Organización (marca blanca), modo de trabajo, equipos del club, entrenamientos habituales, IA integrada, privacidad |

## 3. Funciones nuevas, con su porqué

**Identidad y marca blanca.** Nombre en `src/brand.js`. Lo del cliente
(club, siglas, equipo, temporada, color, pabellón, equipación, cuerpo
técnico, equipos del club) es un dato editable. Primer arranque sin datos:
bienvenida para empezar con tu club, restaurar una copia o cargar el
calendario incluido (antes se cargaba siempre el del club original).

**Entrenador único.** Modo por defecto: sin perfiles que elegir y viéndolo
todo. Modo «varias personas»: perfiles por rol, portada adaptada y datos
sanitarios restringidos.

**Cuerpo técnico virtual.** Seis asistentes (preparación física, salud,
planificación, análisis, porteros, metodología) con avisos basados en reglas
sobre datos reales: cuestionario sin responder, fatiga, test físico antiguo,
bajas sin fecha de alta, restricciones olvidadas, dolor repetido, sesiones
sin preparar, asistencia sin pasar, scouting pendiente, partidos sin datos,
porteros insuficientes, modelo vacío, carga sumada con otro equipo, riesgo de
desconexión, entrevistas individuales pendientes. Cada aviso trae consejo y
acceso directo. «Hoy toca» según el microciclo. Cada departamento: persona,
asistente o desactivado, con umbrales e indicaciones propias.

**Jornada de partido.** Convocatoria con disponibilidad, tarjetas (ciclo
configurable) y minutos; propuesta automática; cinco inicial; jugadores de
otros equipos; mensaje para WhatsApp; logística (lista del partido, mensajes
rápidos, calendario .ics para familias); hoja de partido imprimible;
post-partido guiado cuyo foco alimenta la planificación; plan B de convocatoria; marcas rápidas con reloj por partes y exportación CSV para buscar las jugadas en el vídeo.

**Plantilla.** Profundidad por puestos con huecos, caducidad de licencia y
reconocimiento, autorizaciones de menores, próxima temporada por año de
nacimiento. Ficha integral: disponibilidad, competición, asistencia (sin
penalizar días con otro equipo), bienestar, lesiones (área sanitaria),
objetivos y observaciones firmadas con visibilidad. Movimientos entre
equipos (no traspasos): salidas desde Asistencia sin apuntar dos veces,
entradas de jugadores de otros equipos, carga semanal de ambos equipos y aviso
de dos partidos el mismo fin de semana.

**Entrenamiento.** Sesiones con objetivo, fase de carga, contenidos,
principios propios, bloques con tareas de la biblioteca y valoración; carga
sRPE (Foster et al., 2001) con el RPE real; plan de la semana con fases
sugeridas; control de contenidos semana a semana.

**Herramientas.** Pizarra por fases (flechas de desplazamiento, pase,
conducción, tiro, bloqueo; «siguiente fase desde las flechas»; reproducción;
vista 3D en perspectiva; biblioteca; PNG, JSON y **vídeo WebM**). Generador
de tareas que cita rutas reales del disco E: y las fichas del catálogo RFEF
más parecidas. Cronómetro de intervalos con pitidos y pantalla encendida.
Documentos con carpetas, etiquetas, caducidad e índice de adjuntos de toda la
app.

**IA opcional (0 €).** Un solo `preguntar()` con cuatro motores: en el
navegador (WebLLM, el modelo se descarga una vez y corre con la gráfica del
usuario), IA integrada de Chrome si existe, Ollama/LM Studio en el PC, o
clave propia (Groq, Gemini, OpenRouter, Anthropic) con aviso porque los
datos salen del equipo. «Preguntar aquí» en asistentes, generador,
post-partido e informes. Sin IA configurada, todo sigue con «Copiar».
Dictado por voz en observaciones, sesiones y post-partido.

**Auditoría resuelta.** AUD-001, 003, 006, 007 (aviso de almacenamiento lleno), 013, 019, 024, 029, 030, contraste de
textos, confirmaciones de borrado nuevas.

## 3 bis. Segunda evolución (personalización, IA y productividad)

Ver `docs/NEXO-EVOLUCION.md`: auditoría, matriz de necesidades por perfil, análisis del entrenador que lo hace todo, catálogo priorizado y estado de cada pieza. Resumen: tema oscuro y preferencias, menú personalizable, roles múltiples y perspectivas, Mi Nexo, panel configurable, campos personalizados, asistente central con memoria y acciones confirmables (Ctrl+J), automatizaciones, notificaciones, proyectos, integración real con Atalaya, generador → biblioteca, pizarra ↔ sesión, mercado ↔ plantilla, búsqueda ampliada.

## 4. Pruebas

- `npm test` (`node --test`, sin dependencias): **79/79**, sobre toda la
  lógica pura (pizarra, prompt del generador, búsqueda, ficha, evaluaciones,
  asistentes, jornada, sesiones, movimientos, plantilla, logística, .ics,
  informes, porteros, documentos, cronómetro).
- `vite build` correcto en cada commit.
- Navegador (origen aislado, datos sintéticos, nunca los reales): cada
  pantalla nueva recorrida; anchos 1024 a 1920 px; tablet 768×1024 en modo
  pista; vídeo de la pizarra generado (3 s, ~255 KB); primer arranque en
  vacío.
- IA en el navegador: el modelo (Llama 3.2 1B) se descargó y cargó en la
  gráfica AMD del equipo, pero la generación falló en el panel de pruebas
  oculto por pérdida del dispositivo gráfico. **Sin verificar en un Chrome
  visible.**

## 5. Limitaciones

1. Sin servidor no hay cuentas ni permisos reales; los perfiles filtran la
   pantalla, no protegen datos. Colaboración entre dispositivos: copia de
   seguridad.
2. 3D: perspectiva CSS de la misma secuencia, no un motor 3D.
3. El generador y los asistentes preparan prompts; la IA integrada es
   opcional y, en equipos modestos, lenta y menos capaz que Claude.
4. Atalaya solo abre en el ordenador donde está instalada.
5. Los avisos son reglas: útiles y verificables, no un criterio experto.

## 6. Pendiente

- Metodología de cantera (etapas y objetivos por categoría).
- Backend opcional para cuentas y sincronización (requiere decisión por
  privacidad: datos de menores, RGPD art. 9).
- Resto de la auditoría: AUD-002 (xG), AUD-008 (copias muy grandes) y los demás P2/P3 no tocados.

---

# Manual de uso

**Primer arranque.** Elige «Empezar con mi club», rellena club, equipo,
temporada y pabellón, y si lo llevas tú solo. Después: Ajustes →
Entrenamientos habituales (días y hora), Plantilla (jugadores) y Calendario
(partidos).

**Cada día.** Mi Nexo: tareas del día, sugerencias y notas. Ctrl + . apunta algo desde cualquier pantalla; Ctrl + J abre el asistente; la campana avisa de lo urgente. «Tu cuerpo
técnico virtual» dice qué falta y lleva a resolverlo.

**En el entreno (tablet).** Centro de operaciones → Modo pista: «Resto
presentes», corrige ausencias, toca el RPE de cada uno. Herramientas →
Cronómetro para los tiempos.

**Semana de partido.** Tareas → Sesiones → Planificar la semana. Jornada →
Convocatoria → Sugerir → ajusta → cinco inicial → Copiar para WhatsApp.
Logística: marca la lista. Hoja de partido → PDF. Al acabar: Post-partido.

**Jugadores de otros equipos.** Plantilla → Movimientos: «Viene uno de
fuera» y crea su ficha ligera; luego se pueden convocar. Las salidas de los
tuyos se cuentan solas desde Asistencia.

**Pizarra.** Mueve fichas, dibuja flechas, «Siguiente fase desde las
flechas», reproduce, guarda; exporta PNG, JSON o vídeo.

**Generador de tareas.** Objetivo y fase, revisa las fichas de referencia,
Copiar (o «Generar aquí» con IA integrada).

**Informes.** Centro de operaciones → Informes: semana, mes o temporada →
PDF o texto.

**IA integrada (opcional).** Ajustes → Inteligencia artificial: elige motor.
«En este navegador» descarga el modelo la primera vez.

**Desarrollo.** `npm run dev` · `npm test` · `npm run build`. En este equipo,
la configuración «banquillo» de `.claude/launch.json` arranca la rama en el
puerto 5195.
