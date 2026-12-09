// Datos para el asistente central: respuestas directas (sin IA) a las
// peticiones habituales y contexto por perspectiva para la IA. Lee los
// almacenes; la lógica pura está en asistenteCentral.js.
import { esNuestroEquipo } from './marca.js'
import { buildSnapshot, contextoAsistente } from './asistentesData.js'
import { calcularAvisos, fechaCorta, cuando } from './asistentesEngine.js'
import { getPendientes, getOrganizacion, getPartidosNpa, getMatches, getOpponents, getAsistencia, getSesiones, getInjuries, getPlayers, getMercadoJugadores, getNotas, getMemoria, DISPONIBILIDAD_ESTADOS } from './db.js'
import { agruparPorVencimiento } from './pendientes.js'
import { rangoPeriodo, construirInforme, informeATexto } from './informe.js'
import { ultimaVezContenidos } from './sesionesEngine.js'
import { profundidad } from './plantillaGestion.js'
import { toISODate } from './dateUtils.js'

const FUENTE = '\n\n[Datos de Nexo]'

export function respuestaDirecta(intencion) {
  const hoy = toISODate(new Date())
  const s = buildSnapshot()
  const org = getOrganizacion()
  if (intencion === 'falta_partido') {
    if (!s.proximoPartido) return `No hay ningún partido programado en el calendario.${FUENTE}`
    const av = calcularAvisos(s, org).filter((a) => ['analista', 'segundo', 'porteros', 'fisio'].includes(a.asistente))
    const L = [`Próximo partido: ${fechaCorta(s.proximoPartido.fecha)} (${cuando(s.diasAlPartido)}) contra ${s.proximoPartido.rival || 'rival por confirmar'}.`]
    if (!av.length) L.push('No falta nada de lo que la app puede comprobar (scouting, sesiones, asistencia, porteros, bajas).')
    else L.push('', 'Falta o conviene revisar:', ...av.map((a) => `- ${a.titulo}${a.detalle ? ` (${a.detalle})` : ''}`))
    const noDisp = s.disponibilidades.filter((d) => d.estado === 'no_disponible')
    if (noDisp.length) L.push('', `No disponibles: ${noDisp.map((d) => d.nombre).join(', ')}.`)
    return L.join('\n') + FUENTE
  }
  if (intencion === 'disponibilidad') {
    const fuera = s.disponibilidades.filter((d) => d.estado !== 'disponible')
    if (!fuera.length) return `Toda la plantilla está disponible (${s.players.length} jugadores).${FUENTE}`
    const lab = (e) => DISPONIBILIDAD_ESTADOS.find((x) => x.id === e)?.label || e
    return [`${fuera.length} de ${s.players.length} jugadores con incidencia:`, ...fuera.map((d) => `- ${d.nombre}: ${lab(d.estado)}${d.restriccion ? ` (${d.restriccion})` : ''}`)].join('\n') + FUENTE
  }
  if (intencion === 'resumen_semana') {
    const { desde, hasta } = rangoPeriodo('semana', hoy)
    const inf = construirInforme({ desde, hasta, partidosNpa: getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || '')), matches: getMatches(), opponents: getOpponents(), asistencia: getAsistencia(), sesiones: getSesiones(), injuries: getInjuries(), players: getPlayers() })
    return informeATexto(inf, { titulo: 'Resumen de la semana', equipo: org.equipoCorto || org.equipo }) + FUENTE
  }
  if (intencion === 'pendientes') {
    const g = agruparPorVencimiento(getPendientes(), hoy)
    const L = []
    const bloque = (titulo, lista) => lista.length && L.push(`${titulo}:`, ...lista.map((t) => `- ${t.titulo}${t.fecha ? ` (${fechaCorta(t.fecha)})` : ''}${t.prioridad === 'alta' ? ' · prioridad alta' : ''}`), '')
    bloque('Vencidas', g.vencidas)
    bloque('Hoy', g.hoy)
    bloque('Próximos 7 días', g.semana)
    bloque('Sin fecha', g.sinFecha)
    return (L.length ? L.join('\n').trim() : 'No tienes tareas pendientes.') + FUENTE
  }
  if (intencion === 'contenidos_olvidados') {
    const u = ultimaVezContenidos(getSesiones(), hoy).filter((x) => x.dias == null || x.dias > 21)
    if (!getSesiones().length) return `Aún no hay sesiones registradas, así que no puedo saber qué se ha trabajado. Regístralas en Tareas → Sesiones.${FUENTE}`
    return (u.length ? ['Más de 3 semanas sin trabajarse:', ...u.map((x) => `- ${x.label}: ${x.dias == null ? 'nunca registrado' : `hace ${x.dias} días`}`)].join('\n') : 'Todos los contenidos se han trabajado en las últimas 3 semanas.') + FUENTE
  }
  if (intencion === 'falta_registrar') {
    const av = calcularAvisos(s, org).filter((a) => /sin (asistencia|resultado|datos|sesión|scouting)|respondió|sin entrevista|sin objetivo/i.test(a.titulo))
    return (av.length ? ['Información pendiente de registrar:', ...av.map((a) => `- ${a.titulo}`)].join('\n') : 'No detecto información pendiente de registrar.') + FUENTE
  }
  return null
}

const ASISTENTES_POR_PERSPECTIVA = {
  entrenador: ['segundo', 'analista'],
  analista: ['analista'],
  fisico: ['fisico', 'fisio'],
  metodologia: ['metodologia', 'segundo'],
  porteros: ['porteros'],
  scouting: [],
  coordinador: ['segundo', 'metodologia'],
}

export function contextoCentral(perspectivas) {
  const s = buildSnapshot()
  const lineas = new Set()
  const ids = new Set(perspectivas.flatMap((p) => ASISTENTES_POR_PERSPECTIVA[p] || ['segundo']))
  if (ids.size === 0) ids.add('segundo')
  ids.forEach((id) => contextoAsistente(id, s).split('\n').forEach((l) => l.trim() && lineas.add(l)))
  if (perspectivas.includes('scouting') || perspectivas.includes('coordinador')) {
    const disp = Object.fromEntries(s.disponibilidades.map((d) => [d.playerId, d.estado]))
    profundidad(s.players, disp).forEach((p) => lineas.add(`- ${p.puesto}: ${p.disponibles} disponibles de ${p.total} (mínimo ${p.minimo})`))
    const mercado = getMercadoJugadores()
    if (mercado.length) lineas.add(`- Mercado: ${mercado.length} jugadores en seguimiento (${mercado.slice(0, 8).map((j) => `${j.nombre}, ${j.posicion}, ${j.estado}`).join('; ')}).`)
  }
  const pend = getPendientes().filter((t) => t.estado !== 'hecha').slice(0, 10)
  if (pend.length) lineas.add(`- Pendientes abiertos: ${pend.map((t) => `${t.titulo}${t.fecha ? ` (${t.fecha})` : ''}`).join('; ')}.`)
  return [...lineas].join('\n')
}

export function memoriaParaPrompt() {
  return {
    memoria: getMemoria(),
    decisiones: getNotas().filter((n) => n.tipo === 'decision').slice(0, 12),
  }
}
