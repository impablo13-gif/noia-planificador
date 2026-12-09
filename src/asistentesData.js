// Lee los almacenes de la app y monta la "foto" que usan las reglas de los
// asistentes (asistentesEngine.js), más el resumen de datos que cada
// asistente mete en su prompt. Separado del motor para que el motor siga
// siendo puro y comprobable.
import { esNuestroEquipo } from './marca.js'
import {
  getPlayers, getInjuries, getMatches, getOpponents, getPartidosNpa, getAsistencia, getEvaluacionSesiones, getEvaluacionTests,
  getWeeklyGoals, getModeloJuego, getTareas, disponibilidadDe, DISPONIBILIDAD_ESTADOS,
} from './db.js'
import { getEventsInRange } from './eventsEngine.js'
import { teamRiskPlayers, playerBienestarHistory, latestBienestarByPlayer, wellnessScore } from './bienestarStats.js'
import { toISODate, parseISODate, addDays, startOfWeek } from './dateUtils.js'
import { summarize, computePlayerStats } from './statsEngine.js'
import { resumenAsistencia } from './playerProfile.js'
import { tablaEquipo } from './evaluaciones.js'
import { cuando } from './asistentesEngine.js'
import { listaMovimientos, cargaSemanalJugadores } from './movimientos.js'
import { getMovimientosManuales, inicioTemporada, getOrganizacion } from './db.js'

function diffDias(aISO, bISO) {
  return Math.round((parseISODate(bISO) - parseISODate(aISO)) / 86400000)
}

export function buildSnapshot() {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const hoy = toISODate(today)
  const players = getPlayers()
  const injuries = getInjuries()
  const opponents = getOpponents()
  const matches = getMatches().slice().sort((a, b) => a.date.localeCompare(b.date))

  const prox = matches.find((m) => m.date >= hoy) || null
  const ultimo = [...matches].reverse().find((m) => m.date < hoy) || null
  const rival = prox ? opponents.find((o) => o.id === prox.opponentId) : null
  const sc = rival?.scouting || {}
  const tieneScouting = !!(sc.sistemaJuego || sc.puntosFuertes || sc.puntosDebiles || sc.jugadoresClave || sc.abp || (rival?.scoutingFileIds || []).length)

  // Bienestar: respuestas de la última fecha con datos y dolor repetido.
  const latest = latestBienestarByPlayer()
  const fechas = Object.values(latest).map((e) => e.fecha).sort()
  const ultimaFechaBienestar = fechas[fechas.length - 1] || null
  const bienestarUltimaFecha = Object.values(latest).filter((e) => e.fecha === ultimaFechaBienestar)
  const dolorRepetido = []
  players.forEach((p) => {
    const h = playerBienestarHistory(p.id).slice(-3)
    const zonas = h.map((e) => e.dolorZona).filter((z) => z && !/sin dolor/i.test(z))
    if (zonas.length >= 2 && zonas[zonas.length - 1] === zonas[zonas.length - 2]) {
      dolorRepetido.push({ nombre: p.nombre, zona: zonas[zonas.length - 1], veces: zonas.filter((z) => z === zonas[zonas.length - 1]).length })
    }
  })

  // Entrenos próximos y pasados (asistencia).
  const eventos = getEventsInRange(addDays(today, -7), addDays(today, 6))
  const asistencia = getAsistencia()
  const proximosEntrenos = []
  const entrenosSinAsistencia = []
  Object.entries(eventos).forEach(([iso, day]) => {
    day.trainings.filter((t) => !t.cancelled).forEach((t) => {
      if (iso >= hoy) proximosEntrenos.push({ fecha: iso, dias: diffDias(hoy, iso), time: t.time, preparada: !!(t.sessionText || t.sessionFileId) })
      else if (!Object.keys(asistencia[iso]?.estados || {}).length) entrenosSinAsistencia.push(iso)
    })
  })
  proximosEntrenos.sort((a, b) => a.fecha.localeCompare(b.fecha))

  const partidosSinDatos = matches
    .filter((m) => m.date < hoy && diffDias(m.date, hoy) <= 21 && !m.resultText && !m.npaMatchId)
    .map((m) => ({ fecha: m.date, rival: opponents.find((o) => o.id === m.opponentId)?.name || 'rival' }))

  const npa = getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || '')).sort((a, b) => (a.date < b.date ? 1 : -1))
  const ultimosResultados = npa.slice(0, 5).map((m) => ((m.teamGoals || 0) > (m.rivalScore || 0) ? 'V' : (m.teamGoals || 0) < (m.rivalScore || 0) ? 'D' : 'E'))

  const sesionesEval = getEvaluacionSesiones()
  const ultimoTest = sesionesEval.map((s) => s.fecha).sort().pop() || null

  const movs = listaMovimientos({ asistencia, manuales: getMovimientosManuales(), matches, desde: inicioTemporada() })
  const cargaOtros = cargaSemanalJugadores({ asistencia, movs, fechasPartidoPropias: matches.map((m) => m.date), playerIds: players.map((p) => p.id), diaISO: hoy, maxSesiones: Number(getOrganizacion().maxSesionesSemana ?? 5) })
    .filter((c) => c.alerta && (c.sesionesFuera + c.partidosFuera) > 0)
    .map((c) => ({ ...c, nombre: players.find((p) => p.id === c.playerId)?.nombre || '?' }))

  // Señales de desconexión: presencia de las últimas 4 semanas, minutos de
  // temporada y última entrevista individual de cada jugador.
  const hace28 = toISODate(addDays(today, -28))
  const asis28 = Object.fromEntries(Object.entries(asistencia).filter(([f]) => f >= hace28 && f <= hoy))
  const npaJuv = getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || ''))
  const minutos = players.map((p) => Math.round(computePlayerStats(npaJuv, p.nombre).agg.seconds / 60))
  const mediaMin = minutos.filter((m) => m > 0).reduce((a, b, _, arr) => a + b / arr.length, 0)
  const jugadoresSeguimiento = players.map((p, i) => {
    const r = resumenAsistencia(asis28, p.id)
    const entrevistas = (p.observaciones || []).filter((o) => o.area === 'Entrevista individual').map((o) => o.fecha.slice(0, 10)).sort()
    const ultimoBienestar = latest[p.id]
    return {
      id: p.id,
      nombre: p.nombre,
      presencia4s: r.porcentaje,
      registradas4s: r.registradas - r.otroEquipo,
      minutos: minutos[i],
      pocosMinutos: mediaMin > 0 && minutos[i] < mediaMin / 2,
      bienestarBajo: (wellnessScore(ultimoBienestar) ?? 5) <= 2.5,
      ultimaEntrevista: entrevistas[entrevistas.length - 1] || null,
    }
  })

  const wk = getWeeklyGoals()[toISODate(startOfWeek(today))]
  const modelo = getModeloJuego() || {}

  return {
    hoy,
    players,
    riesgo: teamRiskPlayers(players).filter((r) => r.enRiesgo),
    ultimaFechaBienestar,
    bienestarUltimaFecha,
    dolorRepetido,
    lesionesActivas: injuries.filter((i) => i.estado === 'Activa'),
    disponibilidades: players.map((p) => ({ playerId: p.id, nombre: p.nombre, ...disponibilidadDe(p.id, injuries) })),
    proximoPartido: prox ? { fecha: prox.date, rival: rival?.name || null, tieneScouting, competition: prox.competition, isHome: prox.isHome } : null,
    diasAlPartido: prox ? diffDias(hoy, prox.date) : null,
    diasDesdePartido: ultimo ? diffDias(ultimo.date, hoy) : null,
    proximosEntrenos,
    entrenosSinAsistencia,
    partidosSinDatos,
    ultimosResultados,
    ultimoTest,
    objetivosSemana: !!(wk && (wk.objetivos?.trim() || wk.contenidos?.trim())),
    modeloJuegoDefinido: !!['identidad', 'conceptos', 'sistemaOfensivo', 'sistemaDefensivo'].some((k) => modelo[k]?.trim()),
    numTareas: getTareas().length,
    cargaOtros,
    jugadoresSeguimiento,
  }
}

// Resumen de datos que cada asistente pone en su prompt: solo lo que ese
// profesional necesita, con nombres y cifras reales.
export function contextoAsistente(id, s) {
  const L = []
  const estadoLabel = (e) => DISPONIBILIDAD_ESTADOS.find((x) => x.id === e)?.label || e
  L.push(`- Plantilla: ${s.players.length} jugadores.`)
  if (s.proximoPartido) L.push(`- Próximo partido: ${s.proximoPartido.fecha} (${cuando(s.diasAlPartido)}) contra ${s.proximoPartido.rival || 'rival por confirmar'}, ${s.proximoPartido.competition || ''}.`)
  if (s.diasDesdePartido != null) L.push(`- Último partido hace ${s.diasDesdePartido} días.`)
  const noDisp = s.disponibilidades.filter((d) => d.estado !== 'disponible')
  if (noDisp.length) L.push(`- Disponibilidad: ${noDisp.map((d) => `${d.nombre} (${estadoLabel(d.estado)}${d.restriccion ? `: ${d.restriccion}` : ''})`).join('; ')}.`)

  if (id === 'fisico' || id === 'fisio') {
    if (s.ultimaFechaBienestar) L.push(`- Última respuesta de bienestar: ${s.ultimaFechaBienestar}, ${s.bienestarUltimaFecha.length} respuestas (escala 1 = mal, 5 = bien).`)
    s.riesgo.slice(0, 8).forEach((r) => L.push(`  - ${r.player.nombre}: ${r.flags.join(', ')}${r.score != null ? ` · bienestar ${r.score.toFixed(1)}/5` : ''}`))
    if (s.entrenosSinAsistencia.length) L.push(`- Entrenos recientes sin asistencia registrada: ${s.entrenosSinAsistencia.join(', ')}.`)
    L.push(`- Próximos entrenos: ${s.proximosEntrenos.map((e) => `${e.fecha} ${e.time || ''}`).join(', ') || 'ninguno en 7 días'}.`)
  }
  if (id === 'fisico') {
    const tests = getEvaluacionTests()
    const ses = getEvaluacionSesiones()
    tests.forEach((t) => {
      const filas = tablaEquipo(ses, t, s.players)
      if (filas.length) L.push(`- Test ${t.nombre} (${t.unidad}, ${t.mejor === 'menor' ? 'menos es mejor' : 'más es mejor'}): ${filas.map((f) => `${f.player.nombre} ${f.ultimo.valor}${f.delta != null ? ` (${f.delta > 0 ? '+' : ''}${f.delta})` : ''}`).join(', ')}.`)
    })
  }
  if (id === 'fisio') {
    s.lesionesActivas.forEach((l) => L.push(`- Lesión activa: ${s.players.find((p) => p.id === l.playerId)?.nombre || '?'} — ${[l.nombre, l.zona, l.lado && l.lado.toLowerCase(), l.tipo].filter(Boolean).join(', ')}, desde ${l.fechaLesion || '?'}${l.fechaAltaEstimada ? `, alta estimada ${l.fechaAltaEstimada}` : ''}.`))
    s.dolorRepetido.forEach((d) => L.push(`- Dolor repetido: ${d.nombre} en ${d.zona} (${d.veces} respuestas).`))
  }
  if (id === 'segundo') {
    L.push(`- Próximos entrenos: ${s.proximosEntrenos.map((e) => `${e.fecha} ${e.time || ''}${e.preparada ? ' (preparado)' : ' (sin preparar)'}`).join(', ') || 'ninguno'}.`)
    const modelo = getModeloJuego() || {}
    if (modelo.identidad?.trim()) L.push(`- Identidad de juego: ${modelo.identidad.trim()}`)
    if (modelo.conceptos?.trim()) L.push(`- Conceptos de juego: ${modelo.conceptos.trim()}`)
  }
  if (id === 'analista') {
    const npa = getPartidosNpa().filter((m) => esNuestroEquipo(m.equipo || ''))
    const t = summarize(npa)
    if (t.partidos) L.push(`- Temporada (partidos importados): ${t.partidos} PJ, ${t.victorias}V ${t.empates}E ${t.derrotas}D, ${t.goles} GF / ${t.encajados} GC.`)
    if (s.ultimosResultados.length) L.push(`- Últimos resultados (más reciente primero): ${s.ultimosResultados.join(' ')}.`)
    if (s.proximoPartido?.rival) {
      const rival = getOpponents().find((o) => o.name === s.proximoPartido.rival)
      const sc = rival?.scouting || {}
      const campos = [['Sistema', sc.sistemaJuego], ['Puntos fuertes', sc.puntosFuertes], ['Puntos débiles', sc.puntosDebiles], ['Jugadores clave', sc.jugadoresClave], ['ABP', sc.abp]].filter(([, v]) => v?.trim())
      L.push(campos.length ? `- Scouting guardado de ${rival.name}: ${campos.map(([k, v]) => `${k}: ${v.trim()}`).join(' | ')}` : `- No hay scouting guardado de ${s.proximoPartido.rival}.`)
    }
  }
  if (id === 'porteros') {
    s.players.filter((p) => p.posicion === 'Portero').forEach((p) => {
      const d = s.disponibilidades.find((x) => x.playerId === p.id)
      const obj = (p.objetivos || []).filter((o) => o.estado === 'en_curso').map((o) => o.texto)
      L.push(`- Portero ${p.nombre}: ${estadoLabel(d?.estado || 'disponible')}${obj.length ? `; objetivos: ${obj.join('; ')}` : '; sin objetivos individuales'}.`)
    })
  }
  if (id === 'metodologia') {
    const modelo = getModeloJuego() || {}
    ;[['Identidad', modelo.identidad], ['Conceptos', modelo.conceptos], ['Sistema ofensivo', modelo.sistemaOfensivo], ['Sistema defensivo', modelo.sistemaDefensivo]].forEach(([k, v]) => v?.trim() && L.push(`- ${k}: ${v.trim()}`))
    const conObj = s.players.filter((p) => (p.objetivos || []).some((o) => o.estado === 'en_curso')).length
    L.push(`- Jugadores con objetivo individual en curso: ${conObj} de ${s.players.length}.`)
    L.push(`- Tareas en la biblioteca: ${s.numTareas}.`)
  }
  return L.join('\n')
}
