// Avisos a hora fija aunque Nexo esté cerrado. Sin servidor, la forma
// fiable es el CALENDARIO del móvil: se genera un .ics con alarmas y el
// calendario avisa a su hora. Además, si el navegador lo permite (Chrome /
// Android con la app instalada), la app los muestra como notificaciones.
// Lógica pura salvo exportar/programar.

export const TIPOS_AVISO = [
  { id: 'convocatoria', label: 'Víspera del partido si falta la convocatoria', hora: '20:00' },
  { id: 'partido', label: 'Día de partido (recordatorio por la mañana)', hora: '10:00' },
  { id: 'rpe', label: 'Pasar el RPE tras cada entreno', hora: '21:30' },
  { id: 'revision', label: 'Revisión semanal (domingo)', hora: '20:00' },
  { id: 'pendientes', label: 'Tareas pendientes con fecha', hora: '09:00' },
]

function sumarDias(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}
function diaSemana(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

// datos: { hoy, partidos [{ id, date, rival, convocado(bool) }], entrenos [fechas],
//          pendientes [{ id, titulo, fecha }] }; conf: { [tipo]: { activo, hora } }
export function calcularAvisos({ hoy, partidos = [], entrenos = [], pendientes = [] }, conf = {}, dias = 14) {
  const hasta = sumarDias(hoy, dias)
  const on = (t) => conf[t]?.activo !== false
  const hora = (t) => conf[t]?.hora || TIPOS_AVISO.find((x) => x.id === t).hora
  const out = []
  partidos.filter((p) => p.date >= hoy && p.date <= hasta).forEach((p) => {
    const vispera = sumarDias(p.date, -1)
    if (on('convocatoria') && !p.convocado && vispera >= hoy) out.push({ id: `conv-${p.id}`, tipo: 'convocatoria', fecha: vispera, hora: hora('convocatoria'), titulo: 'Mañana hay partido', texto: `Contra ${p.rival}: aún falta la convocatoria.`, url: './#/jornada' })
    if (on('partido')) out.push({ id: `part-${p.id}`, tipo: 'partido', fecha: p.date, hora: hora('partido'), titulo: `Hoy: partido contra ${p.rival}`, texto: 'Hoja de partido, plan y convocatoria en Jornada.', url: './#/jornada' })
  })
  if (on('rpe')) entrenos.filter((f) => f >= hoy && f <= hasta).forEach((f) => out.push({ id: `rpe-${f}`, tipo: 'rpe', fecha: f, hora: hora('rpe'), titulo: 'RPE del entreno', texto: 'Pásalo en Modo pista (un toque por jugador).', url: './#/pista' }))
  if (on('revision')) for (let i = 0; i <= dias; i++) { const f = sumarDias(hoy, i); if (diaSemana(f) === 0) out.push({ id: `rev-${f}`, tipo: 'revision', fecha: f, hora: hora('revision'), titulo: 'Revisión semanal', texto: 'Cinco minutos para cerrar la semana.', url: './#/revision' }) }
  if (on('pendientes')) pendientes.filter((t) => t.fecha && t.fecha >= hoy && t.fecha <= hasta).forEach((t) => out.push({ id: `pend-${t.id}`, tipo: 'pendientes', fecha: t.fecha, hora: hora('pendientes'), titulo: 'Tarea para hoy', texto: t.titulo, url: './#/minexo' }))
  return out.map((a) => ({ ...a, cuando: `${a.fecha}T${a.hora}:00` })).sort((a, b) => (a.cuando < b.cuando ? -1 : 1))
}

const escIcs = (t) => String(t || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const enc = new TextEncoder()
function plegar(l) {
  const out = []
  let actual = ''
  let bytes = 0
  for (const ch of l) {
    const b = enc.encode(ch).length
    if (bytes + b > 74) { out.push(actual); actual = ` ${ch}`; bytes = 1 + b } else { actual += ch; bytes += b }
  }
  out.push(actual)
  return out.join('\r\n')
}

// .ics con un evento de 10' y alarma a la hora de cada aviso.
export function avisosIcs(avisos, nombre = 'Nexo · avisos') {
  const st = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nexo//Avisos//ES', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${escIcs(nombre)}`]
  avisos.forEach((a) => {
    const ini = `${a.fecha.replace(/-/g, '')}T${a.hora.replace(':', '')}00`
    const [h, m] = a.hora.split(':').map(Number)
    const finMin = h * 60 + m + 10
    const fin = `${a.fecha.replace(/-/g, '')}T${String(Math.floor(finMin / 60) % 24).padStart(2, '0')}${String(finMin % 60).padStart(2, '0')}00`
    L.push('BEGIN:VEVENT', `UID:nexo-${a.id}@nexo`, `DTSTAMP:${st}`, `DTSTART:${ini}`, `DTEND:${fin}`, plegar(`SUMMARY:${escIcs(a.titulo)}`), plegar(`DESCRIPTION:${escIcs(a.texto)}`), 'BEGIN:VALARM', 'ACTION:DISPLAY', plegar(`DESCRIPTION:${escIcs(a.titulo)}`), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT')
  })
  L.push('END:VCALENDAR')
  return L.join('\r\n')
}
