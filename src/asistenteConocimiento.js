// Conocimiento del asistente sobre TODO Nexo: elige qué datos meter en la
// consulta según la pregunta (para que modelos pequeños como los de Ollama no
// se saturen), responde al momento preguntas de datos y prepara acciones
// grandes (semana, sesión) para que el entrenador las confirme.
import { getPartidosNpa, getMatches, getOpponents, getPlayers, getSesiones, getDiario, getOrganizacion, getInjuries, disponibilidadDe, getTareas, getPlaybookJugadas } from './db.js'
import { patronesGol, patronesOcasiones, quintetos, turnos, superioridades, faltas } from './futsalPro.js'
import { semaforoCarga, fichaRival } from './staffVirtual.js'
import { semanaEnUnClic, focoActual, repartoTemporada } from './utilidades.js'
import { ultimaVezContenidos } from './sesionesEngine.js'
import { listaMovimientos } from './movimientos.js'
import { getAsistencia, getMovimientosManuales, getBienestar } from './db.js'
import { getEventsInRange } from './eventsEngine.js'
import { addDays, toISODate } from './dateUtils.js'
import { normalize } from './searchIndex.js'
import { buscarTareas, conceptoPorId } from './tareasConocimiento.js'

const ult = (l, n) => l.slice(-n)
const top = (obj, n = 4) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${v}`).join(', ')

function datosBase() {
  const org = getOrganizacion()
  const hoy = toISODate(new Date())
  const players = getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo)
  const partidos = getPartidosNpa().sort((a, b) => (a.date < b.date ? -1 : 1))
  return { org, hoy, players, partidos }
}

export const TEMAS = [
  { id: 'goles', claves: ['gol', 'marcad', 'encaj', 'fase', 'tramo', 'patron'] },
  { id: 'ocasiones', claves: ['ocasion', 'tiro', 'zona', 'finaliz', 'conversion'] },
  { id: 'quintetos', claves: ['quintet', 'rotacion', 'turno', 'cambios', 'minutos juntos'] },
  { id: 'carga', claves: ['carga', 'cansad', 'fatiga', 'rpe', 'semana', 'microciclo', 'fisico'] },
  { id: 'disponibilidad', claves: ['disponib', 'lesion', 'baja', 'duda', 'convoc'] },
  { id: 'rival', claves: ['rival', 'scouting', 'proximo partido', 'contrario'] },
  { id: 'sesiones', claves: ['sesion', 'entreno', 'tarea', 'contenido', 'preparame', 'prepara'] },
  { id: 'superioridad', claves: ['5x4', '4x5', 'portero-jugador', 'portero jugador', 'superioridad', 'inferioridad'] },
  { id: 'faltas', claves: ['falta', 'tarjeta', 'amarilla'] },
  { id: 'minutos', claves: ['minuto', 'reparto', 'juega poco', 'pocos minutos'] },
  { id: 'diario', claves: ['diario', 'aprend', 'reflex'] },
]

export function temasDePregunta(texto) {
  const t = normalize(texto)
  const ids = TEMAS.filter((x) => x.claves.some((k) => t.includes(k))).map((x) => x.id)
  return ids.length ? ids : ['goles', 'disponibilidad', 'sesiones']
}

// Jugadores nombrados en un texto: primero por nombre completo; por el
// primer nombre solo si ningún otro jugador lo comparte.
export function jugadoresEnTexto(texto, players) {
  const t = normalize(texto)
  const completos = players.filter((p) => t.includes(normalize(p.nombre)))
  const cuenta = {}
  players.forEach((p) => { const pri = normalize(p.nombre).split(' ')[0]; cuenta[pri] = (cuenta[pri] || 0) + 1 })
  const porPrimero = players.filter((p) => {
    const pri = normalize(p.nombre).split(' ')[0]
    return !completos.includes(p) && pri.length >= 3 && cuenta[pri] === 1 && new RegExp(`\\b${pri}\\b`).test(t)
  })
  return [...completos, ...porPrimero]
}

export function jugadorEnTexto(texto, players) {
  return jugadoresEnTexto(texto, players)[0] || null
}

// Contexto compacto (≈2.500 caracteres) con lo relevante para la pregunta.
export function contextoAmplio(pregunta) {
  const { org, hoy, players, partidos } = datosBase()
  const temas = temasDePregunta(pregunta)
  const L = []
  const opp = getOpponents()
  const prox = getMatches().filter((m) => m.date >= hoy).sort((a, b) => a.date.localeCompare(b.date))[0]
  L.push(`- Equipo: ${[org.clubNombre, org.equipo].filter(Boolean).join(' · ')}. Plantilla: ${players.length} jugadores.`)
  if (prox) L.push(`- Próximo partido: ${prox.date} vs ${opp.find((o) => o.id === prox.opponentId)?.name || 'rival'}.`)
  const rec = ult(partidos, 5)
  if (rec.length) L.push(`- Últimos partidos: ${rec.map((m) => `${m.date} ${m.rivalName} ${m.teamGoals}-${m.rivalScore}`).join('; ')}.`)
  const foco = focoActual(getMatches(), getDiario())
  if (foco) L.push(`- Foco de la semana: ${foco}.`)
  const jug = jugadorEnTexto(pregunta, players)
  if (jug) {
    const x = partidos.map((m) => (m.players || []).find((pl) => normalize(pl.name) === normalize(jug.nombre))).filter(Boolean)
    const seg = x.reduce((a, p) => a + (p.seconds || 0), 0)
    L.push(`- ${jug.nombre} (${jug.posicion}): ${x.length} partidos, ${Math.round(seg / 60)}', ${x.reduce((a, p) => a + (p.goals || 0), 0)} goles, ${x.reduce((a, p) => a + (p.assists || 0), 0)} asist., estado ${disponibilidadDe(jug.id, getInjuries()).estado}. Objetivos: ${(jug.objetivos || []).filter((o) => o.estado !== 'conseguido').map((o) => o.texto).join('; ') || '—'}.`)
  }
  const ultimos5 = ult(partidos, 5)
  if (temas.includes('goles')) {
    const g = patronesGol(ultimos5)
    L.push(`- Goles últimos 5 partidos: a favor ${g.favor.total} (fases: ${top(g.favor.fases)}), en contra ${g.contra.total} (fases: ${top(g.contra.fases)}). Goles en contra por tramo 1ª ${g.contra.tramos[1].join('/')} · 2ª ${g.contra.tramos[2].join('/')} (0-5/5-10/10-15/15-20). En contra con el marcador: ganando ${g.contra.estados.ganando}, empate ${g.contra.estados.empate}, perdiendo ${g.contra.estados.perdiendo}.`)
  }
  if (temas.includes('ocasiones')) {
    const o = patronesOcasiones(partidos, players)
    L.push(`- Ocasiones por zona (temporada): ${Object.entries(o.porZona).map(([z, v]) => `${z} ${v.ocasiones} (${v.conversion}% gol)`).join('; ') || 'sin zonas'}. Más ocasiones: ${o.jugadores.slice(0, 4).map((x) => `${x.player.nombre} ${x.ocasiones}`).join(', ')}. Rival: ${o.contra.ocasiones} ocasiones.`)
  }
  if (temas.includes('quintetos')) {
    const q = quintetos(partidos).filter((x) => x.minutos >= 10)
    L.push(`- Quintetos (≥10'): ${q.slice(0, 4).map((x) => `${x.jugadores.join('/')} ${x.minutos}' ${x.masMenos >= 0 ? '+' : ''}${x.masMenos}`).join('; ') || 'sin rotaciones'}.`)
    const t = turnos(partidos, players).slice(0, 5)
    if (t.length) L.push(`- Turno medio en pista: ${t.map((x) => `${x.player.nombre} ${Math.round((x.mediaSeg || 0) / 60)}'`).join(', ')}.`)
  }
  if (temas.includes('carga')) {
    const movs = listaMovimientos({ asistencia: getAsistencia(), manuales: getMovimientosManuales(), matches: getMatches() })
    const s = semaforoCarga({ players, bienestar: getBienestar(), sesiones: getSesiones(), partidos, movs, hoy }).filter((f) => f.ratio != null).sort((a, b) => b.ratio - a.ratio)
    L.push(`- Carga (7 días vs media del mes): ${s.slice(0, 6).map((f) => `${f.player.nombre} ${f.ratio}×${f.otroEquipo ? ' (con otro equipo)' : ''}`).join(', ') || 'sin RPE'}.`)
    if (org.microciclo) L.push(`- Microciclo tipo: ${Object.entries(org.microciclo).map(([k, v]) => `${k} ${v.objetivo} RPE ${v.rpe}`).join('; ')}.`)
  }
  if (temas.includes('disponibilidad')) {
    const inj = getInjuries()
    const fuera = players.map((p) => ({ p, d: disponibilidadDe(p.id, inj) })).filter((x) => x.d.estado !== 'disponible')
    L.push(`- Incidencias: ${fuera.map((x) => `${x.p.nombre} (${x.d.estado}${x.d.restriccion ? `: ${x.d.restriccion}` : ''})`).join(', ') || 'ninguna'}.`)
  }
  if (temas.includes('rival') && prox) {
    const r = opp.find((o) => o.id === prox.opponentId)
    if (r) {
      const f = fichaRival(r, partidos)
      const sp = r.scoutingPro || {}
      L.push(`- Rival ${r.name}: precedentes ${f.balance.g}G ${f.balance.e}E ${f.balance.p}P (${f.balance.gf}-${f.balance.gc}). Sistema ${sp.sistema || r.scouting?.sistemaJuego || '—'}. Salida de presión: ${sp.salidaPresion || '—'}. ABP: ${sp.abpFavor || r.scouting?.abp || '—'}. Puntos débiles: ${r.scouting?.puntosDebiles || '—'}.`)
    }
  }
  if (temas.includes('sesiones')) {
    const u = ultimaVezContenidos(getSesiones().filter((s) => s.fecha), hoy).slice(0, 4)
    L.push(`- Contenidos menos trabajados: ${u.map((c) => `${c.label} (${c.dias == null ? 'nunca' : `hace ${c.dias} d`})`).join(', ')}. Biblioteca: ${getTareas().length} tareas.`)
  }
  if (temas.includes('superioridad')) {
    const s = superioridades(partidos)
    L.push(`- Superioridades (temporada): ${Object.entries(s.fases).map(([k, v]) => `${k} ${v.favor}-${v.contra}`).join(', ')}.`)
  }
  if (temas.includes('faltas')) {
    const f = faltas(partidos, players)
    L.push(`- Faltas: más por 40' ${f.porJugador.slice(0, 4).map((x) => `${x.player.nombre} ${x.por40}`).join(', ')}; minuto medio de la 5ª falta: 1ª ${f.minutoQuinta1 ?? '—'}', 2ª ${f.minutoQuinta2 ?? '—'}'.`)
  }
  if (temas.includes('minutos')) {
    const r = repartoTemporada({ players, partidos })
    L.push(`- Reparto de minutos: ${r.filas.map((f) => `${f.player.nombre} ${f.pct}%`).join(', ')}.`)
  }
  if (temas.includes('diario')) {
    L.push(`- Diario (últimas entradas): ${getDiario().slice(0, 4).map((e) => `${e.fecha} ${(e.pagina || e.dictado).slice(0, 90)}`).join(' | ') || '—'}.`)
  }
  const banco = contextoBanco(pregunta)
  if (banco) L.push(banco)
  return L.join('\n').slice(0, banco ? 5200 : 3200)
}

// Banco inteligente en la consulta: las tareas más relacionadas con la
// pregunta, con lo que provocan y sus límites, y la regla de trazabilidad.
const PIDE_TAREAS = /tarea|ejercicio|entren|trabajar|mejorar|sesion|como harias|que harias|progresion|variante|disenar/
function fichaCorta(x) {
  const a = x.analisis
  const e = a.extraccion
  const org = [e.enfrentamiento ? `${e.enfrentamiento.a}v${e.enfrentamiento.b}${e.comodines ? `+${e.comodines}c` : ''}` : null, e.porteros ? 'con porteros' : null, e.espacio ? `${e.espacio.largo}x${e.espacio.ancho}` : null].filter(Boolean).join(' ')
  return `- [${x.tarea.id}] «${x.tarea.nombre}» (${org || 'organización no consta'}; ${a.metodologia.tipo}; parecido al partido ${a.metodologia.transferencia.toLowerCase()}; físico ${a.fisico.nivel}). Provoca: ${a.provocados.slice(0, 4).map((id) => conceptoPorId(id)?.label.toLowerCase()).join(', ') || '—'}.${a.evaluacion.riesgos[0] ? ` Ojo: ${a.evaluacion.riesgos[0]}` : ''}`
}

export function contextoBanco(pregunta) {
  if (!PIDE_TAREAS.test(normalize(pregunta))) return ''
  const r = buscarTareas(getTareas(), pregunta, { max: 5 })
  if (!r.length) return '- Banco de tareas: no hay tareas que encajen con la pregunta.'
  return ['- Tareas de TU banco que más encajan (analizadas desde sus reglas):', ...r.map(fichaCorta),
    '- Al recomendar: di si SELECCIONAS una tarea del banco tal cual, la ADAPTAS (explica qué cambias y qué efecto tiene) o CREAS una nueva (cita en qué tareas [id] te basas). No inventes datos que no constan.'].join('\n')
}

// Respuestas inmediatas (sin IA) a preguntas de datos frecuentes.
export function respuestaDatos(texto) {
  const t = normalize(texto)
  const { hoy, players, partidos } = datosBase()
  const nMatch = t.match(/ultimos?\s+(\d+)/)
  const n = nMatch ? Number(nMatch[1]) : 5
  if (/como nos (han )?marcado|goles en contra|como encajamos|nos marcan/.test(t)) {
    const ps = ult(partidos, n)
    if (!ps.length) return 'No hay partidos importados de Quinteto.'
    const g = patronesGol(ps).contra
    return [`Goles en contra en los últimos ${ps.length} partidos: ${g.total}.`, `- Por fase: ${top(g.fases, 6) || 'sin fase anotada'}.`, `- Por tramo (0-5/5-10/10-15/15-20): 1ª ${g.tramos[1].join('/')} · 2ª ${g.tramos[2].join('/')}.`, `- Con el marcador: ganando ${g.estados.ganando}, empate ${g.estados.empate}, perdiendo ${g.estados.perdiendo}.`, `- Más veces en pista al encajar: ${top(g.enPista, 5) || '—'}.`].join('\n')
  }
  if (/como marcamos|goles a favor|como hacemos (los )?goles/.test(t)) {
    const ps = ult(partidos, n)
    if (!ps.length) return 'No hay partidos importados de Quinteto.'
    const g = patronesGol(ps).favor
    return [`Goles a favor en los últimos ${ps.length} partidos: ${g.total}.`, `- Por fase: ${top(g.fases, 6) || 'sin fase anotada'}.`, `- Por tramo: 1ª ${g.tramos[1].join('/')} · 2ª ${g.tramos[2].join('/')}.`, `- Goleadores: ${top(g.autores, 5) || '—'}.`].join('\n')
  }
  if (/(mas|mejor(es)?) quintet|que quintet/.test(t)) {
    const q = quintetos(partidos).filter((x) => x.minutos >= 10).sort((a, b) => b.por40 - a.por40)
    return q.length ? ['Quintetos con más de 10\' juntos, por +/− por 40\':', ...q.slice(0, 5).map((x) => `- ${x.jugadores.join(', ')}: ${x.minutos}', ${x.masMenos >= 0 ? '+' : ''}${x.masMenos} (${x.por40} por 40')`)].join('\n') : 'Hacen falta las rotaciones de Quinteto para calcular los quintetos.'
  }
  if (/(que|cuales) (tareas|ejercicios)|tareas para|ejercicios para|como entrenarias|como trabajarias|como mejorar/.test(t)) {
    const r = buscarTareas(getTareas(), texto, { max: 5 })
    if (!r.length) return getTareas().length ? 'No encuentro tareas de tu banco que trabajen eso. Prueba con otras palabras o mira Tareas → Banco inteligente → Carencias.' : 'Tu banco de tareas está vacío: impórtalo en Herramientas → Importar documentación.'
    return ['De tu banco, las que mejor encajan (Tareas → Banco inteligente para ver la ficha completa):',
      ...r.map((x) => `- ${x.tarea.nombre}: ${x.razones.slice(0, 2).join('; ') || 'relacionada'}. ${x.analisis.metodologia.tipo}, parecido al partido ${x.analisis.metodologia.transferencia.toLowerCase()}.${x.analisis.variantes[0] ? ` Variante: ${x.analisis.variantes[0].cambio.toLowerCase()} (${x.analisis.variantes[0].efecto.toLowerCase()})` : ''}`),
    ].join('\n')
  }
  if (/quien va (mas )?cargad|carga de la semana|mas carga/.test(t)) {
    const movs = listaMovimientos({ asistencia: getAsistencia(), manuales: getMovimientosManuales(), matches: getMatches() })
    const s = semaforoCarga({ players, bienestar: getBienestar(), sesiones: getSesiones(), partidos, movs, hoy }).filter((f) => f.ratio != null).sort((a, b) => b.ratio - a.ratio)
    return s.length ? ['Carga de los últimos 7 días frente a su media del mes:', ...s.slice(0, 8).map((f) => `- ${f.player.nombre}: ${f.ratio}×${f.otroEquipo ? ` (incluye ${f.otroEquipo} día(s) con otro equipo)` : ''}`)].join('\n') : 'No hay RPE registrado para calcular la carga.'
  }
  return null
}

// «Prepárame la semana (con menos carga para X)»: propuesta confirmable.
export function propuestaSemana(texto) {
  const { players } = datosBase()
  const t = normalize(texto)
  const m = t.match(/(menos carga|descanso|cuidar|dosificar)(.*)$/)
  let menos = m ? jugadoresEnTexto(m[2], players) : []
  // «menos carga para los más cargados»: los de carga alta en el semáforo
  if (m && !menos.length && /cargad/.test(m[2])) {
    const movs = listaMovimientos({ asistencia: getAsistencia(), manuales: getMovimientosManuales(), matches: getMatches() })
    menos = semaforoCarga({ players, bienestar: getBienestar(), sesiones: getSesiones(), partidos: getPartidosNpa(), movs, hoy: toISODate(new Date()) }).filter((f) => f.nivel === 'alto' || f.nivel === 'muy_alto').map((f) => f.player)
  }
  const hoyD = new Date()
  hoyD.setHours(0, 0, 0, 0)
  const ev = getEventsInRange(hoyD, addDays(hoyD, 7))
  const entrenos = Object.entries(ev).flatMap(([iso, d]) => d.trainings.filter((x) => !x.cancelled).map((x) => ({ fecha: iso, hora: x.time })))
  const foco = focoActual(getMatches(), getDiario())
  const dias = semanaEnUnClic({ entrenos, fechasPartido: getMatches().map((m) => m.date), sesiones: getSesiones(), tareas: getTareas(), foco, disponibles: players.length - menos.length })
  if (!dias.length) return { texto: 'No hay entrenos sin sesión en los próximos 7 días (o falta la biblioteca de tareas).', acciones: [] }
  const nota = menos.length ? `Menos carga: ${menos.map((p) => p.nombre).join(', ')} (volumen reducido o compensatorio).` : ''
  const L = [`Propuesta para ${dias.length} entreno${dias.length === 1 ? '' : 's'}${foco ? ` con el foco «${foco}»` : ''}:`]
  dias.forEach((d) => L.push(`- ${d.fecha}${d.hora ? ` ${d.hora}` : ''} · ${d.faseLabel}: ${d.tareas.map((x) => x.nombre).join(', ')}`))
  if (nota) L.push('', nota)
  L.push('', 'Si te encaja, confírmala y se crean como sesiones planificadas (las puedes retocar después).')
  return { texto: L.join('\n'), acciones: [{ tipo: 'crear_sesiones', dias: dias.map((d) => ({ fecha: d.fecha, hora: d.hora, fase: d.fase, faseLabel: d.faseLabel, tareas: d.tareas.map((x) => x.id) })), foco, gestionCargas: nota }] }
}

export function jugadasPorNombre(nombres = []) {
  const j = getPlaybookJugadas()
  return nombres.map((n) => j.find((x) => normalize(x.nombre) === normalize(n))).filter(Boolean)
}
