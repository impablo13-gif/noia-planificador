import { espacioEsSeleccion } from './espacios.js'
// Ediciones comerciales de Nexo. Cada pantalla pertenece a un grupo de
// funciones y cada edición activa unos grupos. Pensado para cuando se
// comercialice: de momento se elige en Ajustes (vista previa) y se guarda en
// este dispositivo; más adelante lo fijará la licencia. Editar GRUPOS o
// EDICIONES basta para reorganizar los planes.

export const GRUPOS = {
  // Gestión diaria del equipo
  nucleo: ['minexo', 'hoy', 'jornada', 'pista', 'calendario', 'herramientas', 'pizarra', 'generador', 'cronometro', 'documentos', 'importar-docs', 'asistente',
    'plantilla', 'plantilla-gestion', 'movimientos', 'porteros', 'asistencia', 'mercado', 'bienestar', 'evaluaciones', 'lesiones', 'rivales',
    'clasificacion', 'modelo', 'playbook', 'tareas', 'banco', 'plan-visual', 'sesiones', 'contenidos', 'mesociclos', 'informes-periodo', 'ajustes'],
  // Análisis propio (sin depender de otras apps)
  analisis: ['actas', 'problema', 'informes', 'informe-grupal', 'memoria', 'comparar', 'rival-ficha', 'tendencias', 'plan-real', 'competencias', 'analisis'],
  // Lo que necesita partidos de Quinteto
  quinteto: ['estadisticas', 'juego', 'video-partido', 'reparto', 'relaciones', 'liga'],
  // Lo que necesita vídeo de Atalaya
  atalaya: ['clips'],
  // Cuerpo técnico virtual y utilidades extra
  utilidades: ['segundo', 'pf', 'lunes', 'solo-hoy', 'tiempo', 'portal', 'textos', 'asistentes', 'automatizaciones', 'proyectos', 'seleccion', 'diario', 'revision', 'mensajes', 'material', 'cesiones', 'carga', 'prevencion', 'microciclo'],
}

export const EDICIONES = [
  { id: 'esencial', label: 'Esencial', grupos: ['nucleo'], texto: 'La gestión del día a día: plantilla, calendario, asistencia, sesiones, tareas, jornada de partido y bienestar.' },
  { id: 'completo', label: 'Completo', grupos: ['nucleo', 'analisis', 'quinteto', 'atalaya'], texto: 'Esencial + informes y análisis, con la integración de Quinteto (estadísticas) y Atalaya (vídeo).' },
  { id: 'completo-sin-atalaya', label: 'Completo sin Atalaya', grupos: ['nucleo', 'analisis', 'quinteto'], texto: 'Completo con Quinteto, sin la parte de vídeo de Atalaya.' },
  { id: 'completo-sin-quinteto', label: 'Completo sin Quinteto', grupos: ['nucleo', 'analisis', 'atalaya'], texto: 'Completo con Atalaya, sin la parte de estadísticas de Quinteto.' },
  { id: 'pack', label: 'Pack completo', grupos: ['nucleo', 'analisis', 'quinteto', 'atalaya', 'utilidades'], texto: 'Todo: Completo con ambas integraciones + cuerpo técnico virtual y todas las utilidades.' },
]

const CLAVE = 'nexo:edicion'

export function edicionActual() {
  try { return EDICIONES.find((e) => e.id === localStorage.getItem(CLAVE)) || EDICIONES[EDICIONES.length - 1] } catch { return EDICIONES[EDICIONES.length - 1] }
}

export function setEdicion(id) {
  try { localStorage.setItem(CLAVE, id) } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new CustomEvent('nexo:edicion', { detail: id }))
}

export function grupoDe(seccion) {
  return Object.keys(GRUPOS).find((g) => GRUPOS[g].includes(seccion)) || 'nucleo'
}

// ¿Está disponible esta pantalla (o este grupo de funciones) en la edición?
export function disponible(seccion, edicion = edicionActual()) {
  if (seccion === 'seleccion') return espacioEsSeleccion() // solo en equipos de tipo selección, sea cual sea la edición
  return edicion.grupos.includes(grupoDe(seccion))
}
export function tieneFuncion(grupo, edicion = edicionActual()) {
  return edicion.grupos.includes(grupo)
}

// Edición más barata que incluye la pantalla (para el aviso «disponible en…»).
export function edicionMinima(seccion) {
  const g = grupoDe(seccion)
  return EDICIONES.find((e) => e.grupos.includes(g)) || EDICIONES[EDICIONES.length - 1]
}

export function filtrarNavegacion(grupos, edicion = edicionActual()) {
  return grupos.map((g) => ({ ...g, items: g.items.filter((i) => disponible(i.id, edicion)) })).filter((g) => g.items.length)
}

export function filtrarSubsecciones(subs, edicion = edicionActual()) {
  return Object.fromEntries(Object.entries(subs).map(([k, v]) => [k, v.filter((s) => disponible(s.id, edicion))]))
}
