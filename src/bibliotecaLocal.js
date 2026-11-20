// Biblioteca documental del disco del cliente que usa el Generador de tareas.
// Rutas COMPROBADAS el 20/11/2026 en el equipo de este usuario (disco E:,
// etiqueta "Pablo1"), con el número real de documentos de cada carpeta. Son
// datos de esta instalación, no del producto: desde el generador se pueden
// añadir, editar o quitar, y se guardan en la ficha de la organización.
//
// `fases` sirve para ordenar qué carpetas se citan primero según la fase del
// juego elegida; `prioridad` 1 = carpeta de tareas propiamente dicha.
export const BIBLIOTECA_POR_DEFECTO = [
  {
    id: 'tareas-rfef',
    ruta: 'E:\\METODOLOGÍA\\TAREAS',
    titulo: 'Fichas de tarea (200 PDF)',
    contenido: 'Una tarea por PDF con espacio, tiempo, tipo (sectorial, global…), contenido y descripción: 1x1, 2x2 con comodines, superioridades, ABP, rondos, juego real en 28x20, porteros. Ya indexadas en la sección Tareas de esta app.',
    fases: ['AP', 'DP', 'TO', 'TD', 'ABP', 'POR', 'TEC'],
    prioridad: 1,
    indexada: true,
  },
  {
    id: 'tareas-contenidos',
    ruta: 'E:\\TAREAS CONTENIDOS VARIOS (ATAQUE, DEFENSA, TRANSICIONES..)',
    titulo: 'Tareas por contenido (10 documentos)',
    contenido: 'TAREAS ATAQUE 3.docx, TAREAS ATAQUE 4-0.docx, TAREAS DEFENSA DE CAMBIOS.docx, TAREAS ESTRATEGIA OFENSIVA Y DEFENSIVA.docx, TAREAS FUNDAMENTOS OFENSIVOS TÁCTICA INDIVIDUAL.docx, TAREAS FUNDAMENTOS TÉCNICOS.docx, TAREAS MEDIOS TECNICO TACTICOS GRUPALES .pdf, TAREAS PARA ATACAR DEFENSA ZONAL.pdf, TAREAS TRANSICIONES OFENSIVAS.docx, TARES ESTRATEGIA OFENSIVA.docx.',
    fases: ['AP', 'DP', 'TO', 'ABP', 'TEC'],
    prioridad: 1,
  },
  {
    id: 'sesiones-tipo',
    ruta: 'E:\\METODOLOGÍA\\SESIONES TIPO',
    titulo: 'Sesiones tipo (33 PDF)',
    contenido: 'Sesiones completas numeradas (S1, S10, S17 MIERCOLES…): cómo se encadenan las tareas dentro de una sesión real.',
    fases: ['AP', 'DP', 'TO', 'TD', 'ABP', 'TEC'],
    prioridad: 2,
  },
  {
    id: 'metodologia-modelo',
    ruta: 'E:\\METODOLOGÍA',
    titulo: 'Metodología y modelo de juego',
    contenido: 'METODOLOGIA ALTO CON MODELO DE JUEGO.pdf, MODELO DE JUEGO OFENSIVO ALTO.docx, MODELO JUEGO DEFENSIVO ALTO.docx, formar para competir (1).pdf.',
    fases: ['AP', 'DP', 'TO', 'TD'],
    prioridad: 2,
  },
  {
    id: 'nacional-a',
    ruta: 'E:\\Apuntes NACIONAL A',
    titulo: 'Curso RFEF Nacional A (20 PDF)',
    contenido: 'Estilos de juego (táctica ofensiva, defensiva, transiciones), Diseño y contenido de las sesiones, Metodología y Didáctica, Desarrollo físico, Análisis.',
    fases: ['AP', 'DP', 'TO', 'TD', 'TEC'],
    prioridad: 3,
  },
  {
    id: 'nacional-b',
    ruta: 'E:\\Apuntes NACIONAL B',
    titulo: 'Curso RFEF Nacional B (13 PDF)',
    contenido: 'Apuntes del curso de Entrenador Nacional B.',
    fases: ['AP', 'DP', 'TO', 'TD', 'TEC'],
    prioridad: 3,
  },
  {
    id: 'clinics',
    ruta: 'E:\\PABLO NOIA',
    titulo: 'Clinics por entrenador (58 PDF, 47 Office)',
    contenido: 'Adri Martiño (fundamentos defensivos 1-2 jugadores), Andrés Sanz, Jesús Velasco (táctica ofensiva), Marc Carmona (el pívot), Marquiños Xavier (fijación y cruce), Mon Barreiro (los bloqueos), Óscar Tesias y El Pozo (formación), Zego, Tomás de Dios, Pep Mari…',
    fases: ['AP', 'DP', 'TO', 'TD', 'ABP', 'TEC'],
    prioridad: 3,
  },
  {
    id: 'porteros',
    ruta: 'E:\\PABLO NOIA\\Curso - El portero de futsal, Antonio Garcia',
    titulo: 'Curso de porteros (Antonio García)',
    contenido: 'Actividad competitiva del portero, metodología del entrenamiento técnico, acciones previas al contacto con el balón, juego con el pie con tareas de entrenamiento.',
    fases: ['POR'],
    prioridad: 1,
  },
  {
    id: 'imanol',
    ruta: 'E:\\IMANOL ARREGUI',
    titulo: 'Imanol Arregui (10 PDF, 123 Office)',
    contenido: 'Marco ofensivo y tareas de ataque organizado.',
    fases: ['AP', 'ABP'],
    prioridad: 3,
  },
  {
    id: 'anefs',
    ruta: 'E:\\ANEFS',
    titulo: 'Congresos ANEFS (12 PDF)',
    contenido: 'Ponencias: Adri Martiño, Imanol Arregui, entrenamiento de la fuerza en fútbol sala, planificación en Excel (Marc Carmona), metodología (Thiago Raupp), Pulpis.',
    fases: ['AP', 'DP', 'TO', 'TD', 'TEC'],
    prioridad: 4,
  },
  {
    id: 'idea-etapa',
    ruta: 'E:\\IDEA DE JOC X ETAPA',
    titulo: 'Idea de juego por etapa (70 Office)',
    contenido: 'Idea de juego por categoría de formación (benjamín, alevín, infantil, cadete…), útil para adaptar la tarea a la etapa.',
    fases: ['AP', 'DP', 'TO', 'TD', 'TEC'],
    prioridad: 4,
  },
  {
    id: 'especificos',
    ruta: 'E:\\',
    titulo: 'Carpetas monográficas',
    contenido: 'E:\\JUANLU DEFENSA DE SALTO, E:\\TECNIFICACION PIVOTS LAS ROZAS, E:\\VADILLO ACTIVACIÓN TRAS PERDIDA.',
    fases: ['DP', 'TD', 'AP'],
    prioridad: 4,
  },
]

export const FASES_JUEGO = [
  { id: 'AP', label: 'Ataque posicional (AP)' },
  { id: 'DP', label: 'Defensa posicional (DP)' },
  { id: 'TO', label: 'Transición ofensiva (TO)' },
  { id: 'TD', label: 'Transición defensiva (TD)' },
  { id: 'ABP', label: 'Acciones a balón parado (ABP)' },
  { id: 'POR', label: 'Portero / portero-jugador' },
  { id: 'TEC', label: 'Técnica / fundamentos' },
]
