# Nexo — Informe final de la auditoría y evolución (diciembre 2026)

Rama `main` de `banquillo-wt`, sin push. Detalle cronológico en `NEXO-AUDITORIA-2026-12.md`. Estado de cada cosa: **V** completado y validado · **P** implementado, pendiente de validación · **Par** parcial · **N** no implementado · **B** bloqueado.

## 1. Estado inicial de Nexo
App React 18 + Vite 5, PWA, rutas por hash, datos en localStorage + IndexedDB, cuenta Firebase opcional. 71 rutas y 16 entradas de menú. Ya existían: plantilla, asistencia, lesiones, tareas, partidos, jornada, informes, documentos con carpetas y caducidad, asistentes virtuales y buscador interno. Ciclo de amarillas fijado en 5 por defecto.

## 2. Auditoría realizada
Auditorías previas reutilizadas (`NEXO-EVOLUCION.md`, `NEXO-V2-ARQUITECTURA.md`, `NEXO.md`) más revisión de datos, navegación, tarjetas, Ajustes, documentos y convocatorias. Comprobación automática de que cada id de navegación tiene pantalla y viceversa.

## 3. Problemas encontrados
- Ciclo de amarillas impuesto (5) aunque en fútbol sala no es obligatorio.
- Ajustes: una sola pantalla larga con el editor del menú ocupando casi todo.
- Sin gráficos con datos reales en las áreas principales.
- Sin búsqueda en archivos del ordenador.
- «Mi Nexo» con 15 pestañas sin orden; Herramientas con 10.
- La convocatoria en cartel (`cartel.js`) es genérica, no la plantilla de Canva.
- Resultados de la RFEF: requieren sesión y vienen ofuscados.

## 4. Arquitectura propuesta
Sin reconstruir: lógica pura en módulos (`graficos.js`, `indiceCarpetas.js`, `documentos.js`), componentes pequeños que la consumen, gráficos SVG propios sin librería, y todo opcional con alternativa manual. Sin servidor ni servicios de pago.

## 5. Modificaciones realizadas
- Ciclo de amarillas = 0 por defecto (sin ciclo; las tarjetas se siguen registrando) y entrada configurable. **V** (test «ciclo 0 = sin ciclo»).
- Ajustes en 6 pestañas (Club y entrenos, Cuerpo técnico, Apariencia y menú, Avisos y dispositivos, IA, Privacidad) y editor del menú plegado. **V** en pantalla.
- «Mi Nexo» agrupado en Hoy · Organización · Reflexión, sin mover ninguna ruta. **V** en pantalla.

## 6. Funcionalidades nuevas
Gráficos y paneles (sección 11), indexador de carpetas (sección 8), test de coherencia de navegación.

## 7. Mejoras de interfaz
Pestañas de Ajustes, desplegable del editor de menú, etiquetas de grupo en barra de pestañas y en «Más», barras con etiquetas cortas para que no se solapen. **V** en el navegador de prueba; **N** revisión en móvil y con teclado.

## 8. Sistema de búsqueda
Documentos › «En mi ordenador»: el usuario autoriza carpetas (Chrome/Edge, solo lectura), se indexan ruta, nombre, tamaño, fecha y los primeros 20.000 caracteres de txt/md/csv/json; búsqueda sin acentos, todas las palabras, filtro por tipo, abrir archivo. Índice en IndexedDB, nunca modifica el disco.
- **V:** lógica de búsqueda (5 tests) y la interfaz con entradas de prueba.
- **P:** selector real de carpetas, indexar una carpeta grande, abrir un archivo desde el resultado (el navegador del preview no expone la API).
- **Par:** no lee dentro de PDF/Word; hay que pulsar «Actualizar»; recorrer todo el disco sin reautorizar necesitaría un servicio local (**N**).
- El buscador global interno ya existente no se ha modificado.

## 9. Sistema de convocatorias
- **V:** panel de convocatorias (convocados y titularidades por jugador, solo partidos ya jugados con convocatoria guardada) con test.
- **Par:** el cartel de convocatoria existe (1080×1350, marca capitán y portero) pero es genérico.
- **B:** generador fiel a la plantilla de Canva. El conector de Canva no conectó y la plantilla no es accesible; hace falta un PNG/PDF exportado. Canva no será dependencia obligatoria.
- **N:** panel de las convocatorias de Selección.

## 10. Configuración de tarjetas
Ciclo = 0 por defecto, campo configurable (`min=0`), textos «0 = sin ciclo». Con 0 no hay avisos de riesgo por ciclo y las tarjetas siguen registrándose (`situacionTarjetas`, `hojaBanquillo`). **V** por test; comprobado en Ajustes.

## 11. Dashboards incorporados
Todos con datos reales y sin dibujarse si no hay datos; el último punto vacío corta la línea en vez de inventar valor.
- Mi Nexo: asistencia, RPE, tareas, puntos de liga, selector 4/8/12 semanas. **V**
- Plantilla: disponibilidad, minutos (solo informes NPA), amarillas y rojas. **V**
- Tareas: por contenido y por momento. **V**
- Lesiones (solo perfiles sanitarios): zona, estado, mes, media de días de baja. **V**
- Proyectos: progreso, tareas hechas/pendientes/vencidas. **V**
- Documentos: carpeta, caducidad, adjuntos por origen. **V** con 4 documentos de prueba; gráfico de adjuntos **P** (el perfil de prueba no tenía ninguno).
- Convocatorias: ver sección 9. **V**
- **N:** filtros por jugador o proyecto, widgets reordenables, clic al registro exacto, panel de Selección.

## 12. Skills investigadas e instaladas
**N.** No se ha investigado ni instalado ninguna Skill. Se mantiene el principio: solo locales a Nexo y auditadas, nada global.

## 13. Herramientas y tecnologías
React 18, Vite 5, SVG propio, IndexedDB, File System Access API, `node --test`. Cero dependencias nuevas, cero coste.

## 14. Pruebas realizadas
- 280 tests automáticos (`npm test`) y build de producción, pasando en cada cambio.
- Pruebas en el navegador de prueba con datos sembrados a mano (jugadores, partidos, documentos, lesiones, proyectos): liga G/E/P y goles, progreso de proyecto 33 %, media de 14 días de baja, convocatorias 2/1/1.

## 15. Resultados de validación
Los datos de prueba demuestran que las cuentas son correctas, no que el uso real lo sea. Las comprobaciones de arriba fueron en un solo navegador y a un tamaño de pantalla de escritorio.

## 16. Problemas pendientes
- Datos de prueba que siguen en el almacenamiento local del preview (inofensivos).
- Tras reorganizar la navegación, Herramientas (10 pestañas) sigue sin agrupar.
- El commit `e79750c` incluye por error el bloque CSS de «Plan B» de otra sesión (decidido dejarlo así para no reescribir historial).
- Las etiquetas de grupo se repiten con el menú esencial si el uso reciente mezcla grupos.

## 17. Limitaciones
- Sin cambios subidos a GitHub ni publicados.
- RFEF: no hay fuente automática verificada; sin API oficial confirmada.
- Proveedores de IA gratuitos (Cerebras, Hugging Face): límites sin verificar.
- Búsqueda en disco solo en Chrome/Edge; Firefox/Safari usan la subida manual.

## 18. Próximas mejoras recomendadas
1. Pasar un PNG/PDF de la plantilla de Canva y construir el generador de convocatoria fiel (desbloquea la sección 9).
2. Probar el indexador con una carpeta real y decidir si compensa un servicio local para todo el disco.
3. Revisión en móvil y con teclado de paneles y navegación.
4. Verificar la fuente de datos de la RFEF y los límites de IA gratuita antes de depender de ellos.
5. Investigar Skills locales a Nexo, con auditoría previa.
6. Agrupar Herramientas y valorar filtros por jugador y clic al registro en los paneles.

## Resumen por estado
- **Completado y validado:** ciclo de amarillas, Ajustes por pestañas, Mi Nexo agrupado, paneles de Mi Nexo/Plantilla/Tareas/Lesiones/Proyectos/Documentos/Convocatorias (con datos de prueba), test de navegación.
- **Implementado, pendiente de validación:** selector real de carpetas del indexador, abrir archivos desde la búsqueda, gráfico de adjuntos con datos reales.
- **Parcial:** cartel de convocatoria (genérico), búsqueda sin lectura de PDF/Word, dashboards sin filtros.
- **No implementado:** Skills, fuente RFEF, panel de Selección, servicio local de indexación, pruebas móvil/teclado, widgets reordenables.
- **Bloqueado:** convocatoria fiel a Canva, a la espera de la exportación de la plantilla.
