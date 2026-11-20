# Nexo — centro de operaciones del cuerpo técnico de fútbol sala

Evolución de «Segundo Cerebro» (repo `noia-planificador`) hacia un producto
independiente. Trabajo en la rama `ecosistema-banquillo` (worktree
`Documents/banquillo-wt`). **No está publicado**: la versión de GitHub Pages
sigue siendo Segundo Cerebro hasta que se fusione la rama y se despliegue.

## 1. Qué existía (auditoría de partida)

App React 18 + Vite 5 sin servidor: datos en `localStorage` (26 claves
`noia-plan:*`) y archivos en IndexedDB, copia de seguridad en JSON. 14
pestañas planas: Calendario, Plantilla, Asistencia, Bienestar, Lesiones,
Estadísticas, Análisis de vídeo, Rivales, Modelo de juego, Playbook, Tareas,
Mercado, Mesociclos, Asistente. Identidad del Noia escrita en el código
(cabecera, colores rojo/azul del club). Sin pruebas, sin roles, sin búsqueda,
sin URL por sección. La auditoría completa (31 hallazgos) está en
`Documents/Auditoria noia-planificador/`.

## 2. Qué se ha conservado

Todos los módulos y todos los datos. Las claves de almacenamiento no cambian
(`noia-plan:*`), así que al actualizar no se pierde nada; la copia de
seguridad incluye automáticamente los almacenes nuevos.

## 3. Qué se ha añadido o cambiado

| Área | Cambio | Dónde |
|---|---|---|
| Identidad | Nombre **Nexo**, marca en un solo archivo, paleta neutra con acento configurable (`--brand` + `color-mix`), tipografía Inter, barra lateral grafito | `src/brand.js`, `src/index.css`, `src/ecosystem.css` |
| Marca blanca | Ficha de **Organización** (club, siglas, equipo, temporada, color, cuerpo técnico). Nada del club en el código; la instalación existente se migra con los mismos datos | Ajustes · `db.js` (`getOrganizacion`) · `seedData.js` |
| Navegación | Menú agrupado por áreas, **búsqueda global Ctrl+K** (jugadores, rivales, partidos, tareas, jugadas, acciones, mercado, pantallas), sección en la URL `#/seccion` | `navigation.js`, `GlobalSearch.jsx`, `searchIndex.js` |
| Perfiles | Selector de perfil (8 roles o integrante del cuerpo técnico). Adapta la portada, firma la actividad y filtra la información sanitaria | `ProfileSwitcher.jsx`, `db.js` (`ROLES`) |
| Centro de operaciones | Portada por perfil: próximo partido/entreno, 7 días, disponibilidad, avisos de bienestar, pendientes compartidos, actividad reciente, accesos rápidos; panel de plantilla y mercado para dirección deportiva | `OperacionesView.jsx` |
| Disponibilidad | 5 estados (Disponible, Con restricciones, En seguimiento, Readaptación, No disponible) + restricción funcional. Se deduce de Lesiones si nadie la marca a mano | `DisponibilidadPanel.jsx`, `db.js` (`disponibilidadDe`) |
| Privacidad | Lesiones y detalle clínico solo para fisio, preparador físico y entrenador principal; el resto ve estado y restricción | `RestrictedView.jsx`, `ROLES_SANITARIOS` |
| Actividad | Registro automático de cada cambio (área, perfil, hora), agrupando ráfagas | `db.js` (`registrarActividad`) |
| Ficha del jugador | Pestañas **Resumen** (disponibilidad, competición, asistencia, bienestar, lesiones, objetivos) y **Seguimiento** (plan individual y observaciones firmadas con visibilidad) | `PlayerProfilePanels.jsx`, `playerProfile.js` |
| Herramientas | Atalaya V2 (local, `http://localhost:5186/`, con indicador de si está en marcha) y Quinteto (`https://impablo13-gif.github.io/quinteto/`), ambas comprobadas; enlaces propios | `HerramientasView.jsx` |
| Generador de tareas | Formulario de 16 parámetros → prompt que cita las rutas reales del disco E: (comprobadas el 20/11/2026) y las fichas del catálogo RFEF más parecidas, con las 9 instrucciones de trabajo y formato de entrega. Editable, copiable, favoritos; biblioteca de carpetas editable | `GeneradorTareasView.jsx`, `taskPromptBuilder.js`, `bibliotecaLocal.js` |
| Pizarra táctica | Acciones por fases; flechas de desplazamiento, pase, conducción, tiro, bloqueo y línea; texto; **«Siguiente fase desde las flechas»**; reproducción animada (play/pausa, fase a fase, línea de tiempo, velocidad); vista en perspectiva 3D; biblioteca con categorías, etiquetas y vínculo a tarea/partido; PNG y JSON | `PizarraView.jsx`, `pizarraEngine.js` |
| Entrenador único | Modo **«lo llevo yo solo»** (por defecto): sin perfiles que elegir, ve todo. Modo «somos varias personas» para staffs completos | Ajustes · `db.js` (`modoTrabajo`) |
| Cuerpo técnico virtual | 6 asistentes (preparación física, salud, planificación, análisis, porteros, metodología) con avisos basados en reglas sobre datos reales, consejo y acceso directo; rutina del día según el microciclo; consulta preparada para la IA con los datos del departamento. Cada departamento: persona real, asistente o desactivado; umbrales e indicaciones propias del equipo | `AsistentesView.jsx`, `asistentesEngine.js`, `asistentesData.js` |
| Evaluaciones físicas | Tests editables (medido / estimado / subjetivo), mediciones por fecha, tabla con cambio, mejor marca y evolución | `EvaluacionesView.jsx`, `evaluaciones.js` |
| Auditoría | AUD-001 (calendario a 1280-1536 px), AUD-003, AUD-013, AUD-024 (sede «sin confirmar»), AUD-029 (fecha local en Excel), contraste de textos secundarios, confirmación al borrar jugador | varios |

## 4. Pruebas ejecutadas

- `npm test` (`node --test`, sin dependencias nuevas): **20/20**. Cubren la
  herencia e interpolación de la pizarra, la fase desde flechas, el balón
  elevado, el ranking de fichas sobre el catálogo real, el contenido del
  prompt, el orden de biblioteca para porteros, la búsqueda sin acentos, la
  asistencia y la visibilidad de observaciones.
- `vite build` correcto en cada commit.
- En navegador (origen aislado, datos sintéticos, nunca los reales):
  portada por perfil, privacidad (entrenador vs analista), búsqueda y
  navegación por URL, dibujo de flechas con el ratón, fase generada desde
  flechas, reproducción (posiciones muestreadas cada 200 ms con aceleración
  y frenada), vista 3D, herramientas (Atalaya detectada en marcha),
  generador con objetivo real, ficha del jugador (presencia 50 % con el día
  de primer equipo excluido; observación sanitaria oculta al analista),
  calendario sin scroll horizontal a 1024/1280/1366/1536/1920 px.

## 5. Limitaciones (honestas)

1. **Sin servidor no hay cuentas ni permisos reales.** Los perfiles ordenan y
   filtran la pantalla, pero cualquiera con acceso al navegador ve los datos.
   Lo dice la pantalla de Ajustes.
2. **Colaboración en tiempo real**: no existe; el cuerpo técnico comparte vía
   copia de seguridad. La actividad y las observaciones firmadas dejan rastro,
   pero en un solo dispositivo.
3. **3D**: es una vista en perspectiva (CSS 3D) de la misma secuencia, no un
   motor 3D; se edita en 2D.
4. **Generador**: prepara el prompt; no ejecuta ninguna IA. La IA que lo
   reciba necesita acceso al disco para leer las rutas.
5. **Atalaya** solo abre en el ordenador donde está instalada.
6. Instalación nueva: sigue cargando la semilla del calendario del cliente
   actual (AUD-030); para otro club hay que vaciarla.

## 6. Pendiente (orden recomendado)

1. Más espacios por departamento (porteros: intervenciones; metodología:
   etapas y objetivos por categoría). Física ya tiene Evaluaciones.
2. Sistema documental (carpetas, etiquetas, relaciones) sobre IndexedDB.
3. Instalación vacía para un club nuevo + asistente de primera
   configuración.
4. Exportar la pizarra a vídeo (MediaRecorder sobre canvas).
5. Backend opcional gratuito (p. ej. Supabase free tier o similar) para
   cuentas, permisos reales y sincronización — requiere decisión del usuario
   por privacidad (datos de menores, RGPD art. 9).
6. Resto de la auditoría: AUD-002 (xG), AUD-007/008 (persistencia y copia),
   AUD-019 (regla de entrenos), AUD-006 (huérfanos).

---

# Manual de uso

**Primer arranque.** Ajustes (engranaje en la barra lateral): nombre del
club, equipo, temporada y color. Añade al cuerpo técnico con su rol y pulsa
«Usar este perfil» en el tuyo. El escudo se cambia pulsando sobre él.

**Si llevas tú solo el equipo.** Es el modo por defecto. Entra en «Cuerpo
técnico virtual»: cada asistente te dice qué falta y por qué, con un botón
para resolverlo. «Preparar consulta» genera el texto para tu IA con los
datos reales del departamento; «Personalizar» define quién cubre el
departamento, cuándo avisar y cómo trabajáis (se añade a cada consulta).

**Cada día.** El Centro de operaciones muestra lo que toca hoy según tu
perfil. Marca la disponibilidad con «Cambiar» (el estado lo ve todo el
cuerpo técnico; el detalle médico solo el área sanitaria). Los pendientes
son compartidos.

**Buscar.** Ctrl+K desde cualquier pantalla. Flechas para moverte, Intro
para abrir.

**Ficha del jugador.** Plantilla → jugador. «Resumen» junta todo lo que se
sabe de él. «Seguimiento»: objetivos con área y fecha de revisión, y
observaciones; elige quién puede leer cada una.

**Pizarra.** Mueve las fichas con «Mover». Elige un tipo de flecha y
arrastra desde el jugador o el balón. Pulsa «Siguiente fase desde las
flechas»: cada pieza con flecha aparece en su punta en la nueva fase.
Reproduce con el botón o la barra espaciadora; Ctrl+Z deshace. Cambia a 3D
para verla en perspectiva (botones de cámara: lateral, cenital, desde
portería). Guarda con nombre y categoría; exporta PNG o JSON.

**Generador de tareas.** Rellena al menos el objetivo y la fase. Revisa las
fichas de referencia, edita el prompt si quieres y pulsa Copiar. Pégalo en
una IA con acceso a tus archivos. Guarda configuraciones como favoritas.

**Herramientas.** Abre Atalaya (si dice «No responde», lánzala con
`Iniciar Atalaya.vbs`) o Quinteto. «Dirección» cambia el enlace; «Añadir
herramienta» guarda tus webs.

**Desarrollo.** `npm run dev` · `npm test` · `npm run build`. En este equipo
la configuración «banquillo» de `.claude/launch.json` arranca la rama en el
puerto 5195.
