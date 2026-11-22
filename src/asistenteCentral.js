// Asistente central de Nexo. Lógica pura:
//  - detectarIntencion: peticiones habituales que se responden con los
//    datos de la app SIN IA (inmediatas y verificables).
//  - construirPrompt: consulta para la IA con contexto real, memoria,
//    decisiones y el protocolo de acciones.
//  - parsearAcciones: extrae las acciones que propone la IA para que el
//    usuario las confirme (nunca se ejecutan solas).
import { normalize } from './searchIndex.js'

export const PERSPECTIVAS_IA = [
  { id: 'entrenador', label: 'Entrenador', foco: 'planificación semanal, sesiones, convocatoria, partido y toma de decisiones' },
  { id: 'analista', label: 'Analista', foco: 'estadísticas, patrones de juego, rival y comparativas' },
  { id: 'fisico', label: 'Preparador físico', foco: 'carga, volumen, intensidad, recuperación y tests' },
  { id: 'metodologia', label: 'Metodólogo', foco: 'progresiones, objetivos de aprendizaje, secuenciación de contenidos y transferencia al juego' },
  { id: 'porteros', label: 'Entrenador de porteros', foco: 'tareas específicas, análisis técnico-táctico y seguimiento de porteros' },
  { id: 'scouting', label: 'Scouting', foco: 'observación, informes, perfiles y comparación de jugadores' },
  { id: 'coordinador', label: 'Coordinador', foco: 'organización, seguimiento, documentación y coordinación' },
]

export const PETICIONES_RAPIDAS = {
  entrenador: ['¿Qué me falta para preparar el partido?', 'Prepárame la semana', '¿Cómo nos han marcado los últimos 5 partidos?', '¿Quién no está disponible?', 'Resume la semana'],
  analista: ['¿Cómo nos han marcado los últimos 5 partidos?', '¿Cómo marcamos?', '¿Qué quintetos funcionan mejor?', 'Prepara un informe del próximo rival con lo que hay guardado'],
  fisico: ['¿Quién va más cargado esta semana?', 'Prepárame la semana con menos carga para los más cargados', '¿Quién no está disponible?'],
  metodologia: ['¿Qué contenidos llevamos tiempo sin trabajar?', 'Propón una progresión para trabajar lo que menos se ha entrenado'],
  porteros: ['¿Cómo están los porteros?', 'Propón tres tareas para los porteros esta semana'],
  scouting: ['¿Qué puestos necesitan refuerzo?', 'Resume el estado del mercado'],
  coordinador: ['Resume la semana', 'Organiza mis pendientes', '¿Qué información falta registrar?'],
}

const INTENCIONES = [
  { id: 'falta_partido', claves: [['falta', 'partido'], ['preparar', 'partido'], ['que me falta']] },
  { id: 'disponibilidad', claves: [['no esta disponible'], ['no estan disponibles'], ['disponib'], ['bajas'], ['lesionad']] },
  { id: 'resumen_semana', claves: [['resume', 'semana'], ['resumen', 'semana'], ['que hemos hecho', 'semana'], ['trabajado esta semana']] },
  { id: 'pendientes', claves: [['organiza', 'pendientes'], ['mis pendientes'], ['que tengo pendiente'], ['que hago hoy']] },
  { id: 'contenidos_olvidados', claves: [['sin trabajar'], ['menos trabajado'], ['tiempo sin']] },
  { id: 'falta_registrar', claves: [['falta registrar'], ['informacion falta'], ['que falta por']] },
]

// Devuelve el id de la intención si la petición coincide claramente con una
// pregunta habitual; si no, null (se va a la IA o al «copiar»).
export function detectarIntencion(texto) {
  const t = normalize(texto)
  // Pedidos de creación o de propuesta van siempre a la IA.
  if (/\b(prepara|propon|disena|crea|redacta|genera|analiza)\b/.test(t) && !/\bque me falta\b/.test(t)) return null
  for (const it of INTENCIONES) {
    if (it.claves.some((grupo) => grupo.every((k) => t.includes(k)))) return it.id
  }
  return null
}

export const TIPOS_ACCION = {
  crear_sesiones: 'Crear sesiones planificadas',
  crear_sesion: 'Crear una sesión planificada',
  abrir: 'Abrir pantalla',
  crear_tarea: 'Crear tarea',
  crear_nota: 'Guardar nota',
  crear_decision: 'Registrar decisión',
  crear_observacion: 'Añadir observación a un jugador',
}

// Las acciones llegan como líneas «ACCION: {json}» al final de la respuesta.
export function parsearAcciones(respuesta) {
  const acciones = []
  const limpio = []
  ;(respuesta || '').split('\n').forEach((linea) => {
    const m = linea.match(/^\s*[-*]?\s*ACCI[OÓ]N\s*:\s*(\{.*\})\s*$/i)
    if (!m) {
      limpio.push(linea)
      return
    }
    try {
      const a = JSON.parse(m[1])
      if (TIPOS_ACCION[a.tipo]) acciones.push(a)
    } catch {
      limpio.push(linea)
    }
  })
  return { texto: limpio.join('\n').trim(), acciones }
}

// Busca un jugador por nombre (sin acentos, por coincidencia parcial).
export function encontrarJugador(players, nombre) {
  const n = normalize(nombre).trim()
  if (!n) return null
  return players.find((p) => normalize(p.nombre) === n) || players.find((p) => normalize(p.nombre).includes(n) || n.includes(normalize(p.nombre))) || null
}

export function construirPrompt({ perspectivas, pregunta, contexto, memoria = [], decisiones = [], seccion = '', hoyISO }) {
  const ps = PERSPECTIVAS_IA.filter((p) => perspectivas.includes(p.id))
  const L = []
  L.push(`Eres el asistente de trabajo de un cuerpo técnico de fútbol sala dentro de la aplicación Nexo. Hoy es ${hoyISO}.`)
  if (ps.length) L.push(`Responde desde la perspectiva de: ${ps.map((p) => `${p.label} (${p.foco})`).join('; ')}.`)
  L.push('', '## Reglas')
  L.push('- Usa SOLO los datos de abajo para hablar del equipo. No inventes estadísticas, resultados, observaciones ni jugadores.')
  L.push('- Marca el origen de cada afirmación importante: [Datos de Nexo], [Conocimiento general] o [Hipótesis].')
  L.push('- Si falta un dato para responder bien, dilo y pide ese dato.')
  L.push('- Responde en español, concreto, en listas cortas.')
  L.push('- Si conviene crear algo en la app, NO digas que lo has hecho: proponlo al final con una línea por acción, exactamente así:')
  L.push('  ACCION: {"tipo":"crear_tarea","titulo":"…","fecha":"AAAA-MM-DD","prioridad":"alta|media|baja"}')
  L.push('  ACCION: {"tipo":"crear_nota","texto":"…"}')
  L.push('  ACCION: {"tipo":"crear_decision","texto":"…"}')
  L.push('  ACCION: {"tipo":"crear_observacion","jugador":"nombre","area":"Técnica|Táctica|Física|General","texto":"…"}')
  L.push('  ACCION: {"tipo":"crear_sesion","fecha":"AAAA-MM-DD","titulo":"…","objetivo":"…","tareas":["nombre de tarea de la biblioteca", "…"]}')
  L.push('  ACCION: {"tipo":"abrir","seccion":"juego|carga|sesiones|jornada|plantilla|rival-ficha|informes"}')
  L.push('  El usuario las confirmará una a una. Propón solo las que sean útiles.')
  if (memoria.length) L.push('', '## Memoria de trabajo (criterios y preferencias del usuario: respétalos)', ...memoria.map((m) => `- ${m.texto}`))
  if (decisiones.length) L.push('', '## Decisiones registradas', ...decisiones.map((d) => `- ${(d.creado || '').slice(0, 10)}: ${d.texto}`))
  if (seccion) L.push('', `## Pantalla desde la que pregunta: ${seccion}`)
  L.push('', '## Datos actuales del equipo [Datos de Nexo]', contexto || '- (sin datos)')
  L.push('', '## Petición', pregunta.trim())
  return L.join('\n')
}
