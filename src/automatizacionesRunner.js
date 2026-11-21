// Ejecuta las automatizaciones con los datos reales: construye el contexto,
// pide al motor puro las acciones que tocan hoy y crea las tareas, anotando
// cada clave para que no se repita. Se llama al abrir la app y cada 30 min.
import { getAutomatizaciones, saveAutomatizaciones, getMatches, getOpponents, getSesiones, getEvaluacionSesiones, addPendiente } from './db.js'
import { evaluarReglas } from './automatizaciones.js'
import { getEventsInRange } from './eventsEngine.js'
import { debriefCompleto } from './matchday.js'
import { toISODate, addDays } from './dateUtils.js'

export function contextoAutomatizaciones() {
  const hoyD = new Date()
  hoyD.setHours(0, 0, 0, 0)
  const hoy = toISODate(hoyD)
  const opp = getOpponents()
  const sesiones = getSesiones()
  const ev = getEventsInRange(hoyD, addDays(hoyD, 8))
  const entrenos = Object.entries(ev).flatMap(([iso, d]) => d.trainings.filter((t) => !t.cancelled).map((t) => ({ fecha: iso, preparada: !!(t.sessionText || t.sessionFileId || sesiones.some((s) => s.fecha === iso && (s.bloques || []).length)) })))
  return {
    hoy,
    partidos: getMatches().map((m) => ({ id: m.id, fecha: m.date, rival: opp.find((o) => o.id === m.opponentId)?.name || '', conPostPartido: debriefCompleto(m.debrief) })),
    entrenos,
    ultimoTest: getEvaluacionSesiones().map((s) => s.fecha).sort().pop() || null,
  }
}

export function simularAutomatizaciones() {
  const datos = getAutomatizaciones()
  return evaluarReglas(datos.reglas, contextoAutomatizaciones(), new Set(datos.ejecutadas))
}

export function ejecutarAutomatizaciones() {
  const datos = getAutomatizaciones()
  if (!datos.reglas.some((r) => r.activa)) return 0
  const acciones = evaluarReglas(datos.reglas, contextoAutomatizaciones(), new Set(datos.ejecutadas))
  if (!acciones.length) return 0
  const ahora = new Date().toISOString()
  acciones.forEach((a) => addPendiente({ titulo: a.titulo, fecha: a.fecha || '', prioridad: a.prioridad, relacion: a.relacion || null, origen: 'automatizacion', origenRef: a.clave }))
  saveAutomatizaciones({
    ...datos,
    ejecutadas: [...datos.ejecutadas, ...acciones.map((a) => a.clave)].slice(-2000),
    historial: [...acciones.map((a) => ({ at: ahora, reglaId: a.reglaId, titulo: a.titulo })), ...datos.historial].slice(0, 200),
  })
  return acciones.length
}
