// Exporta entrenos y partidos a un archivo .ics (iCalendar, RFC 5545) que se
// importa en el calendario del móvil (Google, Apple, Outlook). Lógica pura:
// recibe la lista de eventos ya preparada.

function esc(texto) {
  return String(texto || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

// Líneas de más de 75 octetos se pliegan (RFC 5545 §3.1).
const enc = new TextEncoder()
function plegar(linea) {
  // Se cuenta en bytes UTF-8 (las tildes ocupan 2) y se corta entre
  // caracteres completos.
  const out = []
  let actual = ''
  let bytes = 0
  for (const ch of linea) {
    const b = enc.encode(ch).length
    if (bytes + b > 74) {
      out.push(actual)
      actual = ` ${ch}`
      bytes = 1 + b
    } else {
      actual += ch
      bytes += b
    }
  }
  out.push(actual)
  return out.join('\r\n')
}

function fechaHora(iso, hhmm) {
  return `${iso.replace(/-/g, '')}T${(hhmm || '00:00').replace(':', '')}00`
}

function sumarMinutos(iso, hhmm, min) {
  const [y, m, d] = iso.split('-').map(Number)
  const [h, mi] = (hhmm || '00:00').split(':').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d, h, mi + min))
  const p = (n) => String(n).padStart(2, '0')
  return `${t.getUTCFullYear()}${p(t.getUTCMonth() + 1)}${p(t.getUTCDate())}T${p(t.getUTCHours())}${p(t.getUTCMinutes())}00`
}

// eventos: [{ uid, fecha 'YYYY-MM-DD', hora 'HH:MM'|'' , minutos, titulo, lugar, descripcion }]
// Las horas van en hora local "flotante" (sin zona): el móvil las muestra tal
// cual, que es lo que espera quien lee "entreno a las 19:00".
export function generarIcs(eventos, nombreCalendario) {
  const ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nexo//Calendario del equipo//ES', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(nombreCalendario)}`]
  eventos.forEach((e) => {
    L.push('BEGIN:VEVENT')
    L.push(`UID:${e.uid}@nexo`)
    L.push(`DTSTAMP:${ahora}`)
    if (e.hora) {
      L.push(`DTSTART:${fechaHora(e.fecha, e.hora)}`)
      L.push(`DTEND:${sumarMinutos(e.fecha, e.hora, e.minutos || 90)}`)
    } else {
      L.push(`DTSTART;VALUE=DATE:${e.fecha.replace(/-/g, '')}`)
    }
    L.push(plegar(`SUMMARY:${esc(e.titulo)}`))
    if (e.lugar) L.push(plegar(`LOCATION:${esc(e.lugar)}`))
    if (e.descripcion) L.push(plegar(`DESCRIPTION:${esc(e.descripcion)}`))
    L.push('END:VEVENT')
  })
  L.push('END:VCALENDAR')
  return `${L.join('\r\n')}\r\n`
}
