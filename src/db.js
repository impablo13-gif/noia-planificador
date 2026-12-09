// Persistencia local: localStorage para datos estructurados, IndexedDB para archivos binarios
// (fotos, escudos, PDFs de sesiones/informes). No hay servidor: todo vive en este navegador.

import { toISODate } from './dateUtils.js'
import { TESTS_POR_DEFECTO } from './evaluaciones.js'
import { EQUIPOS_CLUB_POR_DEFECTO } from './movimientos.js'
import { prefijoEspacio } from './espacios.js'

const KEYS = {
  seeded: 'noia-plan:seeded',
  trainingRule: 'noia-plan:trainingRule',
  preseasonTrainings: 'noia-plan:preseasonTrainings',
  trainingOverrides: 'noia-plan:trainingOverrides',
  matches: 'noia-plan:matches',
  opponents: 'noia-plan:opponents',
  players: 'noia-plan:players',
  agendaClub: 'noia-plan:agendaClub',
  agendaPersonal: 'noia-plan:agendaPersonal',
  clubCrestFileId: 'noia-plan:clubCrestFileId',
  injuries: 'noia-plan:injuries',
  partidosNpa: 'noia-plan:partidosNpa',
  npaPlayerAliases: 'noia-plan:npaPlayerAliases',
  npaEquipoAliases: 'noia-plan:npaEquipoAliases',
  bienestar: 'noia-plan:bienestar',
  bienestarAliases: 'noia-plan:bienestarAliases',
  asistencia: 'noia-plan:asistencia',
  weeklyGoals: 'noia-plan:weeklyGoals',
  analisisProyectos: 'noia-plan:analisisProyectos',
  analisisEventos: 'noia-plan:analisisEventos',
  modeloJuego: 'noia-plan:modeloJuego',
  conceptosCatalogo: 'noia-plan:conceptosCatalogo',
  playbookCarpetas: 'noia-plan:playbookCarpetas',
  playbookJugadas: 'noia-plan:playbookJugadas',
  tareas: 'noia-plan:tareas',
  mercadoJugadores: 'noia-plan:mercadoJugadores',
  organizacion: 'noia-plan:organizacion',
  disponibilidad: 'noia-plan:disponibilidad',
  actividad: 'noia-plan:actividad',
  pizarraAcciones: 'noia-plan:pizarraAcciones',
  generadorFavoritos: 'noia-plan:generadorFavoritos',
  evaluacionTests: 'noia-plan:evaluacionTests',
  evaluacionSesiones: 'noia-plan:evaluacionSesiones',
  sesiones: 'noia-plan:sesiones',
  jugadoresExternos: 'noia-plan:jugadoresExternos',
  movimientos: 'noia-plan:movimientos',
  documentos: 'noia-plan:documentos',
  pendientes: 'noia-plan:pendientes',
  notas: 'noia-plan:notas',
  avisosOcultos: 'noia-plan:avisosOcultos',
  memoria: 'noia-plan:memoria',
  automatizaciones: 'noia-plan:automatizaciones',
  analisisAtalaya: 'noia-plan:analisisAtalaya',
  proyectos: 'noia-plan:proyectos',
  seleccion: 'noia-plan:seleccion',
  informesGuardados: 'noia-plan:informesGuardados',
  informeGrupal: 'noia-plan:informeGrupal',
  diario: 'noia-plan:diario',
  material: 'noia-plan:material',
  gastos: 'noia-plan:gastos',
  videoInicios: 'noia-plan:videoInicios',
  prepFisica: 'noia-plan:prepFisica',
  segundo: 'noia-plan:segundo',
  planSemanal: 'noia-plan:planSemanal',
}

// Perfiles por equipo: fuera del equipo principal, cada clave lleva el
// prefijo de su espacio (los datos del principal no se mueven).
{
  const pref = typeof localStorage !== 'undefined' ? prefijoEspacio() : ''
  if (pref) Object.keys(KEYS).forEach((k) => { KEYS[k] = pref + KEYS[k] })
}

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

let avisoLlenoMostrado = false

// AUD-007: si el almacenamiento del navegador está lleno, el guardado ya no
// falla en silencio: se avisa (una vez por sesión) y se relanza el error para
// que nadie dé por guardado lo que no lo está.
function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    const lleno = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014)
    if (lleno && !avisoLlenoMostrado && typeof window !== 'undefined') {
      avisoLlenoMostrado = true
      window.alert('No se ha podido guardar: el almacenamiento de este navegador está lleno. Haz una copia de seguridad (barra lateral) y libera espacio borrando archivos grandes que ya no necesites.')
    }
    throw e
  }
  if (key !== KEYS.actividad) registrarActividad(key)
}

export function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

// ---------- Semilla inicial (una sola vez) ----------

export function isSeeded() {
  return localStorage.getItem(KEYS.seeded) === '1'
}

export function markSeeded() {
  localStorage.setItem(KEYS.seeded, '1')
}

// ---------- Regla de entreno recurrente ----------

const DEFAULT_TRAINING_RULE = { daysOfWeek: [1, 2, 4], time: '19:00', fromDate: '2026-09-14' }

export function getTrainingRule() {
  return readJSON(KEYS.trainingRule, DEFAULT_TRAINING_RULE)
}

export function saveTrainingRule(rule) {
  writeJSON(KEYS.trainingRule, rule)
}

// ---------- Entrenos de pretemporada (semilla) ----------

export function getPreseasonTrainings() {
  return readJSON(KEYS.preseasonTrainings, [])
}

export function savePreseasonTrainings(list) {
  writeJSON(KEYS.preseasonTrainings, list)
}

export function addPreseasonTraining(training) {
  const next = [...getPreseasonTrainings(), { id: uid(), status: 'pendiente', ...training }]
  savePreseasonTrainings(next)
  return next
}

export function updatePreseasonTraining(id, patch) {
  const next = getPreseasonTrainings().map((t) => (t.id === id ? { ...t, ...patch } : t))
  savePreseasonTrainings(next)
  return next
}

export function removePreseasonTraining(id) {
  const next = getPreseasonTrainings().filter((t) => t.id !== id)
  savePreseasonTrainings(next)
  return next
}

// ---------- Excepciones sobre la regla recurrente (temporada regular) ----------

export function getTrainingOverrides() {
  return readJSON(KEYS.trainingOverrides, {})
}

export function saveTrainingOverride(date, patch) {
  const overrides = getTrainingOverrides()
  const next = { ...overrides, [date]: { ...(overrides[date] || {}), ...patch } }
  writeJSON(KEYS.trainingOverrides, next)
  return next
}

export function removeTrainingOverride(date) {
  const overrides = getTrainingOverrides()
  const next = { ...overrides }
  delete next[date]
  writeJSON(KEYS.trainingOverrides, next)
  return next
}

// ---------- Partidos ----------

export function getMatches() {
  return readJSON(KEYS.matches, [])
}

export function saveMatches(list) {
  writeJSON(KEYS.matches, list)
}

export function addMatch(match) {
  const next = [...getMatches(), { id: uid(), status: 'pendiente', ...match }]
  saveMatches(next)
  return next
}

export function updateMatch(id, patch) {
  const next = getMatches().map((m) => (m.id === id ? { ...m, ...patch } : m))
  saveMatches(next)
  return next
}

export function removeMatch(id) {
  const next = getMatches().filter((m) => m.id !== id)
  saveMatches(next)
  return next
}

// ---------- Rivales ----------

export function getOpponents() {
  return readJSON(KEYS.opponents, [])
}

export function saveOpponents(list) {
  writeJSON(KEYS.opponents, list)
}

export function updateOpponent(id, patch) {
  const next = getOpponents().map((o) => (o.id === id ? { ...o, ...patch } : o))
  saveOpponents(next)
  return next
}

const EMPTY_SCOUTING = {
  resumen: '', sistemaJuego: '', jugadoresClave: '', puntosFuertes: '',
  puntosDebiles: '', abp: '', notasLibres: '', highlights: [],
}

export function addOpponent(opponent) {
  const next = [...getOpponents(), { id: uid(), shieldFileId: null, scouting: { ...EMPTY_SCOUTING }, ...opponent }]
  saveOpponents(next)
  return next
}

export function removeOpponent(id) {
  const next = getOpponents().filter((o) => o.id !== id)
  saveOpponents(next)
  return next
}

// ---------- Plantilla ----------

export const PUESTOS = ['Portero', 'Cierre', 'Ala', 'Pívot', 'Ala-Cierre', 'Ala-Pívot']
export const LATERALIDADES = ['Diestro', 'Zurdo', 'Ambidiestro']

// Los 5 ejes del propio modelo de desarrollo del jugador del club (ver
// assistantPrompt.md) — el radar de cada jugador usa esta escala, no
// atributos genéricos de videojuego, para que hable el mismo idioma que el
// resto de la app.
export const CUALIDADES_EJES = [
  { key: 'tecnica', label: 'Técnica' },
  { key: 'tactica', label: 'Táctica' },
  { key: 'fisico', label: 'Físico' },
  { key: 'habitos', label: 'Hábitos' },
  { key: 'emociones', label: 'Emociones' },
]

export function getPlayers() {
  return readJSON(KEYS.players, [])
}

export function savePlayers(list) {
  writeJSON(KEYS.players, list)
}

const EMPTY_STATS = { partidos: 0, goles: 0, asistencias: 0, amarillas: 0, rojas: 0, minutos: 0, cargaFisica: 0 }

export function addPlayer(player) {
  const next = [...getPlayers(), { id: uid(), stats: { ...EMPTY_STATS }, ...player }]
  savePlayers(next)
  return next
}

export function updatePlayer(id, patch) {
  const next = getPlayers().map((p) => (p.id === id ? { ...p, ...patch, stats: { ...p.stats, ...(patch.stats || {}) } } : p))
  savePlayers(next)
  return next
}

// AUD-006: al borrar un jugador se limpian también sus datos en el resto de
// almacenes (asistencia, bienestar, lesiones, disponibilidad, convocatorias,
// movimientos, alias) y sus archivos. Las estadísticas de partidos importados
// se conservan: son el acta histórica del partido y van por nombre.
export function removePlayer(id) {
  const player = getPlayers().find((p) => p.id === id)
  const next = getPlayers().filter((p) => p.id !== id)
  savePlayers(next)

  const asistencia = getAsistencia()
  let cambio = false
  Object.values(asistencia).forEach((dia) => {
    if (dia?.estados && id in dia.estados) {
      delete dia.estados[id]
      cambio = true
    }
  })
  if (cambio) writeJSON(KEYS.asistencia, asistencia)

  const bienestar = readJSON(KEYS.bienestar, [])
  if (bienestar.some((e) => e.playerId === id)) writeJSON(KEYS.bienestar, bienestar.filter((e) => e.playerId !== id))
  const injuries = readJSON(KEYS.injuries, [])
  if (injuries.some((i) => i.playerId === id)) writeJSON(KEYS.injuries, injuries.filter((i) => i.playerId !== id))
  const disp = readJSON(KEYS.disponibilidad, {})
  if (id in disp) {
    delete disp[id]
    writeJSON(KEYS.disponibilidad, disp)
  }
  const movs = readJSON(KEYS.movimientos, [])
  if (movs.some((m) => m.playerId === id)) writeJSON(KEYS.movimientos, movs.filter((m) => m.playerId !== id))
  const matches = readJSON(KEYS.matches, [])
  if (matches.some((m) => m.convocatoria?.jugadores?.includes(id))) {
    writeJSON(KEYS.matches, matches.map((m) => (m.convocatoria?.jugadores?.includes(id)
      ? { ...m, convocatoria: { ...m.convocatoria, jugadores: m.convocatoria.jugadores.filter((x) => x !== id), inicial: (m.convocatoria.inicial || []).filter((x) => x !== id) } }
      : m)))
  }
  ;[KEYS.npaPlayerAliases, KEYS.bienestarAliases].forEach((k) => {
    const alias = readJSON(k, {})
    const limpio = Object.fromEntries(Object.entries(alias).filter(([, v]) => v !== id))
    if (Object.keys(limpio).length !== Object.keys(alias).length) writeJSON(k, limpio)
  })
  ;[player?.fotoFileId, player?.fichaFederativaFileId].filter(Boolean).forEach((fileId) => {
    deleteFile(fileId).catch(() => {})
  })
  return next
}

// ---------- Conceptos de juego (dominio individual por jugador) ----------

// Catálogo compartido por toda la plantilla — cada jugador tiene su propio
// estado sobre cada concepto (no adquirido / en progreso / dominado), pero
// la lista de conceptos en sí es una sola, común al equipo.
export function getConceptosCatalogo() {
  return readJSON(KEYS.conceptosCatalogo, [])
}

export function addConceptoCatalogo(nombre) {
  const next = [...getConceptosCatalogo(), { id: uid(), nombre }]
  writeJSON(KEYS.conceptosCatalogo, next)
  return next
}

export function removeConceptoCatalogo(id) {
  const next = getConceptosCatalogo().filter((c) => c.id !== id)
  writeJSON(KEYS.conceptosCatalogo, next)
  return next
}

// 'no' | 'progreso' | 'dominado' — ausencia en player.conceptos equivale a 'no'.
export function setPlayerConcepto(playerId, conceptoId, estado) {
  const player = getPlayers().find((p) => p.id === playerId)
  const conceptos = { ...(player?.conceptos || {}), [conceptoId]: estado }
  return updatePlayer(playerId, { conceptos })
}

// ---------- Agendas (club y personal, independientes) ----------

// La agenda antigua (club y recordatorios) es ahora una vista del centro de
// tareas (`pendientes`) filtrada por etiqueta: las pantallas que la usaban
// siguen funcionando y todo aparece también en Mi Nexo.
// Mueve al centro de tareas lo que haya en la agenda antigua y la vacía. Sin
// marca de «ya migrado»: así también entra lo que traiga una copia de
// seguridad anterior al restaurarla.
function migrarAgendas() {
  const hayLegado = [KEYS.agendaClub, KEYS.agendaPersonal].some((k) => readJSON(k, []).length > 0)
  if (!hayLegado) return
  const actuales = readJSON(KEYS.pendientes, [])
  const nuevas = []
  ;[[KEYS.agendaClub, 'club'], [KEYS.agendaPersonal, 'personal']].forEach(([k, etiqueta]) => {
    readJSON(k, []).forEach((t) => {
      if (actuales.some((x) => x.id === t.id)) return
      nuevas.push({ id: t.id, titulo: t.text, notas: '', estado: t.done ? 'hecha' : 'pendiente', prioridad: 'media', fecha: t.dueDate || '', etiquetas: [etiqueta], relacion: null, subtareas: [], origen: 'agenda', creado: new Date().toISOString() })
    })
  })
  if (nuevas.length) localStorage.setItem(KEYS.pendientes, JSON.stringify([...nuevas, ...actuales]))
  localStorage.setItem(KEYS.agendaClub, '[]')
  localStorage.setItem(KEYS.agendaPersonal, '[]')
}

function makeAgendaApi(etiqueta) {
  const listar = () => {
    migrarAgendas()
    return readJSON(KEYS.pendientes, []).filter((t) => (t.etiquetas || []).includes(etiqueta)).map((t) => ({ id: t.id, text: t.titulo, done: t.estado === 'hecha', dueDate: t.fecha || null }))
  }
  return {
    get: listar,
    add: (text, dueDate) => {
      addPendiente({ titulo: text, fecha: dueDate || '', etiquetas: [etiqueta] })
      return listar()
    },
    toggle: (id) => {
      const t = getPendientes().find((x) => x.id === id)
      if (t) updatePendiente(id, { estado: t.estado === 'hecha' ? 'pendiente' : 'hecha' })
      return listar()
    },
    remove: (id) => {
      removePendiente(id)
      return listar()
    },
  }
}

export const agendaClub = makeAgendaApi('club')
export const agendaPersonal = makeAgendaApi('personal')

// ---------- Lesiones ----------

export function getInjuries() {
  return readJSON(KEYS.injuries, [])
}

export function saveInjuries(list) {
  writeJSON(KEYS.injuries, list)
}

export function addInjury(injury) {
  const next = [...getInjuries(), { id: uid(), estado: 'Activa', ...injury }]
  saveInjuries(next)
  return next
}

export function updateInjury(id, patch) {
  const next = getInjuries().map((i) => (i.id === id ? { ...i, ...patch } : i))
  saveInjuries(next)
  return next
}

export function removeInjury(id) {
  const next = getInjuries().filter((i) => i.id !== id)
  saveInjuries(next)
  return next
}

// ---------- Partidos importados de Quinteto (relojes/rotaciones) ----------

export function getPartidosNpa() {
  return readJSON(KEYS.partidosNpa, [])
}

export function savePartidosNpa(list) {
  writeJSON(KEYS.partidosNpa, list)
}

// Upsert por id (clave estable derivada de equipo+fecha del propio export de
// Quinteto) para que reimportar el mismo archivo no duplique partidos.
export function upsertPartidosNpa(nuevos) {
  const current = getPartidosNpa()
  const byId = new Map(current.map((m) => [m.id, m]))
  let added = 0
  let updated = 0
  nuevos.forEach((m) => {
    if (byId.has(m.id)) { if (byId.get(m.id).editado) return; updated++ } // lo corregido a mano no se pisa al resubir
    else added++
    byId.set(m.id, m)
  })
  savePartidosNpa([...byId.values()])
  return { added, updated }
}

export function removePartidoNpa(id) {
  const next = getPartidosNpa().filter((m) => m.id !== id)
  savePartidosNpa(next)
  return next
}

// Corrige a mano un dato de un jugador en un partido concreto ya importado
// de Quinteto (por si el dato llegó mal, o Pablo quiere ajustarlo) — solo
// tiene sentido sobre un partido concreto, nunca sobre un agregado de varios.
export function updatePartidoNpaPlayer(matchId, playerName, patch) {
  const next = getPartidosNpa().map((m) => {
    if (m.id !== matchId) return m
    const players = (m.players || []).map((p) => (p.name === playerName ? { ...p, ...patch } : p))
    return { ...m, editado: true, players }
  })
  savePartidosNpa(next)
  return next
}

// Corrige a mano campos propios del partido (resultado final…), no de un
// jugador — mismo criterio: solo tiene sentido sobre un partido concreto.
export function updatePartidoNpa(matchId, patch) {
  const next = getPartidosNpa().map((m) => (m.id === matchId ? { ...m, editado: true, ...patch } : m))
  savePartidosNpa(next)
  return next
}

// Añade a mano un jugador a un partido ya importado (por si Quinteto no lo
// trajo — un despiste al pasar lista, un jugador citado a última hora…), con
// sus datos a cero para ir corrigiéndolos desde la propia tabla editable.
export function addPartidoNpaPlayer(matchId, playerName) {
  const next = getPartidosNpa().map((m) => {
    if (m.id !== matchId) return m
    if ((m.players || []).some((p) => p.name === playerName)) return m
    const empty = { name: playerName, goals: 0, assists: 0, shotsOn: 0, shotsOff: 0, shotsPost: 0, saves: 0, fouls: 0, yellow: 0, red: 0, turnovers: 0, recoveries: 0, seconds: 0 }
    return { ...m, editado: true, players: [...(m.players || []), empty] }
  })
  savePartidosNpa(next)
  return next
}

// Quita del partido a un jugador añadido por error (el mismo criterio: solo
// tiene sentido corregir un partido concreto, no un agregado de varios).
export function removePartidoNpaPlayer(matchId, playerName) {
  const next = getPartidosNpa().map((m) => {
    if (m.id !== matchId) return m
    return { ...m, editado: true, players: (m.players || []).filter((p) => p.name !== playerName) }
  })
  savePartidosNpa(next)
  return next
}

// Corrige a mano la fase (u otro campo) de un gol ya importado -- Quinteto
// etiqueta la fase en directo y a veces se equivoca o se queda "Sin
// especificar"; solo tiene sentido sobre un partido concreto.
export function updatePartidoGoalEvent(matchId, eventId, patch) {
  const next = getPartidosNpa().map((m) => {
    if (m.id !== matchId) return m
    const goalEvents = (m.goalEvents || []).map((ev) => (ev.id === eventId ? { ...ev, ...patch } : ev))
    return { ...m, editado: true, goalEvents }
  })
  savePartidosNpa(next)
  return next
}

// Añade a mano un gol que Quinteto no registró (fallo de conexión durante
// el partido, gol en propia que se les pasó…), con la fase que se indique;
// autor y jugadores en pista se pueden completar luego editando el evento.
export function addPartidoGoalEvent(matchId, { type, phase }) {
  const next = getPartidosNpa().map((m) => {
    if (m.id !== matchId) return m
    const event = { id: uid(), type, phase, authorName: '', onCourt: [] }
    return { ...m, editado: true, goalEvents: [...(m.goalEvents || []), event] }
  })
  savePartidosNpa(next)
  return next
}

// Quita un gol añadido por error o duplicado por la sincronización.
export function removePartidoGoalEvent(matchId, eventId) {
  const next = getPartidosNpa().map((m) => {
    if (m.id !== matchId) return m
    return { ...m, editado: true, goalEvents: (m.goalEvents || []).filter((ev) => ev.id !== eventId) }
  })
  savePartidosNpa(next)
  return next
}

// Alias nombre-de-NPA-Stats → jugador y equipo-de-NPA-Stats → equipo de la
// Plantilla: el nombre/equipo que Pablo escribe en Quinteto casi nunca
// coincide letra por letra con la Plantilla (motes, acentos, "NOIA PORTUS
// APOSTOLI" contra "Juvenil División de Honor"…), así que una vez que los
// empareja a mano en el aviso de revisión al subir un informe, queda
// recordado para siempre y las siguientes subidas no vuelven a preguntar.
export function getNpaPlayerAliases() {
  return readJSON(KEYS.npaPlayerAliases, {})
}

export function setNpaPlayerAlias(key, playerId) {
  const aliases = getNpaPlayerAliases()
  aliases[key] = playerId
  writeJSON(KEYS.npaPlayerAliases, aliases)
}

export function getNpaEquipoAliases() {
  return readJSON(KEYS.npaEquipoAliases, {})
}

export function setNpaEquipoAlias(npaEquipo, rosterEquipo) {
  const aliases = getNpaEquipoAliases()
  aliases[npaEquipo] = rosterEquipo
  writeJSON(KEYS.npaEquipoAliases, aliases)
}

// ---------- Bienestar / RPE diario (cuestionario Google Forms) ----------

export function getBienestar() {
  return readJSON(KEYS.bienestar, [])
}

export function saveBienestar(list) {
  writeJSON(KEYS.bienestar, list)
}

// Upsert por jugador+fecha: si el mismo jugador vuelve a responder el mismo
// día (o se reimporta el mismo CSV), la entrada más reciente sustituye a la
// anterior en vez de duplicarla.
export function upsertBienestar(nuevos) {
  const current = getBienestar()
  const byId = new Map(current.map((e) => [e.id, e]))
  let added = 0
  let updated = 0
  nuevos.forEach((e) => {
    if (byId.has(e.id)) updated++
    else added++
    byId.set(e.id, e)
  })
  saveBienestar([...byId.values()])
  return { added, updated }
}

// Borra por completo la respuesta de un jugador en una fecha (RPE y
// Wellness a la vez, al ser la misma entrada) — para quitar una respuesta
// duplicada, de prueba, o puesta en el día equivocado.
export function removeBienestarEntry(id) {
  const next = getBienestar().filter((e) => e.id !== id)
  saveBienestar(next)
  return next
}

// Alias nombre-del-cuestionario → jugador: una vez que un nombre se empareja
// (automáticamente o a mano, tras confirmarlo Pablo), se recuerda para
// siempre, así las siguientes sincronizaciones no tienen que volver a
// adivinarlo aunque el nombre de la hoja no se parezca al de la plantilla.
export function getBienestarAliases() {
  return readJSON(KEYS.bienestarAliases, {})
}

export function setBienestarAlias(key, playerId) {
  const aliases = getBienestarAliases()
  aliases[key] = playerId
  writeJSON(KEYS.bienestarAliases, aliases)
  return aliases
}

// ---------- Asistencia a entrenos/partidos ----------
// Quién estuvo presente cada día — permite distinguir, en el bienestar, entre
// "no respondió" y "no entrenó con este equipo ese día" (bienestarSync /
// SessionRpePanel la usan para no pedir RPE a quien no estuvo). Cada jugador
// tiene un estado, no solo presente/ausente — un "Falta" y un "Lesión" son
// ambos ausencias, pero de naturaleza distinta, y un "Filial"/"1º Equipo"
// simplemente entrenó ese día con otro equipo, no faltó.

// Dos variantes de lesión porque no es lo mismo para la carga del grupo: un
// lesionado que viene y hace trabajo aparte cuenta como presente en la
// pista (aunque no entrene con el grupo), uno que no viene es una ausencia
// más — de ahí que sean dos estados distintos, no uno con una nota aparte.
//
// `kinds` dice en qué tipo de jornada tiene sentido ese estado — la mayoría
// vale para entreno y partido por igual, pero "No convocado" (el jugador
// entrenó toda la semana con normalidad, simplemente no entra en la
// convocatoria) solo es un concepto de día de partido, y "Juvenil B" (ese
// día entrena con el otro equipo juvenil del club) solo tiene sentido en un
// entreno. `estadosParaKind` filtra por esto en el selector; la lista
// completa (`ASISTENCIA_ESTADOS`) se sigue usando para resolver el color o
// la etiqueta de un estado ya guardado, sea cual sea su jornada.
export const ASISTENCIA_ESTADOS = [
  { id: 'presente', label: 'Presente', color: 'var(--success-600)', bg: 'var(--success-100)', kinds: ['entreno', 'partido'] },
  { id: 'lesion_presente', label: 'Lesión (en pista)', color: 'var(--warn-600)', bg: 'var(--warn-100)', kinds: ['entreno', 'partido'] },
  { id: 'lesion_ausente', label: 'Lesión (ausente)', color: 'var(--danger-600)', bg: 'var(--danger-100)', kinds: ['entreno', 'partido'] },
  { id: 'filial', label: 'Filial', color: 'var(--blue-600)', bg: 'var(--blue-100)', kinds: ['entreno', 'partido'] },
  { id: 'primer_equipo', label: '1º Equipo', color: 'var(--accent-700)', bg: 'var(--accent-100)', kinds: ['entreno', 'partido'] },
  { id: 'juvenil_b', label: 'Juvenil B', color: 'var(--gold-600)', bg: 'var(--gold-100)', kinds: ['entreno'] },
  { id: 'no_convocado', label: 'No convocado', color: 'var(--violet-600)', bg: 'var(--violet-100)', kinds: ['partido'] },
  { id: 'falta', label: 'Falta', color: 'var(--ink-500)', bg: 'var(--gray-100)', kinds: ['entreno', 'partido'] },
]

// Estados que tiene sentido poder ELEGIR para una jornada de este tipo —
// 'entreno' o 'partido'. Sin `kind` (compatibilidad, o un sitio que no lo
// sepa) devuelve la lista completa.
export function estadosParaKind(kind) {
  if (kind !== 'entreno' && kind !== 'partido') return ASISTENCIA_ESTADOS
  return ASISTENCIA_ESTADOS.filter((e) => e.kinds.includes(kind))
}

export function getAsistencia() {
  return readJSON(KEYS.asistencia, {})
}

export function getAsistenciaForDate(fecha) {
  return getAsistencia()[fecha] || null
}

// `estados` es un objeto { [playerId]: 'presente' | 'lesion' | 'filial' | 'primer_equipo' | 'falta' }.
export function setAsistenciaForDate(fecha, estados) {
  const all = getAsistencia()
  all[fecha] = { estados, updatedAt: Date.now() }
  writeJSON(KEYS.asistencia, all)
  return all
}

// ---------- Objetivos y contenidos semanales ----------
// Un microciclo (semana) tiene su propio foco, distinto del contenido de
// cada sesión suelta — clave = lunes de esa semana en ISO, así cada semana
// del calendario tiene un único registro estable independientemente de en
// qué mes se esté mirando.

export function getWeeklyGoals() {
  return readJSON(KEYS.weeklyGoals, {})
}

export function getWeeklyGoalsForWeek(weekKey) {
  return getWeeklyGoals()[weekKey] || { objetivos: '', contenidos: '' }
}

export function setWeeklyGoalsForWeek(weekKey, patch) {
  const all = getWeeklyGoals()
  all[weekKey] = { ...(all[weekKey] || { objetivos: '', contenidos: '' }), ...patch }
  writeJSON(KEYS.weeklyGoals, all)
  return all[weekKey]
}

// ---------- Análisis de vídeo (etiquetado de eventos por proyecto) ----------

// Botonera de partida al crear un proyecto — cada botón es un tipo de evento
// que se etiqueta con su color propio; el color no tiene significado táctico,
// es solo para distinguir de un vistazo la lista de eventos ya marcados.
export const DEFAULT_BOTONES = [
  { id: 'ataque-posicional', label: 'Ataque posicional', color: 'var(--blue-600)' },
  { id: 'contraataque', label: 'Contraataque', color: 'var(--success-600)' },
  { id: 'perdida', label: 'Pérdida', color: 'var(--danger-600)' },
  { id: 'recuperacion', label: 'Recuperación', color: 'var(--violet-600)' },
  { id: 'presion-rival', label: 'Presión rival', color: 'var(--warn-600)' },
  { id: 'abp-favor', label: 'ABP a favor', color: 'var(--gold-600)' },
  { id: 'abp-contra', label: 'ABP en contra', color: 'var(--orange-600)' },
  { id: 'gol', label: 'Gol', color: 'var(--accent-600)' },
]

export function getAnalisisProyectos() {
  return readJSON(KEYS.analisisProyectos, [])
}

export function saveAnalisisProyectos(list) {
  writeJSON(KEYS.analisisProyectos, list)
}

export function addAnalisisProyecto(proyecto) {
  const next = [
    ...getAnalisisProyectos(),
    {
      id: uid(),
      tipo: 'propio', // 'propio' | 'rival'
      opponentId: null,
      videoSourceType: 'file', // 'file' | 'url'
      videoFileId: null,
      videoUrl: '',
      botones: DEFAULT_BOTONES,
      createdAt: Date.now(),
      ...proyecto,
    },
  ]
  saveAnalisisProyectos(next)
  return next
}

export function updateAnalisisProyecto(id, patch) {
  const next = getAnalisisProyectos().map((p) => (p.id === id ? { ...p, ...patch } : p))
  saveAnalisisProyectos(next)
  return next
}

// Al borrar un proyecto se borran también sus eventos y, si el vídeo se subió
// como archivo local (no una URL externa), el propio archivo en IndexedDB —
// si no, quedaría un vídeo huérfano ocupando espacio para siempre.
export function removeAnalisisProyecto(id) {
  const proyecto = getAnalisisProyectos().find((p) => p.id === id)
  const next = getAnalisisProyectos().filter((p) => p.id !== id)
  saveAnalisisProyectos(next)
  saveAnalisisEventos(getAnalisisEventos().filter((e) => e.proyectoId !== id))
  if (proyecto?.videoSourceType === 'file' && proyecto.videoFileId) {
    deleteFile(proyecto.videoFileId)
  }
  return next
}

export function getAnalisisEventos(proyectoId) {
  const all = readJSON(KEYS.analisisEventos, [])
  return proyectoId ? all.filter((e) => e.proyectoId === proyectoId) : all
}

function saveAnalisisEventos(list) {
  writeJSON(KEYS.analisisEventos, list)
}

export function addAnalisisEvento(evento) {
  const next = [...getAnalisisEventos(), { id: uid(), nota: '', jugadorId: null, createdAt: Date.now(), ...evento }]
  saveAnalisisEventos(next)
  return next
}

export function updateAnalisisEvento(id, patch) {
  const next = getAnalisisEventos().map((e) => (e.id === id ? { ...e, ...patch } : e))
  saveAnalisisEventos(next)
  return next
}

export function removeAnalisisEvento(id) {
  const next = getAnalisisEventos().filter((e) => e.id !== id)
  saveAnalisisEventos(next)
  return next
}

// Punto para "continuar donde lo dejé": el final del último evento marcado.
export function getUltimoEventoFin(proyectoId) {
  const eventos = getAnalisisEventos(proyectoId)
  if (eventos.length === 0) return null
  return Math.max(...eventos.map((e) => e.endTime ?? e.startTime ?? 0))
}

// ---------- Modelo de juego ----------

export const MODELO_JUEGO_SECCIONES = ['identidad', 'conceptos', 'sistemaOfensivo', 'sistemaDefensivo', 'situacionesEspeciales', 'bibliografia']

const EMPTY_MODELO_JUEGO = {
  identidad: '', conceptos: '', sistemaOfensivo: '', sistemaDefensivo: '', situacionesEspeciales: '', bibliografia: '',
  videos: [], // { id, seccion, titulo, url }
}

export function getModeloJuego() {
  return { ...EMPTY_MODELO_JUEGO, ...readJSON(KEYS.modeloJuego, {}) }
}

export function updateModeloJuego(patch) {
  const next = { ...getModeloJuego(), ...patch }
  writeJSON(KEYS.modeloJuego, next)
  return next
}

export function addModeloJuegoVideo(video) {
  const modelo = getModeloJuego()
  return updateModeloJuego({ videos: [...modelo.videos, { id: uid(), ...video }] })
}

export function removeModeloJuegoVideo(id) {
  const modelo = getModeloJuego()
  return updateModeloJuego({ videos: modelo.videos.filter((v) => v.id !== id) })
}

// ---------- Playbook (jugadas organizadas en carpetas) ----------

export function getPlaybookCarpetas() {
  return readJSON(KEYS.playbookCarpetas, [])
}

export function addPlaybookCarpeta(nombre) {
  const next = [...getPlaybookCarpetas(), { id: uid(), nombre }]
  writeJSON(KEYS.playbookCarpetas, next)
  return next
}

export function removePlaybookCarpeta(id) {
  const next = getPlaybookCarpetas().filter((c) => c.id !== id)
  writeJSON(KEYS.playbookCarpetas, next)
  // Las jugadas de la carpeta borrada no se pierden: pasan a "sin carpeta"
  // en vez de desaparecer, por si Pablo la borró sin querer vaciarlas.
  const jugadas = getPlaybookJugadas().map((j) => (j.carpetaId === id ? { ...j, carpetaId: null } : j))
  writeJSON(KEYS.playbookJugadas, jugadas)
  return next
}

export function getPlaybookJugadas(carpetaId) {
  const all = readJSON(KEYS.playbookJugadas, [])
  return carpetaId === undefined ? all : all.filter((j) => j.carpetaId === carpetaId)
}

export function addPlaybookJugada(jugada) {
  const next = [...getPlaybookJugadas(), { id: uid(), carpetaId: null, videoSourceType: 'file', videoFileId: null, videoUrl: '', createdAt: Date.now(), ...jugada }]
  writeJSON(KEYS.playbookJugadas, next)
  return next
}

export function updatePlaybookJugada(id, patch) {
  const next = getPlaybookJugadas().map((j) => (j.id === id ? { ...j, ...patch } : j))
  writeJSON(KEYS.playbookJugadas, next)
  return next
}

export function removePlaybookJugada(id) {
  const jugada = getPlaybookJugadas().find((j) => j.id === id)
  const next = getPlaybookJugadas().filter((j) => j.id !== id)
  writeJSON(KEYS.playbookJugadas, next)
  if (jugada?.videoSourceType === 'file' && jugada.videoFileId) deleteFile(jugada.videoFileId)
  return next
}

// ---------- Tareas (biblioteca de ejercicios de entrenamiento) ----------

export const TAREA_MOMENTOS = ['Calentamiento', 'Principal', 'Vuelta a la calma']

export function getTareas() {
  return readJSON(KEYS.tareas, [])
}

export function addTarea(tarea) {
  const next = [...getTareas(), { id: uid(), nombre: '', contenido: '', momento: 'Principal', descripcion: '', fotoFileId: null, videoUrl: '', createdAt: Date.now(), ...tarea }]
  writeJSON(KEYS.tareas, next)
  return next
}

export function updateTarea(id, patch) {
  const next = getTareas().map((t) => (t.id === id ? { ...t, ...patch } : t))
  writeJSON(KEYS.tareas, next)
  return next
}

// Importación masiva del catálogo RFEF (o cualquier lista de tareas) —
// evita duplicar si una tarea con el mismo nombre ya existe (comparación
// case-insensitive), para poder pulsar "Importar" más de una vez sin miedo.
export function addTareasBulk(tareasList) {
  const existentes = new Set(getTareas().map((t) => t.nombre.trim().toLowerCase()))
  const nuevas = tareasList.filter((t) => !existentes.has((t.nombre || '').trim().toLowerCase()))
  const conId = nuevas.map((t) => ({
    id: uid(), nombre: '', contenido: '', momento: 'Principal', descripcion: '', fotoFileId: null, videoUrl: '', pdfFilename: null, createdAt: Date.now(),
    ...t,
  }))
  const next = [...getTareas(), ...conId]
  writeJSON(KEYS.tareas, next)
  return { added: conId.length, skipped: tareasList.length - conId.length }
}

export function removeTarea(id) {
  const tarea = getTareas().find((t) => t.id === id)
  const next = getTareas().filter((t) => t.id !== id)
  writeJSON(KEYS.tareas, next)
  if (tarea?.fotoFileId) deleteFile(tarea.fotoFileId)
  return next
}

// ---------- Mercado de jugadores (seguimiento de fichajes externos) ----------

// Fases del seguimiento de un jugador externo, al estilo de un pipeline de
// ojeo real -- "Por ver" (referencia recibida, aún sin verlo en directo) es
// el punto de partida; "Fichado"/"Descartado" son los dos finales posibles.
export const MERCADO_ESTADOS = [
  { id: 'por_ver', label: 'Por ver', color: 'var(--ink-500)', bg: 'var(--gray-100)' },
  { id: 'en_seguimiento', label: 'En seguimiento', color: 'var(--blue-600)', bg: 'var(--blue-100)' },
  { id: 'interesa', label: 'Interesa', color: 'var(--success-600)', bg: 'var(--success-100)' },
  { id: 'contactado', label: 'Contactado', color: 'var(--gold-600)', bg: 'var(--gold-100)' },
  { id: 'fichado', label: 'Fichado', color: 'var(--accent-700)', bg: 'var(--accent-100)' },
  { id: 'descartado', label: 'Descartado', color: 'var(--ink-300)', bg: 'var(--gray-100)' },
]

export const MERCADO_PRIORIDADES = [
  { id: 'alta', label: 'Alta', color: 'var(--danger-600)' },
  { id: 'media', label: 'Media', color: 'var(--warn-600)' },
  { id: 'baja', label: 'Baja', color: 'var(--ink-300)' },
]

export function getMercadoJugadores() {
  return readJSON(KEYS.mercadoJugadores, [])
}

export function addMercadoJugador(jugador) {
  const next = [...getMercadoJugadores(), {
    id: uid(), nombre: '', clubActual: '', posicion: PUESTOS[0], edad: '', notas: '', contacto: '', fotoFileId: null,
    estado: 'por_ver', prioridad: 'media', cualidades: {}, scoutingFileIds: [], observaciones: [], createdAt: Date.now(),
    ...jugador,
  }]
  writeJSON(KEYS.mercadoJugadores, next)
  return next
}

export function updateMercadoJugador(id, patch) {
  const next = getMercadoJugadores().map((j) => (j.id === id ? { ...j, ...patch } : j))
  writeJSON(KEYS.mercadoJugadores, next)
  return next
}

export function removeMercadoJugador(id) {
  const jugador = getMercadoJugadores().find((j) => j.id === id)
  const next = getMercadoJugadores().filter((j) => j.id !== id)
  writeJSON(KEYS.mercadoJugadores, next)
  if (jugador?.fotoFileId) deleteFile(jugador.fotoFileId)
  ;(jugador?.scoutingFileIds || []).forEach((fid) => deleteFile(fid))
  return next
}

// Historial de observaciones fechadas (un partido visto, una llamada con su
// entorno…) en vez de una única nota que se va sobrescribiendo -- así queda
// rastro de CUÁNDO se vio cada cosa, no solo la última impresión.
export function addMercadoObservacion(jugadorId, texto) {
  const next = getMercadoJugadores().map((j) => {
    if (j.id !== jugadorId) return j
    const obs = { id: uid(), fecha: toISODate(new Date()), texto }
    return { ...j, observaciones: [obs, ...(j.observaciones || [])] }
  })
  writeJSON(KEYS.mercadoJugadores, next)
  return next
}

export function removeMercadoObservacion(jugadorId, obsId) {
  const next = getMercadoJugadores().map((j) => {
    if (j.id !== jugadorId) return j
    return { ...j, observaciones: (j.observaciones || []).filter((o) => o.id !== obsId) }
  })
  writeJSON(KEYS.mercadoJugadores, next)
  return next
}

// ---------- Escudo del club (cabecera) ----------

export function getClubCrestFileId() {
  return localStorage.getItem(KEYS.clubCrestFileId) || null
}

export function setClubCrestFileId(id) {
  if (id) localStorage.setItem(KEYS.clubCrestFileId, id)
  else localStorage.removeItem(KEYS.clubCrestFileId)
}

// ---------- IndexedDB: archivos binarios (fotos, escudos, PDFs) ----------

const IDB_NAME = 'noia-plan-files'
const IDB_STORE = 'files'
let dbPromise = null

function openFilesDB() {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore(IDB_STORE, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

export async function saveFile(file) {
  const db = await openFilesDB()
  const id = uid()
  const record = { id, name: file.name, type: file.type, blob: file, createdAt: Date.now() }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(record)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  return id
}

export async function getFile(id) {
  if (!id) return null
  const db = await openFilesDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly')
    const req = tx.objectStore(IDB_STORE).get(id)
    req.onsuccess = () => resolve(req.result || null)
    req.onerror = () => reject(req.error)
  })
}

export async function deleteFile(id) {
  if (!id) return
  const db = await openFilesDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).delete(id)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
}

// Todos los archivos guardados (fotos, escudos, PDFs) — usado por la copia
// de seguridad completa para volcarlos junto al resto de datos.
export async function getAllFiles() {
  const db = await openFilesDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readonly')
    const req = tx.objectStore(IDB_STORE).getAll()
    req.onsuccess = () => resolve(req.result || [])
    req.onerror = () => reject(req.error)
  })
}

// Como `saveFile`, pero conservando el id original — lo necesita la
// restauración de una copia de seguridad para que fotoFileId/shieldFileId/etc.
// sigan apuntando al archivo correcto tras importar.
export async function putFileWithId(id, blob, name, type, createdAt) {
  const db = await openFilesDB()
  const record = { id, name, type, blob, createdAt: createdAt || Date.now() }
  await new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite')
    tx.objectStore(IDB_STORE).put(record)
    tx.oncomplete = resolve
    tx.onerror = () => reject(tx.error)
  })
  return id
}

// Todas las claves `noia-plan:*` que usa la app — la copia de seguridad
// completa recorre esta lista, así que cualquier store nuevo que se añada
// aquí queda incluido automáticamente en el backup sin tocar backup.js.
export function allStorageKeys() {
  return { ...KEYS }
}

// ---------- Organización (configuración de marca blanca) ----------
// El producto tiene su propia identidad (brand.js); lo que es del CLIENTE
// (club, equipo, temporada, color, cuerpo técnico) vive aquí como dato
// editable, no en el código. Un club nuevo solo rellena esta ficha.

export const ROLES = [
  { id: 'entrenador', label: 'Entrenador principal' },
  { id: 'segundo', label: 'Segundo entrenador' },
  { id: 'analista', label: 'Analista' },
  { id: 'fisico', label: 'Preparador físico' },
  { id: 'fisio', label: 'Fisioterapeuta' },
  { id: 'porteros', label: 'Entrenador de porteros' },
  { id: 'metodologia', label: 'Metodología / cantera' },
  { id: 'director', label: 'Director deportivo' },
  { id: 'scouting', label: 'Scouting' },
  { id: 'coordinador', label: 'Coordinación' },
]

// Roles que ven la información sanitaria completa (zona, tipo de lesión,
// notas). El resto solo ve el estado de disponibilidad y la restricción
// funcional. OJO: es un filtro de interfaz dentro de un único navegador, no
// una barrera de seguridad -- sin servidor no existen cuentas reales.
export const ROLES_SANITARIOS = ['fisio', 'fisico', 'entrenador']

const DEFAULT_ORG = {
  clubNombre: '',
  clubCorto: '',
  equipo: '',
  equipoCorto: '',
  temporada: '',
  colorMarca: '',
  modoTrabajo: 'solo',
  pabellonLocal: { nombre: '', direccion: '' },
  equipacion: '',
  cicloAmarillas: 0,
  maxConvocados: 12,
  equiposClub: EQUIPOS_CLUB_POR_DEFECTO,
  inicioTemporada: '',
  maxSesionesSemana: 5,
  staff: [],
  herramientas: {},
  asistentes: {},
}

export function getOrganizacion() {
  return { ...DEFAULT_ORG, ...readJSON(KEYS.organizacion, {}) }
}

export function hasOrganizacion() {
  return localStorage.getItem(KEYS.organizacion) != null
}

export function updateOrganizacion(patch) {
  const next = { ...getOrganizacion(), ...patch }
  writeJSON(KEYS.organizacion, next)
  return next
}

export function addStaffMember(member) {
  const org = getOrganizacion()
  return updateOrganizacion({ staff: [...org.staff, { id: uid(), nombre: '', rol: 'entrenador', ...member }] })
}

export function updateStaffMember(id, patch) {
  const org = getOrganizacion()
  return updateOrganizacion({ staff: org.staff.map((m) => (m.id === id ? { ...m, ...patch } : m)) })
}

export function removeStaffMember(id) {
  const org = getOrganizacion()
  return updateOrganizacion({ staff: org.staff.filter((m) => m.id !== id) })
}

// Perfil activo en ESTE navegador (quién usa la app ahora). Va aparte de la
// organización porque es una preferencia del dispositivo, no un dato del
// club, y por eso no entra en la copia de seguridad.
const PERFIL_KEY = 'nexo:perfil'
const PERFIL_KEY_ANTIGUA = 'banquillo:perfil'

// Entrenador único (`modoTrabajo: 'solo'`): no hay perfiles que elegir, la
// persona que usa la app lo es todo y ve todo; el resto de departamentos los
// cubren los asistentes virtuales.
// Un perfil = una persona con VARIAS funciones (`roles`) y la perspectiva
// desde la que trabaja ahora (`perspectiva`). `rol` es su función principal:
// firma lo que escribe. La perspectiva solo cambia lo que se prioriza en
// pantalla (accesos, panel, asistente); nunca duplica datos.
const PERSPECTIVA_KEY = 'nexo:perspectiva'

function leerPerspectiva(roles) {
  try {
    const p = localStorage.getItem(PERSPECTIVA_KEY)
    return p && roles.includes(p) ? p : roles[0]
  } catch {
    return roles[0]
  }
}

export function getPerfilActivo() {
  const org = getOrganizacion()
  if (org.modoTrabajo === 'solo') {
    const roles = org.misRoles?.length ? org.misRoles : ROLES.map((r) => r.id)
    return { rol: 'entrenador', roles, perspectiva: leerPerspectiva(roles), staffId: null, solo: true }
  }
  let base = { rol: 'entrenador', staffId: null }
  try {
    const raw = localStorage.getItem(PERFIL_KEY) ?? localStorage.getItem(PERFIL_KEY_ANTIGUA)
    if (raw) base = JSON.parse(raw)
  } catch {
    // Perfil por defecto.
  }
  const miembro = base.staffId ? org.staff.find((m) => m.id === base.staffId) : null
  const roles = miembro?.roles?.length ? miembro.roles : [miembro?.rol || base.rol]
  return { ...base, rol: miembro?.rol || base.rol, roles, perspectiva: leerPerspectiva(roles) }
}

export function setPerspectiva(id) {
  try {
    localStorage.setItem(PERSPECTIVA_KEY, id)
  } catch {
    // Sin almacenamiento: dura la sesión.
  }
}

// Acceso a información sanitaria: basta con que UNA de sus funciones lo sea.
export function esSanitario(perfil) {
  return (perfil.roles || [perfil.rol]).some((r) => ROLES_SANITARIOS.includes(r))
}

export function setPerfilActivo(perfil) {
  try {
    localStorage.setItem(PERFIL_KEY, JSON.stringify(perfil))
  } catch {
    // Sin almacenamiento el perfil vive solo en memoria durante la sesión.
  }
}

export function rolLabel(rolId) {
  return ROLES.find((r) => r.id === rolId)?.label || rolId
}

// ---------- Disponibilidad (estado compartido, sin datos clínicos) ----------

export const DISPONIBILIDAD_ESTADOS = [
  { id: 'disponible', label: 'Disponible', color: 'var(--success-600)', bg: 'var(--success-100)' },
  { id: 'restricciones', label: 'Con restricciones', color: 'var(--warn-600)', bg: 'var(--warn-100)' },
  { id: 'seguimiento', label: 'En seguimiento', color: 'var(--blue-600)', bg: 'var(--blue-100)' },
  { id: 'readaptacion', label: 'Readaptación', color: 'var(--violet-600)', bg: 'var(--violet-100)' },
  { id: 'no_disponible', label: 'No disponible', color: 'var(--danger-600)', bg: 'var(--danger-100)' },
]

function getDisponibilidadManual() {
  return readJSON(KEYS.disponibilidad, {})
}

export function setDisponibilidad(playerId, { estado, restriccion = '' }) {
  const all = getDisponibilidadManual()
  writeJSON(KEYS.disponibilidad, { ...all, [playerId]: { estado, restriccion, fecha: toISODate(new Date()) } })
}

export function clearDisponibilidad(playerId) {
  const all = { ...getDisponibilidadManual() }
  delete all[playerId]
  writeJSON(KEYS.disponibilidad, all)
}

// Lo que marque a mano el cuerpo técnico manda; si no hay nada se deduce de
// Lesiones (Activa -> No disponible, en recuperación -> Readaptación). Así
// la misma baja no se registra dos veces y el estado manual sirve para
// matizar ("con restricciones", "en seguimiento").
export function disponibilidadDe(playerId, injuries = getInjuries()) {
  const manual = getDisponibilidadManual()[playerId]
  if (manual) return { ...manual, origen: 'manual' }
  const lesion = injuries.find((i) => i.playerId === playerId && i.estado !== 'De alta')
  if (lesion?.estado === 'Activa') return { estado: 'no_disponible', restriccion: '', origen: 'lesion', fecha: lesion.fechaLesion }
  if (lesion) return { estado: 'readaptacion', restriccion: '', origen: 'lesion', fecha: lesion.fechaLesion }
  return { estado: 'disponible', restriccion: '', origen: 'defecto' }
}

// ---------- Registro de actividad ----------
// Cada escritura deja una línea (qué área cambió, cuándo y desde qué
// perfil). Las escrituras seguidas del mismo área y perfil en menos de 2
// minutos se agrupan, para que editar un formulario no llene el registro.

const AREA_POR_CLAVE = {
  matches: 'Partidos', opponents: 'Rivales', players: 'Plantilla', injuries: 'Lesiones',
  partidosNpa: 'Estadísticas', bienestar: 'Bienestar', asistencia: 'Asistencia', weeklyGoals: 'Objetivos semanales',
  analisisProyectos: 'Análisis', analisisEventos: 'Análisis', modeloJuego: 'Modelo de juego', conceptosCatalogo: 'Modelo de juego',
  playbookCarpetas: 'Playbook', playbookJugadas: 'Playbook', tareas: 'Tareas', mercadoJugadores: 'Mercado',
  organizacion: 'Organización', disponibilidad: 'Disponibilidad', pizarraAcciones: 'Pizarra táctica',
  trainingOverrides: 'Entrenamientos', preseasonTrainings: 'Entrenamientos', trainingRule: 'Entrenamientos',
  agendaClub: 'Agenda del club', agendaPersonal: 'Recordatorios', generadorFavoritos: 'Generador de tareas',
  evaluacionTests: 'Evaluaciones físicas', evaluacionSesiones: 'Evaluaciones físicas', sesiones: 'Sesiones', jugadoresExternos: 'Movimientos', movimientos: 'Movimientos', documentos: 'Documentos', pendientes: 'Tareas pendientes', notas: 'Notas y decisiones', memoria: 'Memoria del asistente', automatizaciones: 'Automatizaciones', analisisAtalaya: 'Análisis de Atalaya', proyectos: 'Proyectos', seleccion: 'Selección', informesGuardados: 'Informes', informeGrupal: 'Informes', diario: 'Diario del entrenador', material: 'Material', gastos: 'Gastos', videoInicios: 'Vídeo de partidos',
}

function registrarActividad(storageKey) {
  const clave = Object.keys(KEYS).find((k) => KEYS[k] === storageKey)
  const area = AREA_POR_CLAVE[clave]
  if (!area) return
  try {
    const perfil = getPerfilActivo()
    const now = Date.now()
    const log = readJSON(KEYS.actividad, [])
    const last = log[0]
    if (last && last.area === area && last.rol === perfil.rol && now - last.at < 120000) {
      log[0] = { ...last, at: now, n: (last.n || 1) + 1 }
    } else {
      log.unshift({ area, rol: perfil.rol, staffId: perfil.staffId || null, at: now, n: 1 })
    }
    localStorage.setItem(KEYS.actividad, JSON.stringify(log.slice(0, 200)))
  } catch {
    // El registro es secundario: si falla (cuota llena) no debe romper el guardado.
  }
}

export function getActividad() {
  return readJSON(KEYS.actividad, [])
}

// ---------- Pizarra táctica: biblioteca de acciones ----------

export const ACCION_CATEGORIAS = [
  'Saque de banda', 'Saque de esquina', 'Saque de portería', 'Falta / ABP', 'Superioridad (5x4 / 4x3)',
  'Inferioridad (4x5)', 'Portero-jugador', 'Ataque organizado', 'Salida de presión', 'Movimientos del pívot',
  'Sistema ofensivo', 'Sistema defensivo', 'Transición', 'Otra',
]

export function getPizarraAcciones() {
  return readJSON(KEYS.pizarraAcciones, [])
}

export function savePizarraAccion(accion) {
  const list = getPizarraAcciones()
  const now = new Date().toISOString()
  if (accion.id && list.some((a) => a.id === accion.id)) {
    const next = list.map((a) => (a.id === accion.id ? { ...a, ...accion, updatedAt: now } : a))
    writeJSON(KEYS.pizarraAcciones, next)
    return next.find((a) => a.id === accion.id)
  }
  const nueva = { ...accion, id: uid(), createdAt: now, updatedAt: now }
  writeJSON(KEYS.pizarraAcciones, [nueva, ...list])
  return nueva
}

export function removePizarraAccion(id) {
  writeJSON(KEYS.pizarraAcciones, getPizarraAcciones().filter((a) => a.id !== id))
}

// ---------- Generador de tareas: configuraciones favoritas ----------

export function getGeneradorFavoritos() {
  return readJSON(KEYS.generadorFavoritos, [])
}

export function addGeneradorFavorito(nombre, config) {
  const next = [{ id: uid(), nombre, config, createdAt: new Date().toISOString() }, ...getGeneradorFavoritos()]
  writeJSON(KEYS.generadorFavoritos, next)
  return next
}

export function removeGeneradorFavorito(id) {
  const next = getGeneradorFavoritos().filter((f) => f.id !== id)
  writeJSON(KEYS.generadorFavoritos, next)
  return next
}

// ---------- Ficha integral: objetivos individuales y observaciones ----------
// Viven dentro del propio jugador (no en otra colección) para que no haya
// "una ficha por departamento": todo el cuerpo técnico escribe en la misma.

function patchPlayerList(playerId, field, fn) {
  const p = getPlayers().find((x) => x.id === playerId)
  if (!p) return null
  updatePlayer(playerId, { [field]: fn(p[field] || []) })
  return getPlayers().find((x) => x.id === playerId)
}

export function addPlayerObjetivo(playerId, objetivo) {
  const perfil = getPerfilActivo()
  return patchPlayerList(playerId, 'objetivos', (list) => [
    { id: uid(), texto: '', area: 'General', estado: 'en_curso', fechaLimite: '', autorRol: perfil.rol, autorStaffId: perfil.staffId || null, creado: toISODate(new Date()), ...objetivo },
    ...list,
  ])
}

export function updatePlayerObjetivo(playerId, id, patch) {
  return patchPlayerList(playerId, 'objetivos', (list) => list.map((o) => (o.id === id ? { ...o, ...patch, actualizado: toISODate(new Date()) } : o)))
}

export function removePlayerObjetivo(playerId, id) {
  return patchPlayerList(playerId, 'objetivos', (list) => list.filter((o) => o.id !== id))
}

export function addPlayerObservacion(playerId, { texto, area = 'General', visibilidad = 'cuerpo_tecnico' }) {
  const perfil = getPerfilActivo()
  return patchPlayerList(playerId, 'observaciones', (list) => [
    { id: uid(), texto, area, visibilidad, autorRol: perfil.rol, autorStaffId: perfil.staffId || null, fecha: new Date().toISOString() },
    ...list,
  ])
}

export function removePlayerObservacion(playerId, id) {
  return patchPlayerList(playerId, 'observaciones', (list) => list.filter((o) => o.id !== id))
}

// ---------- Preparación física: tests y evaluaciones ----------

export function getEvaluacionTests() {
  return readJSON(KEYS.evaluacionTests, null) || TESTS_POR_DEFECTO
}

export function saveEvaluacionTests(list) {
  writeJSON(KEYS.evaluacionTests, list)
}

export function getEvaluacionSesiones() {
  return readJSON(KEYS.evaluacionSesiones, [])
}

export function saveEvaluacionSesion(sesion) {
  const list = getEvaluacionSesiones()
  const perfil = getPerfilActivo()
  const next = sesion.id && list.some((s) => s.id === sesion.id)
    ? list.map((s) => (s.id === sesion.id ? { ...s, ...sesion } : s))
    : [{ ...sesion, id: uid(), autorRol: perfil.rol, autorStaffId: perfil.staffId || null }, ...list]
  writeJSON(KEYS.evaluacionSesiones, next)
  return next
}

export function removeEvaluacionSesion(id) {
  const next = getEvaluacionSesiones().filter((s) => s.id !== id)
  writeJSON(KEYS.evaluacionSesiones, next)
  return next
}

// ---------- Biblioteca de sesiones ----------

export function getSesiones() {
  return readJSON(KEYS.sesiones, [])
}

export function saveSesion(sesion) {
  const list = getSesiones()
  const now = new Date().toISOString()
  const next = sesion.id && list.some((x) => x.id === sesion.id)
    ? list.map((x) => (x.id === sesion.id ? { ...x, ...sesion, updatedAt: now } : x))
    : [{ ...sesion, id: uid(), createdAt: now, updatedAt: now }, ...list]
  writeJSON(KEYS.sesiones, next)
  return next
}

export function removeSesion(id) {
  const next = getSesiones().filter((x) => x.id !== id)
  writeJSON(KEYS.sesiones, next)
  return next
}

// ---------- Movimientos entre equipos del club ----------

// Inicio de temporada para los contadores: el de la ficha de organización o,
// si no está, el 1 de julio de la temporada en curso.
export function inicioTemporada() {
  const org = getOrganizacion()
  if (org.inicioTemporada) return org.inicioTemporada
  const hoy = new Date()
  const y = hoy.getMonth() >= 6 ? hoy.getFullYear() : hoy.getFullYear() - 1
  return `${y}-07-01`
}

export function getJugadoresExternos() {
  return readJSON(KEYS.jugadoresExternos, [])
}

export function saveJugadorExterno(j) {
  const list = getJugadoresExternos()
  const next = j.id && list.some((x) => x.id === j.id)
    ? list.map((x) => (x.id === j.id ? { ...x, ...j } : x))
    : [...list, { posicion: '', dorsal: '', notas: '', ...j, id: uid() }]
  writeJSON(KEYS.jugadoresExternos, next)
  return next
}

export function removeJugadorExterno(id) {
  const next = getJugadoresExternos().filter((x) => x.id !== id)
  writeJSON(KEYS.jugadoresExternos, next)
  return next
}

export function getMovimientosManuales() {
  return readJSON(KEYS.movimientos, [])
}

export function addMovimiento(m) {
  const next = [{ ...m, id: uid() }, ...getMovimientosManuales()]
  writeJSON(KEYS.movimientos, next)
  return next
}

export function removeMovimiento(id) {
  const next = getMovimientosManuales().filter((x) => x.id !== id)
  writeJSON(KEYS.movimientos, next)
  return next
}

// ---------- Documentos ----------

export function getDocumentos() {
  return readJSON(KEYS.documentos, [])
}

export function saveDocumento(doc) {
  const list = getDocumentos()
  const next = doc.id && list.some((d) => d.id === doc.id) ? list.map((d) => (d.id === doc.id ? { ...d, ...doc } : d)) : [{ ...doc, id: uid() }, ...list]
  writeJSON(KEYS.documentos, next)
  return next
}

export function removeDocumento(id) {
  const next = getDocumentos().filter((d) => d.id !== id)
  writeJSON(KEYS.documentos, next)
  return next
}

// ---------- Centro de tareas (pendientes) ----------

export function getPendientes() {
  migrarAgendas()
  return readJSON(KEYS.pendientes, [])
}

export function addPendiente(t) {
  const perfil = getPerfilActivo()
  const nueva = {
    id: uid(), titulo: '', notas: '', estado: 'pendiente', prioridad: 'media', fecha: '', etiquetas: [], relacion: null, subtareas: [],
    origen: 'manual', responsable: perfil.staffId || null, autorRol: perfil.rol, creado: new Date().toISOString(), ...t,
  }
  writeJSON(KEYS.pendientes, [nueva, ...getPendientes()])
  return nueva
}

export function updatePendiente(id, patch) {
  const next = getPendientes().map((t) => {
    if (t.id !== id) return t
    const cambia = patch.estado && patch.estado !== t.estado
    return { ...t, ...patch, ...(cambia ? { completado: patch.estado === 'hecha' ? new Date().toISOString() : null } : {}) }
  })
  writeJSON(KEYS.pendientes, next)
  return next
}

export function removePendiente(id) {
  const next = getPendientes().filter((t) => t.id !== id)
  writeJSON(KEYS.pendientes, next)
  return next
}

// ---------- Notas y decisiones ----------

export function getNotas() {
  return readJSON(KEYS.notas, [])
}

export function saveNota(n) {
  const list = getNotas()
  const perfil = getPerfilActivo()
  const ahora = new Date().toISOString()
  const next = n.id && list.some((x) => x.id === n.id)
    ? list.map((x) => (x.id === n.id ? { ...x, ...n, actualizado: ahora } : x))
    : [{ titulo: '', texto: '', tipo: 'nota', etiquetas: [], relacion: null, fijada: false, autorRol: perfil.rol, autorStaffId: perfil.staffId || null, ...n, id: uid(), creado: ahora, actualizado: ahora }, ...list]
  writeJSON(KEYS.notas, next)
  return next
}

export function removeNota(id) {
  const next = getNotas().filter((x) => x.id !== id)
  writeJSON(KEYS.notas, next)
  return next
}

// ---------- Avisos de los asistentes descartados o aplazados ----------

export function getAvisosOcultos() {
  return readJSON(KEYS.avisosOcultos, {})
}

// hasta = fecha ISO hasta la que no se muestra (aplazar) o '9999-12-31' (descartar).
export function ocultarAviso(clave, hasta) {
  writeJSON(KEYS.avisosOcultos, { ...getAvisosOcultos(), [clave]: hasta })
}

// ---------- Memoria de trabajo del asistente ----------
// Criterios, preferencias y convenciones que el usuario quiere que la IA
// tenga siempre en cuenta. Editable y borrable desde el asistente.

export const TIPOS_MEMORIA = [
  { id: 'criterio', label: 'Criterio metodológico' },
  { id: 'preferencia', label: 'Preferencia' },
  { id: 'convencion', label: 'Nomenclatura / convención' },
  { id: 'contexto', label: 'Contexto del equipo' },
]

export function getMemoria() {
  return readJSON(KEYS.memoria, [])
}

export function saveMemoria(m) {
  const list = getMemoria()
  const next = m.id && list.some((x) => x.id === m.id) ? list.map((x) => (x.id === m.id ? { ...x, ...m } : x)) : [...list, { tipo: 'criterio', ...m, id: uid(), creado: new Date().toISOString() }]
  writeJSON(KEYS.memoria, next)
  return next
}

export function removeMemoria(id) {
  const next = getMemoria().filter((x) => x.id !== id)
  writeJSON(KEYS.memoria, next)
  return next
}

// ---------- Automatizaciones ----------

export function getAutomatizaciones() {
  return { reglas: [], ejecutadas: [], historial: [], ...readJSON(KEYS.automatizaciones, {}) }
}

export function saveAutomatizaciones(datos) {
  writeJSON(KEYS.automatizaciones, datos)
  return datos
}

// ---------- Análisis importados de Atalaya (solo el resumen) ----------

export function getAnalisisAtalaya() {
  return readJSON(KEYS.analisisAtalaya, [])
}

export function addAnalisisAtalaya(resumen) {
  const next = [{ ...resumen, id: uid(), importado: new Date().toISOString() }, ...getAnalisisAtalaya()]
  writeJSON(KEYS.analisisAtalaya, next)
  return next
}

export function updateAnalisisAtalaya(id, patch) {
  const next = getAnalisisAtalaya().map((a) => (a.id === id ? { ...a, ...patch } : a))
  writeJSON(KEYS.analisisAtalaya, next)
  return next
}

export function removeAnalisisAtalaya(id) {
  const next = getAnalisisAtalaya().filter((a) => a.id !== id)
  writeJSON(KEYS.analisisAtalaya, next)
  return next
}

// ---------- Proyectos ----------

export function getProyectos() {
  return readJSON(KEYS.proyectos, [])
}

export function saveProyecto(p) {
  const list = getProyectos()
  const next = p.id && list.some((x) => x.id === p.id) ? list.map((x) => (x.id === p.id ? { ...x, ...p } : x)) : [{ nombre: '', objetivo: '', plazo: '', estado: 'activo', indicadores: [], resultado: '', ...p, id: uid(), creado: new Date().toISOString() }, ...list]
  writeJSON(KEYS.proyectos, next)
  return next
}

export function removeProyecto(id) {
  // Las tareas del proyecto se conservan, solo pierden la relación.
  writeJSON(KEYS.pendientes, getPendientes().map((t) => (t.relacion?.tipo === 'proyecto' && t.relacion.id === id ? { ...t, relacion: null } : t)))
  const next = getProyectos().filter((x) => x.id !== id)
  writeJSON(KEYS.proyectos, next)
  return next
}

// ---------- Selección (ventanas, pool, convocatorias) ----------

export function getSeleccion() {
  return { config: { modo: 'nacional', categoria: 'Absoluta', maxConvocados: 14, limiteAmarillas: 3, sesiones: 8 }, pool: [], ventanas: [], ...readJSON(KEYS.seleccion, {}) }
}

export function saveSeleccion(s) {
  writeJSON(KEYS.seleccion, s)
  return s
}

// ---------- Informes guardados (constructor) ----------

export function getInformesGuardados() {
  return readJSON(KEYS.informesGuardados, [])
}

export function saveInformeGuardado(inf) {
  const list = getInformesGuardados()
  const next = inf.id && list.some((x) => x.id === inf.id) ? list.map((x) => (x.id === inf.id ? { ...x, ...inf } : x)) : [{ ...inf, id: uid(), creado: new Date().toISOString() }, ...list]
  writeJSON(KEYS.informesGuardados, next)
  return next
}

export function removeInformeGuardado(id) {
  const next = getInformesGuardados().filter((x) => x.id !== id)
  writeJSON(KEYS.informesGuardados, next)
  return next
}

// ---------- Biblioteca importada (tareas + sesiones de una vez) ----------

export function guardarBibliotecaImportada({ tareas = [], sesiones = [], documentos = [] }) {
  const ahora = new Date().toISOString()
  // los ids provisionales de las tareas se mantienen: los bloques de las
  // sesiones importadas apuntan a ellos
  writeJSON(KEYS.tareas, [...getTareas(), ...tareas.map((t) => ({ videoUrl: '', createdAt: Date.now(), ...t }))])
  writeJSON(KEYS.sesiones, [...sesiones.map((s) => ({ ...s, id: uid(), createdAt: ahora, updatedAt: ahora })), ...getSesiones()])
  if (documentos.length) writeJSON(KEYS.documentos, [...documentos.map((d) => ({ ...d, id: uid() })), ...getDocumentos()])
  return { tareas: tareas.length, sesiones: sesiones.length, documentos: documentos.length }
}

// ---------- Diario del entrenador ----------

export function getDiario() {
  return readJSON(KEYS.diario, [])
}

export function saveEntradaDiario(e) {
  const list = getDiario()
  const ahora = new Date().toISOString()
  const next = e.id && list.some((x) => x.id === e.id)
    ? list.map((x) => (x.id === e.id ? { ...x, ...e, actualizado: ahora } : x))
    : [{ ...e, id: uid(), creado: ahora }, ...list]
  next.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
  writeJSON(KEYS.diario, next)
  return next
}

export function removeEntradaDiario(id) {
  const next = getDiario().filter((x) => x.id !== id)
  writeJSON(KEYS.diario, next)
  return next
}

// ---------- Material y gastos ----------

export function getMaterial() {
  return readJSON(KEYS.material, [])
}
export function saveMaterial(list) {
  writeJSON(KEYS.material, list)
  return list
}
// ---------- Preparación física (registros del PF) ----------
// { rutinas: { [playerId]: [rutinaId] }, cumplimiento: { 'playerId|rutinaId|fecha': true },
//   readaptacion: { [lesionId]: { 'f1:criterio': true } }, gps: [{ nombre, fecha, metricas }],
//   externas: { [playerId]: [{ fecha, minutos, intensidad, que }] }, pesos: [{ playerId, fecha, pre, post }],
//   ciclo: { [playerId]: 'AAAA-MM-DD' } (privado y opcional), md: { 'AAAA-MM-DD': 'MD-3' } }
export function getPrepFisica() {
  return { rutinas: {}, cumplimiento: {}, readaptacion: {}, gps: [], externas: {}, pesos: [], ciclo: {}, md: {}, ...readJSON(KEYS.prepFisica, {}) }
}
export function updatePrepFisica(patch) {
  const next = { ...getPrepFisica(), ...patch }
  writeJSON(KEYS.prepFisica, next)
  return next
}

// ---------- Segundo entrenador ----------
// { abp: { 'SE-of': { Ejecutor: playerId } }, checklistBase: [texto], checklist: { [matchId]: { [texto]: true } },
//   notas: { [matchId]: [{ id, categoria, texto, parte, minuto }] }, rival: { [matchId]: [{ tipo, valor, lado, resultado }] },
//   amarillas: { [matchId]: [playerId] }, rotacion: { [matchId]: { bloques: [{ nombre, jugadores, minutos }], defensaFinal: [] } },
//   cincoXcuatro: { portero, sistema, perdida }, cuatroXcinco: { sistema, segundoPalo, robar },
//   saques: { [matchId]: [{ equipo, distancia, lado, perdido }] }, penaltis: [{ fecha, equipo, rival, lanzador, lado, gol }],
//   acuerdos: [{ id, fecha, texto, origen }], termometro: [{ fecha, nivel, nota }] (privado), charlas: [{ playerId, fecha, nota }],
//   pistas: { [opponentId]: texto }, arbitros: { [nombre]: texto } (privado) }
export function getSegundo() {
  return { abp: {}, checklistBase: null, checklist: {}, notas: {}, rival: {}, amarillas: {}, rotacion: {}, cincoXcuatro: {}, cuatroXcinco: {}, saques: {}, penaltis: [], acuerdos: [], termometro: [], charlas: [], pistas: {}, arbitros: {}, ...readJSON(KEYS.segundo, {}) }
}
export function updateSegundo(patch) {
  const next = { ...getSegundo(), ...patch }
  writeJSON(KEYS.segundo, next)
  return next
}

// Ediciones a mano del calendario semanal: { 'YYYY-MM-DD': [ { tipo, hora, label, sub, lugar } ] }.
// Un día con edición sustituye a lo generado automáticamente; borrarlo lo restaura.
export function getPlanSemanal() {
  return readJSON(KEYS.planSemanal, {})
}
export function setDiaPlanSemanal(fecha, items) {
  const next = { ...getPlanSemanal() }
  if (items) next[fecha] = items
  else delete next[fecha]
  writeJSON(KEYS.planSemanal, next)
  return next
}

export function getGastos() {
  return readJSON(KEYS.gastos, [])
}
export function saveGastos(list) {
  writeJSON(KEYS.gastos, list)
  return list
}

// ---------- Vídeo del partido: segundo del vídeo en que empieza cada parte ----------
export function getVideoInicios() {
  return readJSON(KEYS.videoInicios, {})
}
export function setVideoInicios(partidoId, inicios) {
  const next = { ...getVideoInicios(), [partidoId]: { ...(getVideoInicios()[partidoId] || {}), ...inicios } }
  writeJSON(KEYS.videoInicios, next)
  return next
}

// ---------- Informe grupal (capa manual: DAFO, plan, rúbrica, texto del staff) ----------
// Una sola ficha por equipo/temporada (el espacio ya separa equipos). La lógica vive en informeGrupal/manual.js.

export function getInformeGrupal() {
  return readJSON(KEYS.informeGrupal, null)
}

export function saveInformeGrupal(estado) {
  writeJSON(KEYS.informeGrupal, estado)
  return estado
}
