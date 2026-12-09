// Jornada de partido: cálculos puros para convocatoria, sanciones, minutos y
// el mensaje de convocatoria. Sin React ni almacenamiento.

// Situación disciplinaria por ciclo de amarillas. El número del ciclo es
// configurable porque cambia según el reglamento de cada competición: la app
// no presupone ninguno.
export function situacionTarjetas(amarillas, rojas, ciclo) {
  const enCiclo = ciclo > 0 ? amarillas % ciclo : 0
  return {
    amarillas,
    rojas,
    enCiclo,
    ciclo,
    aUnaDeSancion: ciclo > 1 && enCiclo === ciclo - 1,
    cicloCumplido: ciclo > 0 && amarillas > 0 && enCiclo === 0,
  }
}

// Reparto de minutos de la temporada: media, y quién está muy por debajo
// (menos de la mitad de la media de los que han jugado).
export function repartoMinutos(filas) {
  const jugaron = filas.filter((f) => f.minutos > 0)
  const media = jugaron.length ? jugaron.reduce((s, f) => s + f.minutos, 0) / jugaron.length : 0
  return {
    media,
    filas: [...filas]
      .sort((a, b) => b.minutos - a.minutos)
      .map((f) => ({ ...f, pocos: media > 0 && f.minutos < media / 2 })),
  }
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function fechaLarga(iso) {
  const [y, m, d] = iso.split('-').map(Number)
  return `${DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} de ${MESES[m - 1]}`
}

// Texto de convocatoria listo para pegar en el grupo del equipo.
export function mensajeConvocatoria({ match, rival, convocados, sede, equipacion, notas, equipo }) {
  const L = []
  const comp = [match.competition, match.jornada ? `J${match.jornada}` : ''].filter(Boolean).join(' · ')
  L.push(`📣 *CONVOCATORIA${equipo ? ` ${equipo.toUpperCase()}` : ''}*${comp ? ` — ${comp}` : ''}`)
  L.push(`🆚 ${rival || 'Rival por confirmar'}${match.isHome === true ? ' (en casa)' : match.isHome === false ? ' (fuera)' : ''}`)
  L.push(`📅 ${fechaLarga(match.date).replace(/^./, (c) => c.toUpperCase())}${match.time ? ` · partido a las ${match.time}` : ''}`)
  if (match.horaCitacion) L.push(`⏰ Citación: ${match.horaCitacion}`)
  if (sede?.nombre) L.push(`📍 ${sede.nombre}${sede.direccion ? ` — ${sede.direccion}` : ''}`)
  if (equipacion?.trim()) L.push(`👕 ${equipacion.trim()}`)
  L.push('')
  L.push(`*Convocados (${convocados.length}):*`)
  convocados.forEach((p) => L.push(`${p.dorsal !== '' && p.dorsal != null ? `${p.dorsal}. ` : '• '}${p.nombre}`))
  if (notas?.trim()) {
    L.push('')
    L.push(notas.trim())
  }
  return L.join('\n')
}

export const DEBRIEF_VACIO = { valoracion: '', bien: ['', '', ''], mejorar: ['', '', ''], foco: '', notas: '' }

export function debriefCompleto(d) {
  return !!(d && (d.bien?.some((x) => x.trim()) || d.mejorar?.some((x) => x.trim()) || d.foco?.trim()))
}
