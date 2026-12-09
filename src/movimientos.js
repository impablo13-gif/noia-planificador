// Movimientos puntuales entre equipos del club (no traspasos): jugadores
// propios que se van a entrenar o jugar con otro equipo, y jugadores de otros
// equipos que vienen a entrenar o convocados con nosotros. Lógica pura.
//
// Fuentes, para no apuntar nada dos veces:
//  - Asistencia: los estados «1º Equipo», «Filial» y «Juvenil B» de un
//    jugador propio ya son una salida ese día.
//  - Convocatorias de la Jornada de partido: los jugadores de fuera
//    convocados cuentan como entrada a partido.
//  - Registro manual: lo que no pasa por los dos anteriores.

export const EQUIPOS_CLUB_POR_DEFECTO = [
  { id: 'primer', nombre: 'Primer equipo', relacion: 'superior' },
  { id: 'filial', nombre: 'Filial', relacion: 'superior' },
  { id: 'juvb', nombre: 'Juvenil B', relacion: 'inferior' },
]

// Estado de asistencia → equipo del club.
export const ESTADO_A_EQUIPO = { primer_equipo: 'primer', filial: 'filial', juvenil_b: 'juvb' }

function tipoDia(fecha, fechasPartido) {
  return fechasPartido.has(fecha) ? 'partido' : 'entreno'
}

// Lista unificada de movimientos (más reciente primero).
export function listaMovimientos({ asistencia = {}, manuales = [], matches = [], desde = '' }) {
  const fechasPartido = new Set(matches.map((m) => m.date))
  const out = []
  Object.entries(asistencia).forEach(([fecha, dia]) => {
    if (fecha < desde) return
    Object.entries(dia?.estados || {}).forEach(([playerId, estado]) => {
      const equipo = ESTADO_A_EQUIPO[estado]
      if (equipo) out.push({ id: `a-${fecha}-${playerId}`, origen: 'asistencia', sentido: 'sale', fecha, playerId, equipo, actividad: tipoDia(fecha, fechasPartido) })
    })
  })
  matches.forEach((m) => {
    if (m.date < desde) return
    ;(m.convocatoria?.externos || []).forEach((externoId) => {
      out.push({ id: `c-${m.id}-${externoId}`, origen: 'convocatoria', sentido: 'entra', fecha: m.date, externoId, actividad: 'partido', matchId: m.id })
    })
  })
  manuales.filter((x) => x.fecha >= desde).forEach((x) => out.push({ ...x, origen: 'manual' }))
  return out.sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0))
}

// Contadores por jugador propio (salidas) y por jugador de fuera (entradas).
export function contadores(movs) {
  const salidas = {}
  const entradas = {}
  movs.forEach((m) => {
    if (m.sentido === 'sale' && m.playerId) {
      const c = (salidas[m.playerId] ||= { total: 0, entreno: 0, partido: 0, porEquipo: {}, ultima: null })
      c.total++
      c[m.actividad] = (c[m.actividad] || 0) + 1
      c.porEquipo[m.equipo] = (c.porEquipo[m.equipo] || 0) + 1
      if (!c.ultima || m.fecha > c.ultima) c.ultima = m.fecha
    }
    if (m.sentido === 'entra' && m.externoId) {
      const c = (entradas[m.externoId] ||= { total: 0, entreno: 0, partido: 0, ultima: null })
      c.total++
      c[m.actividad] = (c[m.actividad] || 0) + 1
      if (!c.ultima || m.fecha > c.ultima) c.ultima = m.fecha
    }
  })
  return { salidas, entradas }
}

// Jugadores propios con varias sesiones con otro equipo en los últimos 7
// días: carga añadida que no se ve en nuestros entrenos.
export function cargaExtraSemana(movs, hoyISO, minimo = 2) {
  const [y, m, d] = hoyISO.split('-').map(Number)
  const hace7 = new Date(Date.UTC(y, m - 1, d - 6)).toISOString().slice(0, 10)
  const porJugador = {}
  movs.filter((x) => x.sentido === 'sale' && x.playerId && x.fecha >= hace7 && x.fecha <= hoyISO).forEach((x) => {
    porJugador[x.playerId] = (porJugador[x.playerId] || 0) + 1
  })
  return Object.entries(porJugador).filter(([, n]) => n >= minimo).map(([playerId, veces]) => ({ playerId, veces }))
}

function lunesDe(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7))
  return t.toISOString().slice(0, 10)
}

function masDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

const PRESENTE_PROPIO = new Set(['presente', 'lesion_presente'])

// Carga semanal real de cada jugador propio (semana de lunes a domingo que
// contiene `diaISO`), sumando lo que hace con nosotros y con otros equipos:
// sesiones y partidos de cada lado, y si juega dos partidos en el mismo fin
// de semana (viernes a domingo) o en días consecutivos.
export function cargaSemanalJugadores({ asistencia = {}, movs = [], fechasPartidoPropias = [], playerIds = [], diaISO, maxSesiones = 5 }) {
  const desde = lunesDe(diaISO)
  const hasta = masDias(desde, 6)
  const propios = new Set(fechasPartidoPropias)
  return playerIds.map((playerId) => {
    const r = { playerId, sesionesPropias: 0, partidosPropios: 0, sesionesFuera: 0, partidosFuera: 0, fechasPartido: [] }
    Object.entries(asistencia).forEach(([fecha, dia]) => {
      if (fecha < desde || fecha > hasta) return
      const estado = dia?.estados?.[playerId]
      if (!PRESENTE_PROPIO.has(estado)) return
      if (propios.has(fecha)) {
        r.partidosPropios++
        r.fechasPartido.push(fecha)
      } else r.sesionesPropias++
    })
    movs.filter((m) => m.sentido === 'sale' && m.playerId === playerId && m.fecha >= desde && m.fecha <= hasta).forEach((m) => {
      if (m.actividad === 'partido') {
        r.partidosFuera++
        r.fechasPartido.push(m.fecha)
      } else r.sesionesFuera++
    })
    const fechas = [...new Set(r.fechasPartido)].sort()
    const finde = fechas.filter((f) => {
      const [y, mo, d] = f.split('-').map(Number)
      return [5, 6, 0].includes(new Date(Date.UTC(y, mo - 1, d)).getUTCDay())
    })
    const consecutivos = fechas.some((f, i) => i > 0 && masDias(fechas[i - 1], 1) === f)
    r.total = r.sesionesPropias + r.partidosPropios + r.sesionesFuera + r.partidosFuera
    r.dosPartidosFinde = finde.length >= 2
    r.partidosConsecutivos = consecutivos
    r.excesoSesiones = maxSesiones > 0 && r.total > maxSesiones
    r.alerta = r.dosPartidosFinde || r.partidosConsecutivos || r.excesoSesiones
    return r
  })
}
