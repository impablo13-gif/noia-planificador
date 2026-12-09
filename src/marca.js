import { getOrganizacion, getPlayers, savePlayers } from './db.js'
import { espacioActivo, PRINCIPAL } from './espacios.js'

// Cómo se llama «nuestro equipo» en marcadores y textos («Noia 3 - 2 Rival»).
// Sale de la organización (siglas o nombre corto); si no hay, «Nosotros».
export function nombreNuestro() {
  const org = getOrganizacion()
  if (org.nombreMarcador) return org.nombreMarcador
  if (!import.meta.env.NEXO_PUBLICO && /noia/i.test(org.clubNombre || '')) return 'Noia'
  return org.clubCorto || org.equipoCorto || 'Nosotros'
}

// ¿Es este equipo (de un partido o jugador importado de Quinteto) el nuestro?
// En tu versión se mantiene el criterio de siempre (el Juvenil); en la
// comercial cuenta todo: cada equipo tiene su propio perfil.
export function esNuestroEquipo(equipo) {
  // Otros perfiles (otro equipo, una selección) cuentan todo lo suyo.
  if (!import.meta.env.NEXO_PUBLICO && espacioActivo() === PRINCIPAL && (getOrganizacion().tipoEquipo || 'club') === 'club') return /juvenil/i.test(equipo || '')
  return true
}

export function equipoPorDefecto(equipos = []) {
  const org = getOrganizacion()
  return equipos.find((eq) => eq === org.equipo) || (!import.meta.env.NEXO_PUBLICO && espacioActivo() === PRINCIPAL && equipos.find((eq) => /juvenil/i.test(eq))) || equipos[0] || null
}

// Jugadores de nuestro equipo: oculta (sin borrar) los de otros equipos importados, p. ej. «1º Equipo».
export const jugadoresNuestros = (players) => players.filter((p) => !p.equipo || esNuestroEquipo(p.equipo))

// Borra de verdad (una vez) los jugadores de otros equipos importados, p. ej. «1º Equipo», solo en tu versión.
export function purgarOtrosEquipos() {
  if (import.meta.env.NEXO_PUBLICO || espacioActivo() !== PRINCIPAL) return
  const todos = getPlayers()
  const propios = jugadoresNuestros(todos)
  if (propios.length !== todos.length) savePlayers(propios)
}
