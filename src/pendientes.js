// Centro de tareas (pendientes del profesional) y notas. Lógica pura: orden,
// agrupación por vencimiento y búsqueda. El almacenamiento está en db.js.

export const PRIORIDADES = [
  { id: 'alta', label: 'Alta', peso: 0 },
  { id: 'media', label: 'Media', peso: 1 },
  { id: 'baja', label: 'Baja', peso: 2 },
]

export const TIPOS_NOTA = [
  { id: 'nota', label: 'Nota' },
  { id: 'decision', label: 'Decisión' },
  { id: 'idea', label: 'Idea' },
  { id: 'referencia', label: 'Referencia' },
]

export const TIPOS_RELACION = [
  { id: 'jugador', label: 'Jugador', seccion: 'plantilla' },
  { id: 'partido', label: 'Partido', seccion: 'jornada' },
  { id: 'sesion', label: 'Sesión', seccion: 'sesiones' },
  { id: 'rival', label: 'Rival', seccion: 'rivales' },
  { id: 'documento', label: 'Documento', seccion: 'documentos' },
  { id: 'proyecto', label: 'Proyecto', seccion: 'proyectos' },
]

function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

const peso = (p) => PRIORIDADES.find((x) => x.id === p)?.peso ?? 1

export function ordenarPendientes(lista) {
  return [...lista].sort((a, b) => {
    if ((a.estado === 'hecha') !== (b.estado === 'hecha')) return a.estado === 'hecha' ? 1 : -1
    const fa = a.fecha || '9999-12-31'
    const fb = b.fecha || '9999-12-31'
    if (fa !== fb) return fa < fb ? -1 : 1
    return peso(a.prioridad) - peso(b.prioridad)
  })
}

// Grupos por vencimiento para la bandeja de Mi Nexo.
export function agruparPorVencimiento(lista, hoyISO) {
  const finSemana = sumarDias(hoyISO, 7)
  const grupos = { vencidas: [], hoy: [], semana: [], despues: [], sinFecha: [], hechas: [] }
  ordenarPendientes(lista).forEach((t) => {
    if (t.estado === 'hecha') grupos.hechas.push(t)
    else if (!t.fecha) grupos.sinFecha.push(t)
    else if (t.fecha < hoyISO) grupos.vencidas.push(t)
    else if (t.fecha === hoyISO) grupos.hoy.push(t)
    else if (t.fecha <= finSemana) grupos.semana.push(t)
    else grupos.despues.push(t)
  })
  return grupos
}

// Fecha a partir de expresiones habituales al apuntar deprisa: «hoy»,
// «mañana», «pasado», un día de la semana (el próximo) o «en 3 días».
export function interpretarFecha(texto, hoyISO) {
  const t = (texto || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (/\bhoy\b/.test(t)) return hoyISO
  if (/\bpasado manana\b|\bpasado\b/.test(t)) return sumarDias(hoyISO, 2)
  if (/\bmanana\b/.test(t)) return sumarDias(hoyISO, 1)
  const en = t.match(/\ben (\d+) dias?\b/)
  if (en) return sumarDias(hoyISO, Number(en[1]))
  const dias = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado']
  const i = dias.findIndex((d) => new RegExp(`\\b${d}\\b`).test(t))
  if (i >= 0) {
    const [y, m, d] = hoyISO.split('-').map(Number)
    const hoyDow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    const delta = ((i - hoyDow + 7) % 7) || 7
    return sumarDias(hoyISO, delta)
  }
  return ''
}

// Quita del título las palabras de fecha y prioridad reconocidas.
export function limpiarTitulo(texto) {
  return (texto || '')
    .replace(/\b(hoy|pasado mañana|pasado manana|mañana|manana)\b/gi, '')
    .replace(/\ben \d+ d[ií]as?\b/gi, '')
    .replace(/\b(el |este |próximo |proximo )?(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)\b/gi, '')
    .replace(/!(alta|baja|media)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

export function prioridadDeTexto(texto) {
  const m = (texto || '').match(/!(alta|media|baja)\b/i)
  return m ? m[1].toLowerCase() : 'media'
}

export function buscarNotas(notas, q, tipo = '') {
  const s = (q || '').trim().toLowerCase()
  return notas
    .filter((n) => !tipo || n.tipo === tipo)
    .filter((n) => !s || [n.titulo, n.texto, ...(n.etiquetas || [])].join(' ').toLowerCase().includes(s))
    .sort((a, b) => (b.fijada ? 1 : 0) - (a.fijada ? 1 : 0) || (a.actualizado < b.actualizado ? 1 : -1))
}

// Clave estable de un aviso de los asistentes, para recordar si se descartó
// o se convirtió en tarea y no volver a ofrecerlo.
export function claveAviso(aviso) {
  return `${aviso.asistente}:${aviso.titulo}`
}
