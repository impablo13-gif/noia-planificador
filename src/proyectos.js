// Proyectos: trabajos de varias semanas (pretemporada, mejora defensiva,
// seguimiento de un jugador…). Sus tareas son tareas normales del centro de
// tareas con relación al proyecto: no se duplican. Lógica pura.

export const ESTADOS_PROYECTO = [
  { id: 'activo', label: 'Activo' },
  { id: 'pausa', label: 'En pausa' },
  { id: 'cerrado', label: 'Cerrado' },
]

export const PLANTILLAS_PROYECTO = [
  {
    nombre: 'Pretemporada',
    objetivo: 'Llegar al primer partido oficial con la base física y los principios de juego asentados',
    indicadores: ['Asistencia media ≥ 85 %', 'Test físico inicial y final registrados', 'Principios de AP y DP trabajados cada semana'],
    tareas: ['Fijar calendario de pretemporada y amistosos', 'Test físico inicial', 'Definir objetivos individuales con cada jugador', 'Test físico final', 'Valoración de la pretemporada'],
  },
  {
    nombre: 'Mejora defensiva',
    objetivo: 'Reducir los goles encajados en transición defensiva',
    indicadores: ['Goles en contra por TD (Estadísticas → Fases de gol)', 'Sesiones con contenido TD por semana'],
    tareas: ['Revisar los goles encajados en TD de los últimos partidos', 'Diseñar 3 tareas de balance tras pérdida', 'Incluir TD en dos sesiones por semana durante un mes', 'Revisar la evolución en Fases de gol'],
  },
  {
    nombre: 'Análisis de un rival',
    objetivo: 'Tener un plan de partido completo antes del encuentro',
    indicadores: ['Scouting guardado en Rivales', 'ABP del rival identificadas'],
    tareas: ['Ver el último partido del rival', 'Completar el scouting (sistema, jugadores clave, ABP)', 'Preparar la sesión de optimización contra su sistema', 'Hoja de partido lista'],
  },
  {
    nombre: 'Seguimiento individual',
    objetivo: 'Mejorar un aspecto concreto de un jugador en 6 semanas',
    indicadores: ['Objetivo individual registrado en su ficha', 'Observaciones semanales'],
    tareas: ['Entrevista inicial con el jugador', 'Registrar el objetivo en su ficha', 'Observación de seguimiento (semana 3)', 'Entrevista de cierre y valoración'],
  },
]

export function progresoProyecto(proyectoId, pendientes, hoyISO) {
  const tareas = pendientes.filter((t) => t.relacion?.tipo === 'proyecto' && t.relacion.id === proyectoId)
  const hechas = tareas.filter((t) => t.estado === 'hecha').length
  const vencidas = tareas.filter((t) => t.estado !== 'hecha' && t.fecha && t.fecha < hoyISO).length
  return { total: tareas.length, hechas, vencidas, pct: tareas.length ? Math.round((hechas / tareas.length) * 100) : 0, tareas }
}

export function diasRestantes(plazoISO, hoyISO) {
  if (!plazoISO) return null
  const [a, b, c] = hoyISO.split('-').map(Number)
  const [x, y, z] = plazoISO.split('-').map(Number)
  return Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86400000)
}
