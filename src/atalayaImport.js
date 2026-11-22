// Importación de análisis de Atalaya (copia «longonoia-proyecto»): suma las
// jugadas etiquetadas por jugador y por etiqueta, y empareja los jugadores
// del análisis con la plantilla de Nexo (por dorsal y nombre). No se copia el
// vídeo ni los dibujos: solo el resumen, sin duplicar el análisis.
import { normalize } from './searchIndex.js'

export const FORMATO_ATALAYA = 'longonoia-proyecto'

export function esAnalisisAtalaya(json) {
  return !!(json && json.formato === FORMATO_ATALAYA && json.proyecto && Array.isArray(json.proyecto.events))
}

function eventPlayerIds(ev) {
  if (Array.isArray(ev.playerIds)) return ev.playerIds
  return ev.playerId ? [ev.playerId] : []
}

// Empareja un jugador de Atalaya con uno de la plantilla: primero dorsal +
// nombre parecido, luego nombre exacto sin acentos, luego solo dorsal si es
// único. Devuelve el id de Nexo o null.
export function emparejar(jugadorAtalaya, plantilla) {
  const nombre = normalize(jugadorAtalaya.name)
  const dorsal = String(jugadorAtalaya.number ?? '').trim()
  const porDorsal = dorsal ? plantilla.filter((p) => String(p.dorsal ?? '').trim() === dorsal) : []
  const parecido = (p) => {
    const n = normalize(p.nombre)
    return n === nombre || n.includes(nombre) || nombre.includes(n) || n.split(' ')[0] === nombre.split(' ')[0]
  }
  const ambos = porDorsal.find(parecido)
  if (ambos) return ambos.id
  const exacto = plantilla.find((p) => normalize(p.nombre) === nombre)
  if (exacto) return exacto.id
  if (porDorsal.length === 1) return porDorsal[0].id
  return null
}

export function resumirAnalisis(json, plantilla) {
  const p = json.proyecto
  const jugadores = p.players || []
  const porJugadorAtalaya = {}
  const totales = {}
  ;(p.events || []).forEach((ev) => {
    const etiqueta = ev.label || 'Sin etiqueta'
    totales[etiqueta] = (totales[etiqueta] || 0) + 1
    eventPlayerIds(ev).forEach((pid) => {
      porJugadorAtalaya[pid] = porJugadorAtalaya[pid] || {}
      porJugadorAtalaya[pid][etiqueta] = (porJugadorAtalaya[pid][etiqueta] || 0) + 1
    })
  })
  const porJugador = {}
  const sinEmparejar = []
  jugadores.forEach((j) => {
    const acciones = porJugadorAtalaya[j.id]
    if (!acciones) return
    const id = emparejar(j, plantilla)
    if (id) {
      porJugador[id] = porJugador[id] || {}
      Object.entries(acciones).forEach(([k, n]) => { porJugador[id][k] = (porJugador[id][k] || 0) + n })
    } else sinEmparejar.push(`${j.number ? `${j.number} ` : ''}${j.name}`)
  })
  // Jugadas compactas para los informes: etiqueta, segundo de vídeo, parte
  // (si en Atalaya están marcados los inicios de las dos partes), equipo y
  // jugadores ya emparejados con la plantilla de Nexo.
  const s1 = p.npaSync?.halves?.[1]?.start
  const s2 = p.npaSync?.halves?.[2]?.start
  const conPartes = Number.isFinite(s1) && Number.isFinite(s2) && s2 > s1
  const idNexo = Object.fromEntries(jugadores.map((j) => [j.id, emparejar(j, plantilla)]))
  const eventos = (p.events || []).map((ev) => ({
    l: ev.label || 'Sin etiqueta',
    t: Math.round(ev.time),
    h: conPartes ? (ev.time >= s2 ? 2 : ev.time >= s1 ? 1 : null) : null,
    // segundos desde el inicio de su parte (para los tramos de partido)
    o: conPartes ? (ev.time >= s2 ? Math.round(ev.time - s2) : ev.time >= s1 ? Math.round(ev.time - s1) : null) : null,
    e: ev.team || null,
    p: eventPlayerIds(ev).map((pid) => idNexo[pid]).filter(Boolean),
  }))

  return {
    nombre: p.name || 'Análisis',
    conPartes,
    inicios: conPartes ? { 1: s1, 2: s2 } : null,
    eventos,
    equipos: p.teams || {},
    jugadas: (p.events || []).length,
    totales,
    porJugador,
    sinEmparejar,
  }
}
