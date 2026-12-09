// Índice de búsqueda global: lee todo de los stores locales en el momento de
// abrir el buscador (no hay nada que mantener sincronizado). Búsqueda
// convencional por palabras, sin acentos ni mayúsculas, rápida con miles de
// registros; la semántica queda como mejora futura.
import {
  getPlayers, getOpponents, getMatches, getTareas, getPlaybookJugadas, getMercadoJugadores, getPizarraAcciones, getInjuries,
  getPendientes, getNotas, getSesiones, getDocumentos, getPerfilActivo,
} from './db.js'
import { puedeVer } from './playerProfile.js'
import { ROLES_SANITARIOS } from './db.js'
import { formatDateShort, parseISODate } from './dateUtils.js'

export function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

export function buildSearchIndex(sections = []) {
  const opponents = getOpponents()
  const oppName = (id) => opponents.find((o) => o.id === id)?.name || ''
  const items = []

  sections.forEach((s) => items.push({ kind: 'Sección', title: s.label, subtitle: 'Ir a la pantalla', target: { section: s.id } }))
  getPlayers().forEach((p) =>
    items.push({
      kind: 'Jugador',
      title: p.nombre,
      subtitle: [p.dorsal !== '' && p.dorsal != null ? `#${p.dorsal}` : '', p.posicion, p.equipo].filter(Boolean).join(' · '),
      target: { section: 'plantilla' },
    }),
  )
  opponents.forEach((o) => items.push({ kind: 'Rival', title: o.name, subtitle: o.pabellon || '', target: { opponentId: o.id } }))
  getMatches().forEach((m) =>
    items.push({
      kind: 'Partido',
      title: `${oppName(m.opponentId) || 'Rival por confirmar'}`,
      subtitle: [m.date ? formatDateShort(parseISODate(m.date)) : '', m.competition, m.jornada ? `J${m.jornada}` : '', m.resultText].filter(Boolean).join(' · '),
      target: { section: 'calendario' },
    }),
  )
  getTareas().forEach((t) => items.push({ kind: 'Tarea', title: t.nombre, subtitle: [t.momento, t.contenido].filter(Boolean).join(' · '), extra: t.descripcion, target: { section: 'tareas' } }))
  getPlaybookJugadas().forEach((j) => items.push({ kind: 'Jugada', title: j.nombre, subtitle: 'Playbook', target: { section: 'playbook' } }))
  getPizarraAcciones().forEach((a) =>
    items.push({ kind: 'Acción táctica', title: a.nombre, subtitle: [a.categoria, ...(a.etiquetas || [])].filter(Boolean).join(' · '), extra: a.descripcion, target: { section: 'pizarra' } }),
  )
  getMercadoJugadores().forEach((j) => items.push({ kind: 'Mercado', title: j.nombre, subtitle: [j.posicion, j.clubActual].filter(Boolean).join(' · '), target: { section: 'mercado' } }))
  // Las lesiones se buscan por jugador, sin exponer zona ni tipo en el resultado.
  const players = getPlayers()
  getInjuries()
    .filter((i) => i.estado !== 'De alta')
    .forEach((i) => {
      const p = players.find((pl) => pl.id === i.playerId)
      if (p) items.push({ kind: 'Baja', title: p.nombre, subtitle: i.estado, target: { section: 'lesiones' } })
    })

  getPendientes().filter((t) => t.estado !== 'hecha').forEach((t) => items.push({ kind: 'Pendiente', title: t.titulo, subtitle: [t.fecha, t.relacion?.etiqueta].filter(Boolean).join(' · '), extra: t.notas, target: { section: 'minexo' } }))
  getNotas().forEach((n) => items.push({ kind: n.tipo === 'decision' ? 'Decisión' : 'Nota', title: n.titulo || n.texto.slice(0, 60), subtitle: (n.creado || '').slice(0, 10), extra: `${n.texto} ${(n.etiquetas || []).join(' ')}`, target: { section: 'minexo' } }))
  getSesiones().forEach((s) => items.push({ kind: 'Sesión', title: s.titulo || s.objetivo || 'Sesión', subtitle: s.fecha, extra: [s.objetivo, s.observaciones, ...(s.bloques || []).map((b) => b.nombre), ...(s.etiquetas || [])].join(' '), target: { section: 'sesiones' } }))
  getDocumentos().forEach((d) => items.push({ kind: 'Documento', title: d.nombre, subtitle: d.carpeta, extra: `${d.notas || ''} ${(d.etiquetas || []).join(' ')}`, target: { section: 'documentos' } }))
  // Observaciones de los jugadores, respetando su visibilidad.
  const perfil = getPerfilActivo()
  players.forEach((p) => (p.observaciones || []).filter((o) => puedeVer(o, perfil, ROLES_SANITARIOS)).forEach((o) => {
    items.push({ kind: 'Observación', title: `${p.nombre}: ${o.texto.slice(0, 70)}`, subtitle: o.area, extra: o.texto, target: { section: 'plantilla' } })
  }))

  return items
    .filter((it) => it.title)
    .map((it) => ({ ...it, haystack: normalize([it.title, it.subtitle, it.kind, it.extra].join(' ')) , titleNorm: normalize(it.title) }))
}

// Todas las palabras de la consulta tienen que aparecer; puntúa más si
// aparecen en el título y más aún si el título empieza por la consulta.
export function searchItems(index, query, limit = 40) {
  const q = normalize(query).trim()
  if (!q) return []
  const words = q.split(/\s+/)
  const results = []
  for (const it of index) {
    if (!words.every((w) => it.haystack.includes(w))) continue
    let score = 0
    if (it.titleNorm.startsWith(q)) score += 100
    words.forEach((w) => {
      if (it.titleNorm.includes(w)) score += 10
    })
    if (it.kind === 'Sección') score += 5
    results.push({ ...it, score })
  }
  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit)
}
