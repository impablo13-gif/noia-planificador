// Ayudas pensadas desde el uso diario del entrenador: plan B con bajas, sesión
// del día explicada, dictado repartido en notas, cierre guiado del partido,
// feedback pendiente y citas médicas. Lógica pura; todo se deriva de datos que
// ya existen y nunca obliga a rellenar nada nuevo.

import { clasificarCaptura } from './utilidades.js'
import { diasEntre } from './ideasRoles.js'

const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

// ---------- 1. Plan B con bajas ----------
const MINIMOS = { Portero: 2, Cierre: 2, Ala: 4, Pívot: 2 }
const BASE = (pos) => (pos === 'Ala-Cierre' ? 'Ala' : pos === 'Ala-Pívot' ? 'Ala' : pos)
// Un polivalente cubre su segundo puesto cuando falta alguien allí.
const SEGUNDO = { 'Ala-Cierre': 'Cierre', 'Ala-Pívot': 'Pívot' }

// `filas`: [{ player, disp:{estado} }]. Disponible = no 'no_disponible'.
export function planB({ filas = [], sancionados = [] }) {
  const fuera = new Set(sancionados)
  const ok = filas.filter((f) => f.disp?.estado !== 'no_disponible' && !fuera.has(f.player.id))
  const bajas = filas.filter((f) => !ok.includes(f))
  const cuenta = (puesto) => ok.filter((f) => BASE(f.player.posicion) === puesto).length
  const huecos = Object.entries(MINIMOS).flatMap(([puesto, min]) => {
    const hay = cuenta(puesto)
    if (hay >= min) return []
    const cubren = ok.filter((f) => SEGUNDO[f.player.posicion] === puesto).map((f) => f.player.nombre)
    return [{ puesto, hay, min, faltan: min - hay, cubren }]
  })
  const n = ok.length
  const sesion = []
  if (n < 8) sesion.push(`Con ${n} jugadores disponibles: situaciones reducidas (3x3, 4x4 con comodín) y rotaciones cortas.`)
  else if (n < 10) sesion.push(`Con ${n} jugadores disponibles: evita el 5x5 completo; 4x4 + comodín mantiene la intensidad.`)
  if (huecos.some((h) => h.puesto === 'Portero')) sesion.push('Falta portero: tareas sin portería fija o con un jugador de campo.')
  if (huecos.some((h) => h.puesto === 'Pívot')) sesion.push('Falta pívot: trabaja la fijación con un ala-pívot o sube a alguien del filial.')
  return {
    disponibles: n,
    bajas: bajas.map((f) => f.player.nombre),
    huecos,
    sesion,
    nivel: huecos.length || n < 8 ? 'alto' : bajas.length >= 3 ? 'medio' : 'ok',
  }
}

// ---------- 2. Sesión de hoy explicada ----------
// Convierte lo que ya se sabe (días al partido, carga, lo encajado, bajas) en
// un foco con sus motivos. Son sugerencias, no una sesión impuesta.
export function sesionExplicada({ hoy, proximoPartido = null, cargaAlta = [], coherencia = [], bajas = [], rival = '' }) {
  const md = proximoPartido ? diasEntre(hoy, proximoPartido) : null
  const motivos = []
  let foco = 'Sesión de desarrollo'
  if (md === 0) foco = 'Día de partido'
  else if (md === 1) { foco = 'Víspera: activación corta y ABP'; motivos.push('Víspera de partido: poca carga, intensidad y estrategia.') }
  else if (md === 2) { foco = 'Velocidad y ABP'; motivos.push('A dos días del partido: carga media-baja, ritmo alto y poco volumen.') }
  else if (md != null && md <= 4) { foco = 'Bloque exigente de la semana'; motivos.push(`A ${md} días del partido${rival ? ` (${rival})` : ''}: es el momento de más carga.`) }
  else if (md == null) motivos.push('Sin partido próximo en el calendario.')
  if (cargaAlta.length) motivos.push(`${cargaAlta.length} jugador${cargaAlta.length > 1 ? 'es' : ''} con carga muy alta (${cargaAlta.slice(0, 3).join(', ')}): baja volumen para ellos.`)
  coherencia.slice(0, 2).forEach((c) => motivos.push(`${c.texto} Dedica unos 10' si encaja.`))
  if (bajas.length >= 3) motivos.push(`${bajas.length} bajas: prepara tareas que no dependan de todos.`)
  return { foco, md, motivos }
}

// ---------- 3. Dictado repartido en notas ----------
// «Iker flojo en el 1x1. Marcos molestia en el tobillo» → una nota por frase,
// cada una con su destino y jugador. Parte también por «, Nombre» y «y Nombre».
export function repartirDictado(texto, players = []) {
  const nombres = players.map((p) => norm(p.nombre).split(' ')[0]).filter((n) => n.length >= 3)
  const t = String(texto || '').trim()
  if (!t) return []
  let partes = t.split(/[.;\n]+/).map((s) => s.trim()).filter(Boolean)
  if (nombres.length) {
    const delante = new RegExp(`(?:,|\\sy)\\s+(?=(?:${nombres.join('|')})\\b)`, 'i')
    partes = partes.flatMap((p) => p.split(delante).map((s) => s.trim()).filter(Boolean))
  }
  return partes.map((texto) => ({ texto, ...clasificarCaptura(texto, players) }))
}

// ---------- 4. Cierre guiado del partido ----------
export function pasosCierre({ resultado, presentes = 0, conRpe = 0, debrief = false, asistencia = false }) {
  const pasos = [
    { id: 'resultado', label: 'Resultado anotado', hecho: !!resultado },
    { id: 'asistencia', label: 'Asistencia del partido', hecho: !!asistencia },
    { id: 'rpe', label: presentes ? `RPE recogido (${conRpe}/${presentes})` : 'RPE recogido', hecho: presentes > 0 && conRpe >= presentes },
    { id: 'debrief', label: 'Tres cosas del partido', hecho: !!debrief },
  ]
  return { pasos, hechos: pasos.filter((p) => p.hecho).length, total: pasos.length }
}

// ---------- 5. Feedback pendiente ----------
// Jugadores sin ninguna observación del cuerpo técnico (no sanitaria) desde
// hace `dias`, o nunca. Para no dejar a nadie sin devolución en un grupo grande.
export function feedbackPendiente({ players = [], hoy, dias = 21 }) {
  return players.map((p) => {
    const fechas = (p.observaciones || []).filter((o) => o.visibilidad !== 'sanitaria' && o.area !== 'Salud').map((o) => String(o.fecha || '').slice(0, 10)).filter(Boolean).sort()
    const ultima = fechas.pop() || null
    return { player: p, ultima, dias: ultima ? diasEntre(ultima, hoy) : null }
  }).filter((x) => x.dias == null || x.dias >= dias)
    .sort((a, b) => (b.dias ?? 9999) - (a.dias ?? 9999))
}

// ---------- 5b. Grupos para un aviso ----------
// Nexo no tiene grupos propios: se derivan de lo que ya hay (puesto,
// convocatoria, lesiones). Solo salen los que tienen gente.
const PUESTO_GRUPO = (pos) => (pos === 'Ala-Cierre' ? 'Cierre' : pos === 'Ala-Pívot' ? 'Pívot' : pos)
export function gruposAviso({ players = [], convocados = [], lesionados = [] }) {
  const por = (f) => players.filter(f).map((p) => p.nombre)
  const grupos = [
    { id: 'todos', label: 'Todo el grupo', nombres: [] },
    { id: 'porteros', label: 'Porteros', nombres: por((p) => PUESTO_GRUPO(p.posicion) === 'Portero') },
    { id: 'cierres', label: 'Cierres', nombres: por((p) => PUESTO_GRUPO(p.posicion) === 'Cierre') },
    { id: 'alas', label: 'Alas', nombres: por((p) => PUESTO_GRUPO(p.posicion) === 'Ala') },
    { id: 'pivots', label: 'Pívots', nombres: por((p) => PUESTO_GRUPO(p.posicion) === 'Pívot') },
    { id: 'convocados', label: 'Convocados', nombres: por((p) => convocados.includes(p.id)) },
    { id: 'lesionados', label: 'Lesionados', nombres: por((p) => lesionados.includes(p.id)) },
  ]
  return grupos.filter((g) => g.id === 'todos' || g.nombres.length)
}

// ---------- 6. Citas médicas de las lesiones ----------
export function citasProximas({ injuries = [], players = [], hoy, dias = 14 }) {
  return injuries.filter((i) => i.estado !== 'De alta').flatMap((i) => (i.citas || [])
    .filter((c) => c.fecha && !c.hecha)
    .map((c) => ({ ...c, injuryId: i.id, player: players.find((p) => p.id === i.playerId) || null, falta: diasEntre(hoy, c.fecha) })))
    .filter((c) => c.player && c.falta <= dias)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
}
