// Lectura común de datos para las vistas del cuerpo técnico virtual.
import { getPlayers, getBienestar, getSesiones, getPartidosNpa, getAsistencia, getMovimientosManuales, getMatches, getInjuries, getOrganizacion } from '../db.js'
import { listaMovimientos } from '../movimientos.js'
import { semaforoCarga } from '../staffVirtual.js'
import { toISODate } from '../dateUtils.js'

export function datosStaff() {
  const org = getOrganizacion()
  const hoy = toISODate(new Date())
  const players = getPlayers().filter((p) => !org.equipo || !p.equipo || p.equipo === org.equipo)
  const partidos = getPartidosNpa()
  const asistencia = getAsistencia()
  const movs = listaMovimientos({ asistencia, manuales: getMovimientosManuales(), matches: getMatches() })
  const bienestar = getBienestar()
  const sesiones = getSesiones()
  return { org, hoy, players, partidos, asistencia, movs, bienestar, sesiones, injuries: getInjuries(), matches: getMatches() }
}

export function semaforo(d = datosStaff()) {
  return semaforoCarga({ players: d.players, bienestar: d.bienestar, sesiones: d.sesiones, partidos: d.partidos, movs: d.movs, hoy: d.hoy })
}
